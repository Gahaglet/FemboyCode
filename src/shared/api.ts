import type {
  AgentInfo,
  AgentSaveInput,
  Chat,
  ChatEvent,
  ChatSummary,
  GeneralSaveInput,
  ProviderId,
  ProviderSaveInput,
  PublicSettings,
  SendChatInput
} from './types'

export interface FemboyApi {
  getSettings(): Promise<PublicSettings>
  saveProvider(input: ProviderSaveInput): Promise<PublicSettings>
  saveAgent(input: AgentSaveInput): Promise<PublicSettings>
  saveGeneral(input: GeneralSaveInput): Promise<PublicSettings>
  listModels(providerId: ProviderId): Promise<{ models: string[]; warning?: string; settings: PublicSettings }>
  listChats(): Promise<ChatSummary[]>
  getChat(chatId: string): Promise<Chat | null>
  createChat(input: { providerId?: ProviderId; model?: string }): Promise<Chat>
  deleteChat(chatId: string): Promise<ChatSummary[]>
  renameChat(input: { chatId: string; title: string }): Promise<ChatSummary[]>
  exportChat(chatId: string): Promise<{ ok: boolean; path?: string }>
  sendChat(input: SendChatInput): Promise<{ ok: boolean; error?: string }>
  stopChat(chatId: string): Promise<{ ok: boolean }>
  getAgentInfo(): Promise<AgentInfo>
  relaunchAdmin(): Promise<{ ok: boolean; message: string }>
  selectDirectory(): Promise<string | null>
  openExternal(url: string): Promise<boolean>
  appInfo(): Promise<{ version: string; userData: string; packaged: boolean }>
  onChatEvent(callback: (event: ChatEvent) => void): () => void
}
