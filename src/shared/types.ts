export type ProviderId =
  | 'smartapi'
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'openrouter'
  | 'deepseek'
  | 'opencode'
  | 'pollinations'
  | 'ollama'
  | 'custom'

export type ProviderKind = 'openai' | 'anthropic' | 'gemini'

export interface ProviderMeta {
  id: ProviderId
  name: string
  short: string
  kind: ProviderKind
  defaultBaseUrl: string
  keyRequired: boolean
  description: string
  presetModels: string[]
  color: string
  hint?: string
}

export interface ProviderConnection {
  providerId: ProviderId
  baseUrl: string
  model: string
  models: string[]
  hasKey: boolean
  maskedKey: string
}

export interface AgentSettings {
  autoRun: boolean
  cwd: string
  maxSteps: number
}

export interface PublicSettings {
  activeProvider: ProviderId
  activeModel: string
  connections: Record<ProviderId, ProviderConnection>
  agent: AgentSettings
  theme: 'dark' | 'light'
  firstRun: boolean
  version: string
}

export type Role = 'system' | 'user' | 'assistant'

export interface ToolCallRecord {
  id: string
  name: string
  args: Record<string, unknown>
  status: 'running' | 'done' | 'error'
  output?: string
  startedAt: number
  finishedAt?: number
}

export interface ChatMessage {
  id: string
  role: Role
  content: string
  createdAt: number
  providerId?: ProviderId
  model?: string
  toolCalls?: ToolCallRecord[]
  hidden?: boolean
  kind?: 'tool-result'
  error?: string
}

export interface Chat {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  providerId: ProviderId
  model: string
  messages: ChatMessage[]
}

export interface ChatSummary {
  id: string
  title: string
  updatedAt: number
  messageCount: number
}

export interface AgentInfo {
  isAdmin: boolean
  cwd: string
  platform: string
  hostname: string
  user: string
}

export interface SendChatInput {
  chatId: string
  text: string
  providerId: ProviderId
  model: string
  agentMode: boolean
}

export type ChatEvent =
  | { type: 'chunk'; chatId: string; messageId: string; delta: string }
  | { type: 'tool'; chatId: string; messageId: string; tool: ToolCallRecord }
  | { type: 'tool-update'; chatId: string; messageId: string; tool: ToolCallRecord }
  | { type: 'done'; chatId: string; messageId: string }
  | { type: 'error'; chatId: string; messageId: string; error: string }
  | { type: 'title'; chatId: string; title: string }

export interface ProviderSaveInput {
  providerId: ProviderId
  apiKey?: string
  clearKey?: boolean
  baseUrl?: string
  model?: string
  models?: string[]
}

export interface AgentSaveInput {
  autoRun?: boolean
  cwd?: string
  maxSteps?: number
}

export interface GeneralSaveInput {
  activeProvider?: ProviderId
  activeModel?: string
  theme?: 'dark' | 'light'
  firstRun?: boolean
}

export interface StoredConnection {
  baseUrl: string
  model: string
  models: string[]
  apiKeyEnc?: string
}

export interface AppSettingsFile {
  version: 1
  activeProvider: ProviderId
  activeModel: string
  connections: Record<string, StoredConnection>
  agent: AgentSettings
  theme: 'dark' | 'light'
  firstRun: boolean
}
