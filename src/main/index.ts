import { app, BrowserWindow, nativeImage, session, shell } from 'electron'
import path from 'node:path'
import { registerIpc } from './ipc'
import { SettingsStore } from './settings'
import { ChatStore } from './store'

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.setName('FemboyCode')
  app.setAppUserModelId('one.femboycode.FemboyCode')

  let mainWindow: BrowserWindow | null = null

  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, 'icon.png')
    : path.join(__dirname, '../../build/icon.png')

  function createWindow(): void {
    mainWindow = new BrowserWindow({
      width: 1380,
      height: 900,
      minWidth: 1040,
      minHeight: 700,
      show: false,
      autoHideMenuBar: true,
      backgroundColor: '#140d12',
      title: 'FemboyCode',
      icon: nativeImage.createFromPath(iconPath),
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        spellcheck: false
      }
    })

    mainWindow.on('ready-to-show', () => {
      mainWindow?.show()
    })

    mainWindow.on('closed', () => {
      mainWindow = null
    })

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('https://') || url.startsWith('http://')) {
        void shell.openExternal(url)
      }
      return { action: 'deny' }
    })

    mainWindow.webContents.on('will-navigate', (event, url) => {
      const current = mainWindow?.webContents.getURL() ?? ''
      if (url !== current) {
        event.preventDefault()
        if (url.startsWith('https://') || url.startsWith('http://')) void shell.openExternal(url)
      }
    })

    if (process.env.ELECTRON_RENDERER_URL) {
      void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
    } else {
      void mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
    }
  }

  app.whenReady().then(() => {
    const settings = new SettingsStore(path.join(app.getPath('userData'), 'settings.json'))
    const chats = new ChatStore(path.join(app.getPath('userData'), 'chats.json'))
    registerIpc(settings, chats, () => mainWindow)

    session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
      callback(false)
    })

    createWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
