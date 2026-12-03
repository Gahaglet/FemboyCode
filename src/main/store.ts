import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { Chat, ChatMessage, ChatSummary, ProviderId } from '../shared/types'

function makeId(prefix: string): string {
  return `${prefix}_${randomUUID()}`
}

function titleFrom(text: string): string {
  const clean = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`~[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!clean) return 'Новый чат'
  return clean.length > 52 ? `${clean.slice(0, 52)}…` : clean
}

export class ChatStore {
  private readonly filePath: string
  private chats: Chat[] = []

  constructor(filePath: string) {
    this.filePath = filePath
    this.load()
  }

  private load(): void {
    try {
      if (!fs.existsSync(this.filePath)) return
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as unknown
      if (!Array.isArray(parsed)) return
      this.chats = parsed.filter((chat): chat is Chat => {
        return Boolean(
          chat &&
          typeof chat === 'object' &&
          typeof (chat as Chat).id === 'string' &&
          Array.isArray((chat as Chat).messages)
        )
      })
      this.chats.sort((a, b) => b.updatedAt - a.updatedAt)
    } catch (error) {
      console.error('Failed to load chats:', error)
    }
  }

  save(): void {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true })
      const tmp = `${this.filePath}.tmp`
      fs.writeFileSync(tmp, JSON.stringify(this.chats, null, 2), 'utf8')
      fs.renameSync(tmp, this.filePath)
    } catch (error) {
      console.error('Failed to save chats:', error)
    }
  }

  list(): ChatSummary[] {
    return this.chats
      .slice()
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((chat) => ({
        id: chat.id,
        title: chat.title,
        updatedAt: chat.updatedAt,
        messageCount: chat.messages.filter((m) => !m.hidden).length
      }))
  }

  get(id: string): Chat | undefined {
    return this.chats.find((chat) => chat.id === id)
  }

  create(providerId: ProviderId, model: string): Chat {
    const now = Date.now()
    const chat: Chat = {
      id: makeId('chat'),
      title: 'Новый чат',
      createdAt: now,
      updatedAt: now,
      providerId,
      model,
      messages: []
    }
    this.chats.unshift(chat)
    if (this.chats.length > 250) this.chats = this.chats.slice(0, 250)
    this.save()
    return chat
  }

  delete(id: string): void {
    this.chats = this.chats.filter((chat) => chat.id !== id)
    this.save()
  }

  rename(id: string, title: string): void {
    const chat = this.get(id)
    if (!chat) return
    chat.title = title.trim().slice(0, 80) || 'Новый чат'
    chat.updatedAt = Date.now()
    this.save()
  }

  appendMessage(chatId: string, message: ChatMessage): void {
    const chat = this.get(chatId)
    if (!chat) throw new Error('Чат не найден')
    chat.messages.push(message)
    chat.updatedAt = Date.now()
    if (message.role === 'user' && !message.hidden) {
      const firstUser = chat.messages.find((m) => m.role === 'user' && !m.hidden)
      if (firstUser && firstUser.id === message.id && (chat.title === 'Новый чат' || !chat.title)) {
        chat.title = titleFrom(message.content)
      }
    }
    this.save()
  }

  updateMessage(chatId: string, messageId: string, patch: Partial<ChatMessage>): ChatMessage | undefined {
    const chat = this.get(chatId)
    if (!chat) return undefined
    const message = chat.messages.find((m) => m.id === messageId)
    if (!message) return undefined
    Object.assign(message, patch)
    chat.updatedAt = Date.now()
    this.save()
    return message
  }

  exportMarkdown(id: string): string {
    const chat = this.get(id)
    if (!chat) return ''
    const lines: string[] = [`# ${chat.title}`, '', `_${new Date(chat.createdAt).toLocaleString('ru-RU')}_`, '']
    for (const message of chat.messages) {
      if (message.hidden) continue
      const who = message.role === 'user' ? 'Ты' : 'FemboyCode'
      lines.push(`## ${who}`, '', message.content || '_пусто_', '')
      if (message.toolCalls?.length) {
        for (const tool of message.toolCalls) {
          lines.push(`### ${tool.name}`, '', '```text', tool.output || '', '```', '')
        }
      }
    }
    return lines.join('\n')
  }
}
