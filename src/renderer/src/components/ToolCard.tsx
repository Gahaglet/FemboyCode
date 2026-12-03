import { useState, type ReactElement } from 'react'
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  FileText,
  FolderOpen,
  Loader2,
  PenLine,
  Search,
  Terminal,
  Trash2
} from 'lucide-react'
import type { ToolCallRecord } from '@shared/types'
import { formatDuration, toolSummary } from '../lib/format'

const TOOL_LABELS: Record<string, string> = {
  run_command: 'Команда',
  read_file: 'Чтение файла',
  write_file: 'Запись файла',
  list_dir: 'Список папки',
  search_files: 'Поиск',
  delete_path: 'Удаление',
  system_info: 'Система'
}

function ToolIcon({ name }: { name: string }): ReactElement {
  const size = 15
  switch (name) {
    case 'run_command':
      return <Terminal size={size} />
    case 'read_file':
    case 'write_file':
      return <FileText size={size} />
    case 'list_dir':
      return <FolderOpen size={size} />
    case 'search_files':
      return <Search size={size} />
    case 'delete_path':
      return <Trash2 size={size} />
    case 'system_info':
      return <Cpu size={size} />
    default:
      return <PenLine size={size} />
  }
}

export function ToolCard({ tool }: { tool: ToolCallRecord }): ReactElement {
  const [expanded, setExpanded] = useState(tool.status === 'error')
  const [copied, setCopied] = useState(false)
  const output = tool.output ?? ''
  const lines = output.split('\n')
  const preview = lines.slice(0, 14).join('\n')
  const hasMore = lines.length > 14

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(output)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // ignore
    }
  }

  return (
    <div className={`tool-card tool-${tool.status}`}>
      <div className="tool-head">
        <span className="tool-icon">
          <ToolIcon name={tool.name} />
        </span>
        <span className="tool-name">{TOOL_LABELS[tool.name] ?? tool.name}</span>
        <span className="tool-status">
          {tool.status === 'running' && <Loader2 size={13} className="spin" />}
          {tool.status === 'done' && <Check size={13} />}
          {tool.status === 'error' && <AlertTriangle size={13} />}
          {tool.status === 'running' ? 'выполняется' : formatDuration(tool.startedAt, tool.finishedAt)}
        </span>
      </div>
      <div className="tool-summary" title={toolSummary(tool)}>
        <code>{toolSummary(tool)}</code>
      </div>
      {tool.status === 'running' && !output && (
        <div className="tool-running">
          <span />
          <span />
          <span />
        </div>
      )}
      {output && (
        <div className="tool-output-wrap">
          <div className="tool-output-head">
            <span>вывод</span>
            <button type="button" onClick={copy}>
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {copied ? 'скопировано' : 'копировать'}
            </button>
          </div>
          <pre className="tool-output">{expanded ? output : preview}</pre>
          {hasMore && (
            <button type="button" className="tool-more" onClick={() => setExpanded((value) => !value)}>
              {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              {expanded ? 'Свернуть' : `Показать ещё ${lines.length - 14} строк`}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
