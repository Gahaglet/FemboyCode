const { app, BrowserWindow, dialog } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

app.disableHardwareAcceleration()

const outDir = path.join(__dirname, '..', 'shots')
fs.mkdirSync(outDir, { recursive: true })
const logFile = path.join(outDir, 'shot.log')
fs.writeFileSync(logFile, '', 'utf8')

function log(...args) {
  const line = args.map((value) => (value instanceof Error ? value.stack : String(value))).join(' ')
  fs.appendFileSync(logFile, `${new Date().toISOString()} ${line}\n`)
  process.stdout.write(`${line}\n`)
}

process.on('uncaughtException', (error) => log('UNCAUGHT', error))
process.on('unhandledRejection', (error) => log('UNHANDLED', error))

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function main() {
  const win = new BrowserWindow({
    width: 1380,
    height: 900,
    x: 40,
    y: 40,
    show: true,
    backgroundColor: '#0e090d',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false
    }
  })

  win.webContents.on('render-process-gone', (_event, details) => log('RENDER GONE', JSON.stringify(details)))
  win.on('unresponsive', () => log('WINDOW UNRESPONSIVE'))
  win.webContents.on('console-message', (_event, level, message) => {
    if (level >= 2) log('[renderer]', message)
  })

  log('load')
  await win.loadFile(path.join(__dirname, '..', 'out', 'renderer', 'index.html'))
  await sleep(2200)

  const shot = async (name) => {
    await sleep(400)
    log('capture', name)
    const image = await win.webContents.capturePage()
    const file = path.join(outDir, `${name}.png`)
    fs.writeFileSync(file, image.toPNG())
    const size = image.getSize()
    log(`shot ${name}: ${size.width}x${size.height}`)
  }

  const run = async (label, script) => {
    log('eval', label)
    const result = await win.webContents.executeJavaScript(script, true)
    log('eval result', label, JSON.stringify(result))
    return result
  }

  await shot('01-chat')

  await run(
    'open-settings',
    `(() => {
      const button = document.querySelector('.topbar button[title^="Настройки"]')
      if (button) button.click()
      return Boolean(button)
    })()`
  )
  await sleep(800)
  await shot('02-settings-providers')

  await run(
    'agent-tab',
    `(() => {
      const tabs = Array.from(document.querySelectorAll('.modal-tabs button'))
      if (tabs[1]) tabs[1].click()
      return tabs.length
    })()`
  )
  await sleep(400)
  await shot('03-settings-agent')

  await run(
    'about-tab',
    `(() => {
      const tabs = Array.from(document.querySelectorAll('.modal-tabs button'))
      if (tabs[2]) tabs[2].click()
      return tabs.length
    })()`
  )
  await sleep(400)
  await shot('04-settings-about')

  await run(
    'delete-chat',
    `(() => {
      const close = document.querySelector('.modal-head .icon-btn')
      if (close) close.click()
      window.confirm = () => true
      const danger = document.querySelector('.chat-actions .danger')
      if (danger) danger.click()
      return Boolean(danger)
    })()`
  )
  await sleep(800)
  await shot('05-welcome')

  await run(
    'quick-prompt',
    `(() => {
      const card = document.querySelector('.quick-card')
      if (card) card.click()
      return Boolean(card)
    })()`
  )
  await sleep(7500)
  await shot('06-demo-chat')

  log('done')
  win.destroy()
  app.quit()
}

app.whenReady().then(main).catch((error) => {
  log('MAIN FAILED', error)
  try {
    dialog.showErrorBox('shot failed', String(error && error.stack ? error.stack : error))
  } catch {
    // ignore
  }
  app.exit(1)
})
