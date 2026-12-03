import { useMemo, useRef, useState, type ReactElement } from 'react'
import {
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2
} from 'lucide-react'
import type { AgentInfo, ChatSummary } from '@shared/types'
import { formatTime } from '../lib/format'
import mascot from '../assets/mascot.png'

interface SidebarProps {
  chats: ChatSummary[]
  activeId: string | null
  agentInfo: AgentInfo | null
  version: string
  isMock: boolean
  open: boolean
  onSelect: (id: string) => void
  onNew: () => void
  onDelete: (id: string) => void
  onRename: (id: string, title: string) => void
  onOpenSettings: () => void
}

interface ChatGroup {
  label: string
  items: ChatSummary[]
}

function groupChats(chats: ChatSummary[]): ChatGroup[] {
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfYesterday = startOfToday - 86_400_000
  const weekAgo = startOfToday - 6 * 86_400_000
  const groups: ChatGroup[] = [
    { label: 'Сегодня', items: [] },
    { label: 'Вчера', items: [] },
    { label: 'На этой неделе', items: [] },
    { label: 'Ранее', items: [] }
  ]
  for (const chat of chats) {
    if (chat.updatedAt >= startOfToday) groups[0].items.push(chat)
    else if (chat.updatedAt >= startOfYesterday) groups[1].items.push(chat)
    else if (chat.updatedAt >= weekAgo) groups[2].items.push(chat)
    else groups[3].items.push(chat)
  }
  return groups.filter((group) => group.items.length > 0)
}

export function Sidebar({
  chats,
  activeId,
  agentInfo,
  version,
  isMock,
  open,
  onSelect,
  onNew,
  onDelete,
  onRename,
  onOpenSettings
}: SidebarProps): ReactElement {
  const [query, setQuery] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const cancelRef = useRef(false)

  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const filtered = needle
      ? chats.filter((chat) => chat.title.toLowerCase().includes(needle))
      : chats
    return groupChats(filtered)
  }, [chats, query])

  const startEditing = (chat: ChatSummary): void => {
    cancelRef.current = false
    setEditingId(chat.id)
    setDraft(chat.title)
  }

  const commitEditing = (chatId: string): void => {
    if (cancelRef.current) {
      cancelRef.current = false
      setEditingId(null)
      return
    }
    const title = draft.trim()
    if (title) onRename(chatId, title)
    setEditingId(null)
  }

  const removeChat = (chat: ChatSummary): void => {
    const confirmed = window.confirm(`Удалить чат «${chat.title}»?\n\nИстория сообщений будет удалена безвозвратно.`)
    if (confirmed) onDelete(chat.id)
  }

  const admin = Boolean(agentInfo?.isAdmin)

  return (
    <aside className={`sidebar ${open ? '' : 'closed'}`}>
      <div className="brand">
        <span className="brand-mark">
          <img src={mascot} alt="" />
        </span>
        <span className="brand-text">
          <strong>FemboyCode</strong>
          <small>AI agent</small>
        </span>
      </div>

      <button type="button" className="new-chat-btn" onClick={onNew}>
        <Plus size={16} />
        Новый чат
        <span className="new-chat-hint">Ctrl+N</span>
      </button>

      <div className="sidebar-search">
        <Search size={14} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Поиск по чатам"
          spellCheck={false}
          aria-label="Поиск по чатам"
        />
      </div>

      <div className="chat-list">
        {groups.length === 0 && (
          <div className="chat-list-empty">
            <MessageSquare size={20} />
            <span>{query ? 'Ничего не найдено' : 'Пока нет чатов'}</span>
          </div>
        )}
        {groups.map((group) => (
          <div key={group.label} className="chat-group">
            <div className="chat-group-label">
              <span>{group.label}</span>
              <span>{group.items.length}</span>
            </div>
            {group.items.map((chat) => {
              const editing = editingId === chat.id
              return (
                <div
                  key={chat.id}
                  className={`chat-item ${activeId === chat.id ? 'active' : ''} ${editing ? 'editing' : ''}`}
                >
                  {editing ? (
                    <input
                      className="chat-rename"
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onBlur={() => commitEditing(chat.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          event.currentTarget.blur()
                        } else if (event.key === 'Escape') {
                          cancelRef.current = true
                          event.currentTarget.blur()
                        }
                      }}
                      autoFocus
                      spellCheck={false}
                      aria-label="Новое название чата"
                    />
                  ) : (
                    <>
                      <button type="button" className="chat-select" onClick={() => onSelect(chat.id)}>
                        <span className="chat-item-title">{chat.title}</span>
                        <span className="chat-item-meta">
                          {formatTime(chat.updatedAt)} · {chat.messageCount}{' '}
                          {chat.messageCount === 1 ? 'сообщение' : 'сообщений'}
                        </span>
                      </button>
                      <div className="chat-actions">
                        <button type="button" title="Переименовать" onClick={() => startEditing(chat)}>
                          <Pencil size={12} />
                        </button>
                        <button type="button" className="danger" title="Удалить чат" onClick={() => removeChat(chat)}>
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        <button type="button" className={`agent-card ${admin ? 'ok' : 'warn'}`} onClick={onOpenSettings}>
          <span className="agent-card-icon">
            {admin ? <ShieldCheck size={17} /> : <ShieldAlert size={17} />}
          </span>
          <span className="agent-card-text">
            <strong>{admin ? 'Права администратора' : 'Без прав админа'}</strong>
            <small>{admin ? 'Агент может всё' : 'Нажми, чтобы настроить'}</small>
          </span>
        </button>
        <div className="sidebar-bottom">
          <button type="button" className="settings-link" onClick={onOpenSettings}>
            <Settings size={14} />
            Настройки
          </button>
          <span className="sidebar-version">
            {isMock ? <span className="demo-pill">DEMO</span> : `v${version}`}
          </span>
        </div>
      </div>
    </aside>
  )
}
