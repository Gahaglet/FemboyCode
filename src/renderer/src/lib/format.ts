import type { ToolCallRecord } from '@shared/types'

export function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  if (sameDay) return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return 'вчера'
  return date.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' })
}

export function formatDuration(startedAt: number, finishedAt?: number): string {
  const ms = (finishedAt ?? Date.now()) - startedAt
  if (ms < 1000) return `${ms} мс`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} с`
  return `${Math.floor(ms / 60_000)} мин ${Math.round((ms % 60_000) / 1000)} с`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`
}

export function toolSummary(tool: ToolCallRecord): string {
  const args = tool.args
  switch (tool.name) {
    case 'run_command':
      return typeof args.command === 'string' ? args.command : 'команда'
    case 'read_file':
    case 'write_file':
    case 'delete_path':
      return typeof args.path === 'string' ? args.path : 'файл'
    case 'list_dir':
      return typeof args.path === 'string' ? args.path : 'папка'
    case 'search_files':
      return `${String(args.pattern ?? '')}${args.glob ? ` (${String(args.glob)})` : ''}`
    case 'system_info':
      return 'информация о системе'
    default:
      return tool.name
  }
}

export function stripToolBlocks(text: string): string {
  return text
    .replace(/```(?:tool|json)\s*([\s\S]*?)```/gi, (full, body: string) => {
      try {
        const parsed = JSON.parse(body.trim()) as Record<string, unknown>
        const name = typeof parsed.name === 'string' ? parsed.name : typeof parsed.tool === 'string' ? parsed.tool : ''
        if (['run_command', 'read_file', 'write_file', 'list_dir', 'search_files', 'delete_path', 'system_info'].includes(name)) {
          return ''
        }
      } catch {
        // not a tool call
      }
      return full
    })
    .trim()
}

export function isToolCallBlock(text: string): boolean {
  try {
    const parsed = JSON.parse(text.trim()) as Record<string, unknown>
    const name = typeof parsed.name === 'string' ? parsed.name : typeof parsed.tool === 'string' ? parsed.tool : ''
    return ['run_command', 'read_file', 'write_file', 'list_dir', 'search_files', 'delete_path', 'system_info'].includes(name)
  } catch {
    return false
  }
}
