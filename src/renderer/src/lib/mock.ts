import type { FemboyApi } from '@shared/api'
import { PROVIDERS, PROVIDER_MAP } from '@shared/providers'
import type {
  AgentInfo,
  AgentSaveInput,
  Chat,
  ChatEvent,
  ChatMessage,
  ChatSummary,
  GeneralSaveInput,
  ProviderId,
  ProviderSaveInput,
  PublicSettings,
  SendChatInput,
  ToolCallRecord
} from '@shared/types'

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

function makeId(prefix: string): string {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2)
  return `${prefix}_${random}`
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function defaultSettings(): PublicSettings {
  const connections = {} as PublicSettings['connections']
  for (const provider of PROVIDERS) {
    const demoModels = provider.id === 'smartapi'
      ? ['claude-opus-5-5', 'gpt-6.2-astra', 'gemini-4-carbon', 'deepseek-v4.1-flash']
      : provider.presetModels
    connections[provider.id] = {
      providerId: provider.id,
      baseUrl: provider.defaultBaseUrl,
      model: demoModels[0] ?? '',
      models: demoModels,
      hasKey: provider.id === 'smartapi' || !provider.keyRequired,
      maskedKey: provider.id === 'smartapi' ? 'sk-…demo' : ''
    }
  }
  return {
    activeProvider: 'smartapi',
    activeModel: 'claude-opus-5-5',
    connections,
    agent: {
      autoRun: true,
      cwd: 'C:\\Users\\user\\Documents\\femboy-project',
      maxSteps: 12
    },
    theme: 'dark',
    firstRun: false,
    version: '1.0.1'
  }
}

function demoChat(): Chat {
  const now = Date.now()
  const tool1: ToolCallRecord = {
    id: 'tool_demo_1',
    name: 'run_command',
    args: { command: 'npm run build' },
    status: 'done',
    output: [
      '> femboy-app@0.1.0 build',
      '> tsc && vite build',
      '',
      'src/components/App.tsx:42:7 - error TS2322: Type \'string\' is not assignable to type \'number\'.',
      '',
      'Found 1 error in src/components/App.tsx:42',
      '',
      'exit code: 1'
    ].join('\n'),
    startedAt: now - 80_000,
    finishedAt: now - 74_000
  }
  const tool2: ToolCallRecord = {
    id: 'tool_demo_2',
    name: 'read_file',
    args: { path: 'src/components/App.tsx', offset: 34, limit: 16 },
    status: 'done',
    output: [
      '34: export function App() {',
      '35:   const [count, setCount] = useState(0)',
      '36:',
      '37:   return (',
      '38:     <main className="app">',
      '39:       <h1>FemboyCode demo</h1>',
      '40:       <button onClick={() => setCount(count + 1)}>',
      '41:         clicked {count} times',
      '42:       </button>',
      '43:     </main>',
      '44:   )',
      '45: }'
    ].join('\n'),
    startedAt: now - 70_000,
    finishedAt: now - 69_000
  }
  const tool3: ToolCallRecord = {
    id: 'tool_demo_3',
    name: 'write_file',
    args: { path: 'src/components/App.tsx', content: '...' },
    status: 'done',
    output: 'Записано 1240 байт в C:\\Users\\user\\Documents\\femboy-project\\src\\components\\App.tsx',
    startedAt: now - 60_000,
    finishedAt: now - 59_000
  }
  return {
    id: 'chat_demo',
    title: 'Почини сборку проекта',
    createdAt: now - 120_000,
    updatedAt: now - 50_000,
    providerId: 'smartapi',
    model: 'claude-opus-5-5',
    messages: [
      {
        id: 'msg_demo_1',
        role: 'user',
        content: 'Почини сборку проекта, она падает на типах. И проверь, что всё собирается.',
        createdAt: now - 110_000
      },
      {
        id: 'msg_demo_2',
        role: 'assistant',
        content: 'Сейчас посмотрю. Сначала запущу сборку и найду первую ошибку.',
        createdAt: now - 100_000,
        providerId: 'smartapi',
        model: 'claude-opus-5-5',
        toolCalls: [tool1]
      },
      {
        id: 'msg_demo_3',
        role: 'user',
        content: 'Tool result: run_command\nStatus: done\nOutput:\n...',
        createdAt: now - 90_000,
        hidden: true,
        kind: 'tool-result'
      },
      {
        id: 'msg_demo_4',
        role: 'assistant',
        content: 'Нашёл: в `App.tsx` на строке 42 в `onClick` попадает строка вместо числа. Посмотрю контекст и поправлю.',
        createdAt: now - 85_000,
        providerId: 'smartapi',
        model: 'claude-opus-5-5',
        toolCalls: [tool2]
      },
      {
        id: 'msg_demo_5',
        role: 'assistant',
        content: 'Поправил тип и заодно вынес обработчик в отдельную функцию. Пересобираю.',
        createdAt: now - 55_000,
        providerId: 'smartapi',
        model: 'claude-opus-5-5',
        toolCalls: [tool3]
      },
      {
        id: 'msg_demo_6',
        role: 'assistant',
        content: 'Готово. Сборка проходит, ошибка TS2322 ушла. Изменения:\n\n- `src/components/App.tsx` — исправлен тип в `onClick`;\n- обработчик вынесен в `handleClick`.\n\nПроверил командой `npm run build` — exit code 0.',
        createdAt: now - 50_000,
        providerId: 'smartapi',
        model: 'claude-opus-5-5'
      }
    ]
  }
}

export function createMockApi(): FemboyApi {
  let settings = defaultSettings()
  let chats: Chat[] = [demoChat()]
  const listeners = new Set<(event: ChatEvent) => void>()

  const emit = (event: ChatEvent): void => {
    for (const listener of listeners) listener(event)
  }

  const summaries = (): ChatSummary[] =>
    chats
      .slice()
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((chat) => ({
        id: chat.id,
        title: chat.title,
        updatedAt: chat.updatedAt,
        messageCount: chat.messages.filter((message) => !message.hidden).length
      }))

  const getChat = (id: string): Chat | null => {
    const chat = chats.find((item) => item.id === id)
    return chat ? clone(chat) : null
  }

  const streamAssistant = async (
    chat: Chat,
    input: SendChatInput
  ): Promise<void> => {
    const assistant: ChatMessage = {
      id: makeId('msg'),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      providerId: input.providerId,
      model: input.model,
      toolCalls: []
    }
    chat.messages.push(assistant)
    chat.updatedAt = Date.now()

    const push = (text: string): void => {
      assistant.content += text
      emit({ type: 'chunk', chatId: chat.id, messageId: assistant.id, delta: text })
    }

    const pushTool = (tool: ToolCallRecord): void => {
      assistant.toolCalls = [...(assistant.toolCalls ?? []), tool]
      emit({ type: 'tool', chatId: chat.id, messageId: assistant.id, tool: { ...tool } })
    }

    const updateTool = (tool: ToolCallRecord): void => {
      assistant.toolCalls = (assistant.toolCalls ?? []).map((item) => (item.id === tool.id ? { ...tool } : item))
      emit({ type: 'tool-update', chatId: chat.id, messageId: assistant.id, tool: { ...tool } })
    }

    const type = async (text: string): Promise<void> => {
      const parts = text.match(/\S+\s*/g) ?? [text]
      for (const part of parts) {
        push(part)
        await sleep(18 + Math.random() * 24)
      }
    }

    if (input.agentMode) {
      await type('Сейчас гляну проект и запущу сборку. Если что-то упадёт — поправлю и проверю ещё раз.\n\n')
      const tool: ToolCallRecord = {
        id: makeId('tool'),
        name: 'run_command',
        args: { command: 'npm run build', cwd: settings.agent.cwd },
        status: 'running',
        startedAt: Date.now()
      }
      pushTool(tool)
      await sleep(900)
      tool.status = 'done'
      tool.output = [
        '> femboy-app@0.1.0 build',
        '> tsc && vite build',
        '',
        'vite v8.4.1 building for production...',
        '✓ 1842 modules transformed.',
        'dist/index.html                   0.46 kB',
        'dist/assets/index-8f2c1a.js     214.32 kB │ gzip: 68.11 kB',
        '✓ built in 3.42s'
      ].join('\n')
      tool.finishedAt = Date.now()
      updateTool(tool)
      await type('Сборка проходит, ошибок нет. Проверил `npm run build` — exit code 0.\n\nЕсли хочешь, могу заодно прогнать тесты или собрать установщик.')
    } else {
      await type('Я в режиме чата — без доступа к ПК. Включи «Агент» в композере, и я смогу читать файлы, запускать команды и править проект сам.\n\nА пока могу помочь советом: опиши ошибку или вставь текст лога.')
    }

    chat.updatedAt = Date.now()
    emit({ type: 'done', chatId: chat.id, messageId: assistant.id })
    emit({ type: 'title', chatId: chat.id, title: chat.title })
  }

  return {
    async getSettings() {
      return clone(settings)
    },
    async saveProvider(input: ProviderSaveInput) {
      const provider = PROVIDER_MAP[input.providerId]
      const current = settings.connections[input.providerId]
      if (input.clearKey) {
        current.hasKey = false
        current.maskedKey = ''
      }
      if (input.apiKey?.trim()) {
        current.hasKey = true
        const key = input.apiKey.trim()
        current.maskedKey = key.length > 10 ? `${key.slice(0, 3)}…${key.slice(-4)}` : '••••••'
      }
      if (typeof input.baseUrl === 'string') current.baseUrl = input.baseUrl.trim() || provider.defaultBaseUrl
      if (typeof input.model === 'string') current.model = input.model.trim()
      if (Array.isArray(input.models)) current.models = Array.from(new Set(input.models))
      return clone(settings)
    },
    async saveAgent(input: AgentSaveInput) {
      if (typeof input.autoRun === 'boolean') settings.agent.autoRun = input.autoRun
      if (typeof input.cwd === 'string' && input.cwd.trim()) settings.agent.cwd = input.cwd.trim()
      if (typeof input.maxSteps === 'number') settings.agent.maxSteps = Math.max(1, Math.min(30, input.maxSteps))
      return clone(settings)
    },
    async saveGeneral(input: GeneralSaveInput) {
      if (input.activeProvider) settings.activeProvider = input.activeProvider
      if (typeof input.activeModel === 'string') settings.activeModel = input.activeModel
      if (input.theme) settings.theme = input.theme
      if (typeof input.firstRun === 'boolean') settings.firstRun = input.firstRun
      return clone(settings)
    },
    async listModels(providerId: ProviderId) {
      const connection = settings.connections[providerId]
      return {
        models: connection.models.length ? connection.models : PROVIDER_MAP[providerId].presetModels,
        warning: providerId === 'smartapi' ? 'Демо-режим: модели показаны из примера.' : undefined,
        settings: clone(settings)
      }
    },
    async listChats() {
      return summaries()
    },
    async getChat(chatId: string) {
      return getChat(chatId)
    },
    async createChat(input) {
      const now = Date.now()
      const chat: Chat = {
        id: makeId('chat'),
        title: 'Новый чат',
        createdAt: now,
        updatedAt: now,
        providerId: input.providerId ?? settings.activeProvider,
        model: input.model ?? settings.activeModel,
        messages: []
      }
      chats.unshift(chat)
      return clone(chat)
    },
    async deleteChat(chatId: string) {
      chats = chats.filter((chat) => chat.id !== chatId)
      return summaries()
    },
    async renameChat(input) {
      const chat = chats.find((item) => item.id === input.chatId)
      if (chat) {
        chat.title = input.title.trim() || 'Новый чат'
        chat.updatedAt = Date.now()
      }
      return summaries()
    },
    async exportChat() {
      return { ok: false }
    },
    async sendChat(input: SendChatInput) {
      const chat = chats.find((item) => item.id === input.chatId)
      if (!chat) return { ok: false, error: 'Чат не найден' }
      const user: ChatMessage = {
        id: makeId('msg'),
        role: 'user',
        content: input.text,
        createdAt: Date.now()
      }
      chat.messages.push(user)
      if (chat.title === 'Новый чат') chat.title = input.text.slice(0, 52)
      chat.providerId = input.providerId
      chat.model = input.model
      chat.updatedAt = Date.now()
      void streamAssistant(chat, input)
      return { ok: true }
    },
    async stopChat() {
      return { ok: false }
    },
    async getAgentInfo(): Promise<AgentInfo> {
      return {
        isAdmin: true,
        cwd: settings.agent.cwd,
        platform: 'win32 10.0.26200',
        hostname: 'WIN-77P604T4CVL',
        user: 'user'
      }
    },
    async relaunchAdmin() {
      return { ok: false, message: 'Это демо в браузере. В EXE кнопка работает.' }
    },
    async selectDirectory() {
      return null
    },
    async openExternal(url: string) {
      window.open(url, '_blank', 'noopener,noreferrer')
      return true
    },
    async appInfo() {
      return {
        version: '1.0.1',
        userData: 'C:\\Users\\user\\AppData\\Roaming\\FemboyCode',
        packaged: false
      }
    },
    onChatEvent(callback: (event: ChatEvent) => void) {
      listeners.add(callback)
      return () => listeners.delete(callback)
    }
  }
}
