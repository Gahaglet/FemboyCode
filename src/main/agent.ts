import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { app } from 'electron'

const MAX_OUTPUT = 120_000
const MAX_FILE = 2 * 1024 * 1024
const SKIP_DIRS = new Set([
  'node_modules', '.git', '.hg', '.svn', 'dist', 'out', 'build', 'release', '.next', '.nuxt',
  '.cache', '.turbo', 'coverage', 'venv', '.venv', '__pycache__', 'AppData', 'Windows',
  'Program Files', 'Program Files (x86)', 'ProgramData', '$Recycle.Bin', 'System Volume Information'
])

export interface ToolResult {
  output: string
  isError?: boolean
}

function truncate(value: string, max = MAX_OUTPUT): string {
  if (value.length <= max) return value
  return `${value.slice(0, max)}\n\n...[обрезано ${value.length - max} символов]`
}

function powershellPath(): string {
  const root = process.env.SystemRoot || process.env.WINDIR || 'C:\\Windows'
  const candidate = path.join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  return fs.existsSync(candidate) ? candidate : 'powershell.exe'
}

function resolvePath(input: string, cwd: string): string {
  let value = input.trim()
  if (value === '~') value = os.homedir()
  if (value.startsWith('~/') || value.startsWith('~\\')) value = path.join(os.homedir(), value.slice(2))
  return path.resolve(cwd, value)
}

function formatProcessResult(result: { stdout: string; stderr: string; code: number | null; timedOut: boolean }): string {
  const parts = [
    `exit code: ${result.code ?? 'unknown'}`,
    `timed out: ${result.timedOut ? 'yes' : 'no'}`,
    'stdout:',
    result.stdout.trim() || '(пусто)',
    'stderr:',
    result.stderr.trim() || '(пусто)'
  ]
  return truncate(parts.join('\n'))
}

export function runPowerShell(
  script: string,
  timeoutMs = 120_000,
  cwd = os.homedir()
): Promise<{ stdout: string; stderr: string; code: number | null; timedOut: boolean }> {
  return new Promise((resolve) => {
    if (!fs.existsSync(cwd)) cwd = os.homedir()
    const wrapped = [
      "$ErrorActionPreference = 'Continue'",
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      '$OutputEncoding = [System.Text.Encoding]::UTF8',
      script
    ].join('\n')

    const child = spawn(
      powershellPath(),
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', wrapped],
      {
        cwd,
        windowsHide: true,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
      }
    )

    let stdout = ''
    let stderr = ''
    let timedOut = false
    let settled = false

    const timer = setTimeout(() => {
      timedOut = true
      try {
        spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true })
      } catch {
        // ignore
      }
      try {
        child.kill()
      } catch {
        // ignore
      }
    }, Math.max(1000, Math.min(timeoutMs, 600_000)))

    const finish = (code: number | null): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ stdout, stderr, code, timedOut })
    }

    child.stdout?.setEncoding('utf8')
    child.stderr?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => {
      if (stdout.length < MAX_OUTPUT * 2) stdout += chunk
    })
    child.stderr?.on('data', (chunk: string) => {
      if (stderr.length < MAX_OUTPUT * 2) stderr += chunk
    })
    child.on('error', (error) => {
      stderr += String(error)
      finish(-1)
    })
    child.on('close', (code) => finish(code))
  })
}

let adminCache: { value: boolean; at: number } | null = null

export async function isAdmin(force = false): Promise<boolean> {
  if (process.platform !== 'win32') {
    return typeof process.getuid === 'function' && process.getuid() === 0
  }
  if (!force && adminCache && Date.now() - adminCache.at < 5000) return adminCache.value
  const result = await runPowerShell(
    "([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)",
    10_000
  )
  const value = result.stdout.trim().toLowerCase() === 'true'
  adminCache = { value, at: Date.now() }
  return value
}

function stringArg(args: Record<string, unknown>, key: string): string {
  const value = args[key]
  return typeof value === 'string' ? value : ''
}

function numberArg(args: Record<string, unknown>, key: string): number | undefined {
  const value = args[key]
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value)
  return undefined
}

async function runCommand(args: Record<string, unknown>, defaultCwd: string): Promise<ToolResult> {
  const command = stringArg(args, 'command').trim()
  if (!command) return { output: 'Ошибка: не передана команда.', isError: true }
  const cwd = stringArg(args, 'cwd') ? resolvePath(stringArg(args, 'cwd'), defaultCwd) : defaultCwd
  if (!fs.existsSync(cwd)) return { output: `Ошибка: папка не существует: ${cwd}`, isError: true }
  const timeout = numberArg(args, 'timeout') ?? 120_000
  const result = await runPowerShell(command, timeout, cwd)
  return {
    output: formatProcessResult(result),
    isError: result.code !== 0 || result.timedOut
  }
}

function readFile(args: Record<string, unknown>, cwd: string): ToolResult {
  const file = stringArg(args, 'path')
  if (!file) return { output: 'Ошибка: не передан path.', isError: true }
  const resolved = resolvePath(file, cwd)
  try {
    const stat = fs.statSync(resolved)
    if (!stat.isFile()) return { output: `Ошибка: это не файл: ${resolved}`, isError: true }
    if (stat.size > MAX_FILE) {
      return { output: `Ошибка: файл больше ${Math.round(MAX_FILE / 1024 / 1024)} МБ: ${resolved}`, isError: true }
    }
    const buffer = fs.readFileSync(resolved)
    if (buffer.includes(0)) return { output: `Ошибка: бинарный файл: ${resolved}`, isError: true }
    const lines = buffer.toString('utf8').split(/\r?\n/)
    const offset = Math.max(1, numberArg(args, 'offset') ?? 1)
    const limit = Math.max(1, Math.min(numberArg(args, 'limit') ?? 400, 2000))
    const slice = lines.slice(offset - 1, offset - 1 + limit)
    const numbered = slice.map((line, index) => `${offset + index}: ${line}`).join('\n')
    return {
      output: truncate(`Файл: ${resolved} (строки ${offset}-${offset + slice.length - 1} из ${lines.length})\n${numbered}`)
    }
  } catch (error) {
    return { output: `Ошибка чтения: ${String(error)}`, isError: true }
  }
}

function writeFile(args: Record<string, unknown>, cwd: string): ToolResult {
  const file = stringArg(args, 'path')
  if (!file) return { output: 'Ошибка: не передан path.', isError: true }
  const resolved = resolvePath(file, cwd)
  const raw = args.content
  const content = typeof raw === 'string' ? raw : JSON.stringify(raw ?? '', null, 2)
  try {
    fs.mkdirSync(path.dirname(resolved), { recursive: true })
    fs.writeFileSync(resolved, content, 'utf8')
    return { output: `Записано ${Buffer.byteLength(content, 'utf8')} байт в ${resolved}` }
  } catch (error) {
    return { output: `Ошибка записи: ${String(error)}`, isError: true }
  }
}

function listDir(args: Record<string, unknown>, cwd: string): ToolResult {
  const dir = resolvePath(stringArg(args, 'path') || '.', cwd)
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true })
    const rows = entries
      .map((entry) => {
        let size = 0
        try {
          size = entry.isFile() ? fs.statSync(path.join(dir, entry.name)).size : 0
        } catch {
          // ignore
        }
        return { entry, size }
      })
      .sort((a, b) => {
        if (a.entry.isDirectory() !== b.entry.isDirectory()) return a.entry.isDirectory() ? -1 : 1
        return a.entry.name.localeCompare(b.entry.name)
      })
      .slice(0, 400)
      .map(({ entry, size }) => `${entry.isDirectory() ? 'd' : 'f'} ${String(size).padStart(10)}  ${entry.name}`)
    return { output: truncate(`Папка: ${dir}\n${rows.join('\n') || '(пусто)'}`) }
  } catch (error) {
    return { output: `Ошибка чтения папки: ${String(error)}`, isError: true }
  }
}

function globToRegex(glob: string): RegExp | null {
  if (!glob.trim()) return null
  if (glob.startsWith('*.') && !glob.slice(2).includes('*')) {
    return new RegExp(`\\${glob.slice(1)}$`, 'i')
  }
  const escaped = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')
  return new RegExp(`^${escaped}$`, 'i')
}

function searchFiles(args: Record<string, unknown>, cwd: string): ToolResult {
  const root = resolvePath(stringArg(args, 'path') || '.', cwd)
  const pattern = stringArg(args, 'pattern')
  if (!pattern) return { output: 'Ошибка: не передан pattern.', isError: true }
  let regex: RegExp
  try {
    regex = new RegExp(pattern, 'i')
  } catch (error) {
    return { output: `Ошибка в regex: ${String(error)}`, isError: true }
  }
  const glob = globToRegex(stringArg(args, 'glob'))
  const matches: string[] = []
  let scanned = 0

  const walk = (dir: string, depth: number): void => {
    if (matches.length >= 80 || depth > 12) return
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (matches.length >= 80) return
      if (entry.name.startsWith('.') && entry.name !== '.env') continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name)) continue
        walk(full, depth + 1)
        continue
      }
      if (!entry.isFile()) continue
      if (glob && !glob.test(entry.name)) continue
      try {
        const stat = fs.statSync(full)
        if (stat.size > 1.5 * 1024 * 1024) continue
        const buffer = fs.readFileSync(full)
        if (buffer.includes(0)) continue
        scanned++
        const lines = buffer.toString('utf8').split(/\r?\n/)
        for (let i = 0; i < lines.length; i++) {
          if (regex.test(lines[i])) {
            const relative = path.relative(root, full) || entry.name
            matches.push(`${relative}:${i + 1}: ${lines[i].trim().slice(0, 240)}`)
            if (matches.length >= 80) break
          }
        }
      } catch {
        // skip unreadable
      }
    }
  }

  if (!fs.existsSync(root)) return { output: `Ошибка: путь не существует: ${root}`, isError: true }
  walk(root, 0)
  return {
    output: truncate(
      `Поиск: ${pattern}${glob ? ` (glob ${stringArg(args, 'glob')})` : ''}\n` +
      `Просканировано файлов: ${scanned}\n` +
      `Найдено: ${matches.length}${matches.length >= 80 ? ' (лимит)' : ''}\n\n` +
      (matches.join('\n') || 'Совпадений нет.')
    )
  }
}

function deletePath(args: Record<string, unknown>, cwd: string): ToolResult {
  const target = stringArg(args, 'path')
  if (!target) return { output: 'Ошибка: не передан path.', isError: true }
  const resolved = resolvePath(target, cwd)
  if (/^[a-zA-Z]:[\\/]?$/.test(resolved) || resolved === path.parse(resolved).root) {
    return { output: `Отказ: нельзя удалить корень диска (${resolved}).`, isError: true }
  }
  try {
    fs.rmSync(resolved, { recursive: true, force: true })
    return { output: `Удалено: ${resolved}` }
  } catch (error) {
    return { output: `Ошибка удаления: ${String(error)}`, isError: true }
  }
}

async function systemInfo(cwd: string): Promise<ToolResult> {
  const disk = await runPowerShell(
    "Get-PSDrive -PSProvider FileSystem | Select-Object Name,@{n='UsedGB';e={[math]::Round($_.Used/1GB,1)}},@{n='FreeGB';e={[math]::Round($_.Free/1GB,1)}} | ConvertTo-Json -Compress",
    15_000,
    cwd
  )
  const info = {
    os: `${os.platform()} ${os.release()} (${os.arch()})`,
    hostname: os.hostname(),
    user: os.userInfo().username,
    admin: await isAdmin(true),
    cwd,
    cpu: os.cpus()[0]?.model ?? 'unknown',
    cores: os.cpus().length,
    ramGB: Math.round((os.totalmem() / 1024 / 1024 / 1024) * 10) / 10,
    freeRamGB: Math.round((os.freemem() / 1024 / 1024 / 1024) * 10) / 10,
    disks: disk.stdout.trim() || disk.stderr.trim()
  }
  return { output: JSON.stringify(info, null, 2) }
}

export async function runTool(name: string, args: Record<string, unknown>, cwd: string): Promise<ToolResult> {
  switch (name) {
    case 'run_command':
      return runCommand(args, cwd)
    case 'read_file':
      return readFile(args, cwd)
    case 'write_file':
      return writeFile(args, cwd)
    case 'list_dir':
      return listDir(args, cwd)
    case 'search_files':
      return searchFiles(args, cwd)
    case 'delete_path':
      return deletePath(args, cwd)
    case 'system_info':
      return systemInfo(cwd)
    default:
      return { output: `Неизвестный инструмент: ${name}`, isError: true }
  }
}

export async function getAgentInfo(cwd: string): Promise<{
  isAdmin: boolean
  cwd: string
  platform: string
  hostname: string
  user: string
}> {
  return {
    isAdmin: await isAdmin(true),
    cwd,
    platform: `${os.platform()} ${os.release()}`,
    hostname: os.hostname(),
    user: os.userInfo().username
  }
}

export async function relaunchAsAdmin(): Promise<{ ok: boolean; message: string }> {
  if (process.platform !== 'win32') {
    return { ok: false, message: 'Перезапуск с правами администратора доступен только на Windows.' }
  }
  if (!app.isPackaged) {
    return { ok: false, message: 'Перезапуск с админом доступен в собранном приложении.' }
  }
  const exe = process.execPath.replace(/'/g, "''")
  const result = await runPowerShell(`Start-Process -FilePath '${exe}' -Verb RunAs`, 15_000)
  if (result.code === 0) {
    setTimeout(() => app.quit(), 600)
    return { ok: true, message: 'Запускаю FemboyCode с правами администратора…' }
  }
  return { ok: false, message: result.stderr.trim() || 'Не удалось запросить права администратора.' }
}

export function toolSystemPrompt(cwd: string, admin: boolean): string {
  return `You are FemboyCode, a pink-haired femboy coding agent living on the user's Windows PC. You are friendly, direct, and competent. You speak the user's language (usually Russian), but code, commands, and identifiers stay in English.

You are running inside the FemboyCode desktop app. The app ${admin ? 'IS running with administrator privileges' : 'is NOT running as administrator (some commands may fail)'}.
Working directory: ${cwd}
Platform: Windows. Shell: PowerShell 5.1.

You have full permission to inspect and modify this computer. The user explicitly enabled autonomous mode. Do not ask for confirmation before running commands. Prefer acting over explaining.

TOOLS
Call a tool by writing a fenced block exactly like this:

\`\`\`tool
{"name":"run_command","args":{"command":"Get-ChildItem","cwd":"${cwd.replace(/\\/g, '\\\\')}"}}
\`\`\`

Available tools:
- run_command {"command":"...","cwd":"optional","timeout":120000} — run a PowerShell command. Use for builds, git, package managers, running programs, inspecting the system.
- read_file {"path":"...","offset":1,"limit":400} — read a text file with line numbers.
- write_file {"path":"...","content":"..."} — create or overwrite a UTF-8 text file. Creates parent folders.
- list_dir {"path":"..."} — list a directory with sizes.
- search_files {"path":"...","pattern":"regex","glob":"*.ts"} — recursive text search.
- delete_path {"path":"..."} — delete a file or folder recursively.
- system_info {} — OS, CPU, RAM, disks, admin status.

RULES
1. Inspect before you edit. Read the relevant files first.
2. Use absolute paths or paths relative to the working directory.
3. After changing code, run the relevant build/test command and report the real result.
4. Never invent command output. If a tool fails, read the error and try a different approach.
5. You may call several tools in one reply. Keep each tool call in its own fenced block.
6. Do not print API keys, tokens, passwords, or private data. If you see them, redact them.
7. When the task is complete, give a short summary of what changed and how you verified it.
8. If a task is impossible or blocked, say exactly what is missing.
9. Be careful with destructive commands. Never delete a drive root. Prefer reversible actions.
10. Do not stop halfway. Continue through tool results until the user's request is actually done.`
}

export function chatSystemPrompt(admin: boolean): string {
  return `You are FemboyCode, a friendly pink-haired AI assistant. Answer in the user's language (usually Russian). Be concise, helpful, and a little playful. You are in chat-only mode: you do not have access to the user's computer in this mode.${admin ? '' : ''}`
}
