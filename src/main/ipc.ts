import {
  app,
  dialog,
  ipcMain,
  shell,
  type BrowserWindow,
  type OpenDialogOptions,
  type SaveDialogOptions
} from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { isProviderId } from '../shared/providers'
import type {
  AgentSaveInput,
  GeneralSaveInput,
  ProviderSaveInput,
  SendChatInput
} from '../shared/types'
import { getAgentInfo, relaunchAsAdmin } from './agent'
import { listModels } from './providers'
import { startChat, stopChat } from './runner'
import type { SettingsStore } from './settings'
import type { ChatStore } from './store'

function sanitizeFilename(value: string): string {
  return value.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 80) || 'chat'
}

export function registerIpc(
  settings: SettingsStore,
  chats: ChatStore,
  getWindow: () => BrowserWindow | null
): void {
  ipcMain.handle('settings:get', () => settings.publicSettings())

  ipcMain.handle('settings:saveProvider', (_event, input: ProviderSaveInput) => {
    return settings.saveProvider(input)
  })

  ipcMain.handle('settings:saveAgent', (_event, input: AgentSaveInput) => {
    return settings.saveAgent(input)
  })

  ipcMain.handle('settings:saveGeneral', (_event, input: GeneralSaveInput) => {
    return settings.saveGeneral(input)
  })

  ipcMain.handle('models:list', async (_event, providerId: unknown) => {
    if (!isProviderId(providerId)) throw new Error('Неизвестный провайдер')
    const result = await listModels(settings, providerId)
    settings.setModels(providerId, result.models)
    return { ...result, settings: settings.publicSettings() }
  })

  ipcMain.handle('chats:list', () => chats.list())

  ipcMain.handle('chats:get', (_event, chatId: unknown) => {
    if (typeof chatId !== 'string') return null
    return chats.get(chatId) ?? null
  })

  ipcMain.handle('chats:create', (_event, input: { providerId?: unknown; model?: unknown }) => {
    const providerId = isProviderId(input?.providerId) ? input.providerId : settings.publicSettings().activeProvider
    const model = typeof input?.model === 'string' ? input.model : settings.publicSettings().activeModel
    return chats.create(providerId, model)
  })

  ipcMain.handle('chats:delete', (_event, chatId: unknown) => {
    if (typeof chatId !== 'string') return chats.list()
    chats.delete(chatId)
    return chats.list()
  })

  ipcMain.handle('chats:rename', (_event, input: { chatId?: unknown; title?: unknown }) => {
    if (typeof input?.chatId === 'string' && typeof input?.title === 'string') {
      chats.rename(input.chatId, input.title)
    }
    return chats.list()
  })

  ipcMain.handle('chats:export', async (_event, chatId: unknown) => {
    if (typeof chatId !== 'string') return { ok: false }
    const chat = chats.get(chatId)
    if (!chat) return { ok: false }
    const window = getWindow()
    const options: SaveDialogOptions = {
      title: 'Экспорт чата',
      defaultPath: `FemboyCode-${sanitizeFilename(chat.title)}.md`,
      filters: [{ name: 'Markdown', extensions: ['md'] }]
    }
    const result = window
      ? await dialog.showSaveDialog(window, options)
      : await dialog.showSaveDialog(options)
    if (result.canceled || !result.filePath) return { ok: false }
    fs.writeFileSync(result.filePath, chats.exportMarkdown(chatId), 'utf8')
    return { ok: true, path: result.filePath }
  })

  ipcMain.handle('chat:send', (_event, input: SendChatInput) => {
    const window = getWindow()
    if (!window) return { ok: false, error: 'Окно не найдено.' }
    if (!input || typeof input.chatId !== 'string' || typeof input.text !== 'string' || !input.text.trim()) {
      return { ok: false, error: 'Пустое сообщение.' }
    }
    if (!isProviderId(input.providerId)) return { ok: false, error: 'Неизвестный провайдер.' }
    return startChat(input, settings, chats, window)
  })

  ipcMain.handle('chat:stop', (_event, chatId: unknown) => {
    if (typeof chatId !== 'string') return { ok: false }
    return stopChat(chatId)
  })

  ipcMain.handle('agent:info', async () => {
    return getAgentInfo(settings.getAgent().cwd)
  })

  ipcMain.handle('agent:relaunchAdmin', async () => {
    return relaunchAsAdmin()
  })

  ipcMain.handle('dialog:selectDirectory', async () => {
    const window = getWindow()
    const options: OpenDialogOptions = {
      title: 'Рабочая папка агента',
      properties: ['openDirectory', 'createDirectory']
    }
    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  ipcMain.handle('app:openExternal', async (_event, url: unknown) => {
    if (typeof url !== 'string') return false
    try {
      const parsed = new URL(url)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
      await shell.openExternal(url)
      return true
    } catch {
      return false
    }
  })

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    userData: app.getPath('userData'),
    packaged: app.isPackaged
  }))
}
