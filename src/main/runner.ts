import { randomUUID } from 'node:crypto'
import type { BrowserWindow } from 'electron'
import type {
  Chat,
  ChatEvent,
  ChatMessage,
  ProviderId,
  SendChatInput,
  ToolCallRecord
} from '../shared/types'
import { isAdmin, runTool, toolSystemPrompt, chatSystemPrompt } from './agent'
import { streamChat, type ChatTurn } from './providers'
import type { SettingsStore } from './settings'
import type { ChatStore } from './store'

const activeRuns = new Map<string, AbortController>()
const TOOL_NAMES = new Set([
  'run_command',
  'read_file',
  'write_file',
  'list_dir',
  'search_files',
  'delete_path',
  'system_info'
])

function uid(prefix: string): string {
  return `${prefix}_${randomUUID()}`
}

function emit(win: BrowserWindow, event: ChatEvent): void {
  if (!win.isDestroyed()) win.webContents.send('chat:event', event)
}

function parseToolCalls(text: string): Array<{ name: string; args: Record<string, unknown> }> {
  const results: Array<{ name: string; args: Record<string, unknown> }> = []
  const seen = new Set<string>()

  const add = (raw: string): void => {
    let obj: Record<string, unknown>
    try {
      obj = JSON.parse(raw) as Record<string, unknown>
    } catch {
      return
    }
    const name = typeof obj.name === 'string' ? obj.name : typeof obj.tool === 'string' ? obj.tool : ''
    if (!TOOL_NAMES.has(name)) return
    let args: unknown = obj.args ?? obj.arguments ?? obj.parameters ?? {}
    if (typeof args === 'string') {
      try {
        args = JSON.parse(args)
      } catch {
        args = {}
      }
    }
    if (!args || typeof args !== 'object' || Array.isArray(args)) return
    const key = `${name}:${JSON.stringify(args)}`
    if (seen.has(key)) return
    seen.add(key)
    results.push({ name, args: args as Record<string, unknown> })
  }

  const fence = /```(?:tool|json)\s*([\s\S]*?)```/gi
  let match: RegExpExecArray | null
  while ((match = fence.exec(text)) !== null) {
    add(match[1].trim())
  }

  const trimmed = text.trim()
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) add(trimmed)

  return results.slice(0, 8)
}

function buildHistory(chat: Chat): ChatTurn[] {
  const turns: ChatTurn[] = []
  for (const message of chat.messages) {
    if (message.role === 'system') continue
    if (!message.content.trim()) continue
    const content = message.content.length > 30_000 ? message.content.slice(0, 30_000) : message.content
    turns.push({ role: message.role === 'assistant' ? 'assistant' : 'user', content })
  }
  const recent = turns.slice(-60)
  let total = recent.reduce((sum, turn) => sum + turn.content.length, 0)
  while (recent.length > 1 && total > 150_000) {
    const removed = recent.shift()
    total -= removed?.content.length ?? 0
  }
  if (recent[0]?.role === 'assistant') recent.shift()
  return recent
}

async function runLoop(
  input: SendChatInput,
  settings: SettingsStore,
  chats: ChatStore,
  win: BrowserWindow,
  controller: AbortController
): Promise<void> {
  const agent = settings.getAgent()
  const admin = await isAdmin()
  const system = input.agentMode ? toolSystemPrompt(agent.cwd, admin) : chatSystemPrompt(admin)
  const maxSteps = input.agentMode ? Math.max(1, agent.maxSteps) : 1
  let lastAssistantId = ''

  for (let step = 0; step < maxSteps; step++) {
    if (controller.signal.aborted) {
      if (lastAssistantId) emit(win, { type: 'done', chatId: input.chatId, messageId: lastAssistantId })
      return
    }

    const chat = chats.get(input.chatId)
    if (!chat) return
    const history = buildHistory(chat)

    const assistant: ChatMessage = {
      id: uid('msg'),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      providerId: input.providerId,
      model: input.model,
      toolCalls: []
    }
    lastAssistantId = assistant.id
    chats.appendMessage(input.chatId, assistant)
    emit(win, { type: 'chunk', chatId: input.chatId, messageId: assistant.id, delta: '' })

    let full = ''
    try {
      await streamChat(settings, {
        providerId: input.providerId,
        model: input.model,
        system,
        messages: history,
        signal: controller.signal,
        onDelta: (delta) => {
          if (controller.signal.aborted) return
          full += delta
          chats.updateMessage(input.chatId, assistant.id, { content: full })
          emit(win, { type: 'chunk', chatId: input.chatId, messageId: assistant.id, delta })
        }
      })
    } catch (error) {
      if (controller.signal.aborted) {
        chats.updateMessage(input.chatId, assistant.id, {
          content: full ? `${full}\n\n_Остановлено._` : '_Остановлено._'
        })
        emit(win, { type: 'done', chatId: input.chatId, messageId: assistant.id })
        return
      }
      const message = error instanceof Error ? error.message : String(error)
      chats.updateMessage(input.chatId, assistant.id, { error: message })
      emit(win, { type: 'error', chatId: input.chatId, messageId: assistant.id, error: message })
      return
    }

    const calls = input.agentMode ? parseToolCalls(full) : []
    if (calls.length === 0) {
      emit(win, { type: 'done', chatId: input.chatId, messageId: assistant.id })
      return
    }

    const records: ToolCallRecord[] = calls.map((call, index) => ({
      id: `${assistant.id}_tool_${index}`,
      name: call.name,
      args: call.args,
      status: 'running',
      startedAt: Date.now()
    }))
    chats.updateMessage(input.chatId, assistant.id, { toolCalls: records })

    for (const record of records) {
      emit(win, { type: 'tool', chatId: input.chatId, messageId: assistant.id, tool: { ...record } })
      const result = agent.autoRun
        ? await runTool(record.name, record.args, agent.cwd)
        : {
            output:
              'Автономное выполнение инструментов выключено в настройках агента. Включи «Выполнять инструменты автоматически».',
            isError: true
          }
      record.status = result.isError ? 'error' : 'done'
      record.output = result.output
      record.finishedAt = Date.now()
      chats.updateMessage(input.chatId, assistant.id, { toolCalls: records })
      emit(win, { type: 'tool-update', chatId: input.chatId, messageId: assistant.id, tool: { ...record } })
      if (controller.signal.aborted) {
        emit(win, { type: 'done', chatId: input.chatId, messageId: assistant.id })
        return
      }
    }

    const resultText = records
      .map((record) => {
        const output = (record.output ?? '').slice(0, 20_000)
        return `Tool result: ${record.name}\nStatus: ${record.status}\nOutput:\n${output}`
      })
      .join('\n\n---\n\n')

    chats.appendMessage(input.chatId, {
      id: uid('msg'),
      role: 'user',
      content: resultText,
      createdAt: Date.now(),
      hidden: true,
      kind: 'tool-result'
    })
  }

  const note: ChatMessage = {
    id: uid('msg'),
    role: 'assistant',
    content: `_Достигнут лимит шагов агента (${maxSteps}). Увеличь лимит в настройках или попроси продолжить._`,
    createdAt: Date.now(),
    providerId: input.providerId,
    model: input.model
  }
  chats.appendMessage(input.chatId, note)
  emit(win, { type: 'chunk', chatId: input.chatId, messageId: note.id, delta: note.content })
  emit(win, { type: 'done', chatId: input.chatId, messageId: note.id })
}

export function startChat(
  input: SendChatInput,
  settings: SettingsStore,
  chats: ChatStore,
  win: BrowserWindow
): { ok: boolean; error?: string } {
  if (activeRuns.has(input.chatId)) return { ok: false, error: 'В этом чате уже идёт ответ.' }
  const chat = chats.get(input.chatId)
  if (!chat) return { ok: false, error: 'Чат не найден.' }

  chat.providerId = input.providerId as ProviderId
  chat.model = input.model
  chats.save()

  const userMessage: ChatMessage = {
    id: uid('msg'),
    role: 'user',
    content: input.text,
    createdAt: Date.now()
  }
  chats.appendMessage(input.chatId, userMessage)

  const controller = new AbortController()
  activeRuns.set(input.chatId, controller)
  void runLoop(input, settings, chats, win, controller).finally(() => {
    activeRuns.delete(input.chatId)
  })
  return { ok: true }
}

export function stopChat(chatId: string): { ok: boolean } {
  const controller = activeRuns.get(chatId)
  if (!controller) return { ok: false }
  controller.abort()
  return { ok: true }
}

export function isChatRunning(chatId: string): boolean {
  return activeRuns.has(chatId)
}
