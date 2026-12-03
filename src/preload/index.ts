import { contextBridge, ipcRenderer } from 'electron'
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
} from '../shared/types'

const api = {
  getSettings: (): Promise<PublicSettings> => ipcRenderer.invoke('settings:get'),
  saveProvider: (input: ProviderSaveInput): Promise<PublicSettings> => ipcRenderer.invoke('settings:saveProvider', input),
  saveAgent: (input: AgentSaveInput): Promise<PublicSettings> => ipcRenderer.invoke('settings:saveAgent', input),
  saveGeneral: (input: GeneralSaveInput): Promise<PublicSettings> => ipcRenderer.invoke('settings:saveGeneral', input),
  listModels: (providerId: ProviderId): Promise<{ models: string[]; warning?: string; settings: PublicSettings }> =>
    ipcRenderer.invoke('models:list', providerId),
  listChats: (): Promise<ChatSummary[]> => ipcRenderer.invoke('chats:list'),
  getChat: (chatId: string): Promise<Chat | null> => ipcRenderer.invoke('chats:get', chatId),
  createChat: (input: { providerId?: ProviderId; model?: string }): Promise<Chat> => ipcRenderer.invoke('chats:create', input),
  deleteChat: (chatId: string): Promise<ChatSummary[]> => ipcRenderer.invoke('chats:delete', chatId),
  renameChat: (input: { chatId: string; title: string }): Promise<ChatSummary[]> => ipcRenderer.invoke('chats:rename', input),
  exportChat: (chatId: string): Promise<{ ok: boolean; path?: string }> => ipcRenderer.invoke('chats:export', chatId),
  sendChat: (input: SendChatInput): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('chat:send', input),
  stopChat: (chatId: string): Promise<{ ok: boolean }> => ipcRenderer.invoke('chat:stop', chatId),
  getAgentInfo: (): Promise<AgentInfo> => ipcRenderer.invoke('agent:info'),
  relaunchAdmin: (): Promise<{ ok: boolean; message: string }> => ipcRenderer.invoke('agent:relaunchAdmin'),
  selectDirectory: (): Promise<string | null> => ipcRenderer.invoke('dialog:selectDirectory'),
  openExternal: (url: string): Promise<boolean> => ipcRenderer.invoke('app:openExternal', url),
  appInfo: (): Promise<{ version: string; userData: string; packaged: boolean }> => ipcRenderer.invoke('app:info'),
  onChatEvent: (callback: (event: ChatEvent) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: ChatEvent): void => callback(payload)
    ipcRenderer.on('chat:event', listener)
    return () => ipcRenderer.removeListener('chat:event', listener)
  }
}

contextBridge.exposeInMainWorld('femboy', api)
