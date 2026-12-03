import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Download,
  PanelLeft,
  Plus,
  Settings,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react'
import { PROVIDERS, PROVIDER_MAP } from '@shared/providers'
import type {
  AgentInfo,
  Chat,
  ChatEvent,
  ChatMessage,
  ChatSummary,
  ProviderId,
  PublicSettings
} from '@shared/types'
import { api } from './lib/api'
import { Composer } from './components/Composer'
import { MessageBubble } from './components/MessageBubble'
import { SettingsModal } from './components/SettingsModal'
import { Sidebar } from './components/Sidebar'
import { Welcome } from './components/Welcome'
import mascot from './assets/mascot.png'

type ToastState = { kind: 'ok' | 'error'; text: string } | null

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`
}

export default function App(): ReactElement {
  const [settings, setSettings] = useState<PublicSettings | null>(null)
  const [chats, setChats] = useState<ChatSummary[]>([])
  const [activeChat, setActiveChat] = useState<Chat | null>(null)
  const [agentInfo, setAgentInfo] = useState<AgentInfo | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [runningChats, setRunningChats] = useState<string[]>([])
  const [agentMode, setAgentMode] = useState(() => localStorage.getItem('fbc.agent-mode') !== 'off')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [toast, setToast] = useState<ToastState>(null)
  const [loading, setLoading] = useState(true)

  const activeChatIdRef = useRef<string | null>(null)
  const settingsRef = useRef<PublicSettings | null>(null)
  const lastModelRef = useRef<{ providerId: ProviderId; model: string }>({
    providerId: 'smartapi',
    model: ''
  })
  const scrollRef = useRef<HTMLElement | null>(null)
  const stickRef = useRef(true)
  const sendLockRef = useRef(false)
  const toastTimerRef = useRef<number | null>(null)

  const showToast = useCallback((kind: 'ok' | 'error', text: string): void => {
    setToast({ kind, text })
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4200)
  }, [])

  const refreshChats = useCallback(async (): Promise<void> => {
    try {
      setChats(await api.listChats())
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const [nextSettings, list, info] = await Promise.all([
          api.getSettings(),
          api.listChats(),
          api.getAgentInfo()
        ])
        if (!alive) return
        setSettings(nextSettings)
        settingsRef.current = nextSettings
        setChats(list)
        setAgentInfo(info)
        if (nextSettings.firstRun) setSettingsOpen(true)
        if (list.length > 0) {
          const chat = await api.getChat(list[0].id)
          if (alive && chat) {
            setActiveChat(chat)
            activeChatIdRef.current = chat.id
          }
        }
      } catch (error) {
        if (alive) showToast('error', error instanceof Error ? error.message : String(error))
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [showToast])

  useEffect(() => {
    const off = api.onChatEvent((event: ChatEvent) => {
      if (event.type === 'title') {
        setChats((prev) =>
          prev.map((chat) => (chat.id === event.chatId ? { ...chat, title: event.title } : chat))
        )
        setActiveChat((prev) =>
          prev && prev.id === event.chatId ? { ...prev, title: event.title } : prev
        )
        return
      }

      if (event.type === 'done' || event.type === 'error') {
        setRunningChats((prev) => prev.filter((id) => id !== event.chatId))
        if (event.type === 'error') showToast('error', event.error)
      }

      if (activeChatIdRef.current !== event.chatId) {
        if (event.type === 'done' || event.type === 'error') void refreshChats()
        return
      }

      if (event.type === 'chunk') {
        setActiveChat((prev) => {
          if (!prev || prev.id !== event.chatId) return prev
          const messages = prev.messages.slice()
          const index = messages.findIndex((message) => message.id === event.messageId)
          if (index === -1) {
            const last = lastModelRef.current
            messages.push({
              id: event.messageId,
              role: 'assistant',
              content: event.delta,
              createdAt: Date.now(),
              providerId: last.providerId,
              model: last.model,
              toolCalls: []
            })
          } else {
            messages[index] = {
              ...messages[index],
              content: messages[index].content + event.delta
            }
          }
          return { ...prev, messages, updatedAt: Date.now() }
        })
        return
      }

      if (event.type === 'tool' || event.type === 'tool-update') {
        setActiveChat((prev) => {
          if (!prev || prev.id !== event.chatId) return prev
          let found = false
          const messages = prev.messages.map((message) => {
            if (message.id !== event.messageId) return message
            found = true
            const tools = (message.toolCalls ?? []).slice()
            const index = tools.findIndex((tool) => tool.id === event.tool.id)
            if (index === -1) tools.push(event.tool)
            else tools[index] = event.tool
            return { ...message, toolCalls: tools }
          })
          if (!found) {
            const last = lastModelRef.current
            messages.push({
              id: event.messageId,
              role: 'assistant',
              content: '',
              createdAt: Date.now(),
              providerId: last.providerId,
              model: last.model,
              toolCalls: [event.tool]
            })
          }
          return { ...prev, messages, updatedAt: Date.now() }
        })
        return
      }

      void refreshChats()
      void api.getChat(event.chatId).then((chat) => {
        if (chat && activeChatIdRef.current === chat.id) setActiveChat(chat)
      })
    })
    return off
  }, [refreshChats, showToast])

  useEffect(() => {
    activeChatIdRef.current = activeChat?.id ?? null
  }, [activeChat?.id])

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useEffect(() => {
    const el = scrollRef.current
    if (el && stickRef.current) el.scrollTop = el.scrollHeight
  }, [activeChat?.messages])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    }
  }, [])

  const handleScroll = (): void => {
    const el = scrollRef.current
    if (!el) return
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140
  }

  const selectChat = useCallback(
    async (id: string): Promise<void> => {
      try {
        const chat = await api.getChat(id)
        if (!chat) return
        setActiveChat(chat)
        activeChatIdRef.current = chat.id
        stickRef.current = true
      } catch (error) {
        showToast('error', error instanceof Error ? error.message : String(error))
      }
    },
    [showToast]
  )

  const newChat = useCallback(async (): Promise<void> => {
    if (!settingsRef.current) return
    try {
      const current = settingsRef.current
      const chat = await api.createChat({
        providerId: current.activeProvider,
        model: current.activeModel
      })
      setActiveChat(chat)
      activeChatIdRef.current = chat.id
      stickRef.current = true
      await refreshChats()
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : String(error))
    }
  }, [refreshChats, showToast])

  const deleteChat = useCallback(
    async (chatId: string): Promise<void> => {
      try {
        const list = await api.deleteChat(chatId)
        setChats(list)
        setRunningChats((prev) => prev.filter((id) => id !== chatId))
        if (activeChatIdRef.current === chatId) {
          const next = list[0] ? await api.getChat(list[0].id) : null
          setActiveChat(next)
          activeChatIdRef.current = next?.id ?? null
        }
      } catch (error) {
        showToast('error', error instanceof Error ? error.message : String(error))
      }
    },
    [showToast]
  )

  const renameChat = useCallback(
    async (chatId: string, title: string): Promise<void> => {
      try {
        const list = await api.renameChat({ chatId, title })
        setChats(list)
        setActiveChat((prev) =>
          prev && prev.id === chatId
            ? { ...prev, title: title.trim().slice(0, 80) || 'Новый чат' }
            : prev
        )
      } catch (error) {
        showToast('error', error instanceof Error ? error.message : String(error))
      }
    },
    [showToast]
  )

  const changeProvider = useCallback(
    async (providerId: ProviderId): Promise<void> => {
      const current = settingsRef.current
      if (!current) return
      const connection = current.connections[providerId]
      const model = connection?.model || connection?.models[0] || ''
      try {
        const next = await api.saveGeneral({ activeProvider: providerId, activeModel: model })
        setSettings(next)
        settingsRef.current = next
      } catch (error) {
        showToast('error', error instanceof Error ? error.message : String(error))
      }
    },
    [showToast]
  )

  const changeModel = useCallback(
    async (model: string): Promise<void> => {
      try {
        const next = await api.saveGeneral({ activeModel: model })
        setSettings(next)
        settingsRef.current = next
      } catch (error) {
        showToast('error', error instanceof Error ? error.message : String(error))
      }
    },
    [showToast]
  )

  const exportChat = useCallback(async (): Promise<void> => {
    if (!activeChat) return
    try {
      const result = await api.exportChat(activeChat.id)
      if (result.ok) showToast('ok', 'Чат сохранён в Markdown')
    } catch (error) {
      showToast('error', error instanceof Error ? error.message : String(error))
    }
  }, [activeChat, showToast])

  const send = useCallback(
    async (raw: string): Promise<boolean> => {
      const text = raw.trim()
      const current = settingsRef.current
      if (!text || !current || sendLockRef.current) return false

      const providerId = current.activeProvider
      const connection = current.connections[providerId]
      const model = current.activeModel || connection?.model || ''
      const meta = PROVIDER_MAP[providerId]

      if (!model) {
        showToast('error', 'Выбери модель в настройках.')
        setSettingsOpen(true)
        return false
      }
      if (meta.keyRequired && !connection?.hasKey) {
        showToast('error', `Добавь API-ключ для ${meta.name}.`)
        setSettingsOpen(true)
        return false
      }

      sendLockRef.current = true
      try {
        let chatId: string
        const existing = activeChat
        if (existing) {
          chatId = existing.id
        } else {
          const created = await api.createChat({ providerId, model })
          chatId = created.id
          activeChatIdRef.current = chatId
          setActiveChat(created)
        }

        lastModelRef.current = { providerId, model }
        const tempId = uid('local')
        const optimistic: ChatMessage = {
          id: tempId,
          role: 'user',
          content: text,
          createdAt: Date.now()
        }
        setActiveChat((prev) => {
          if (!prev || prev.id !== chatId) return prev
          return {
            ...prev,
            messages: [...prev.messages, optimistic],
            updatedAt: Date.now()
          }
        })
        setRunningChats((prev) => (prev.includes(chatId) ? prev : [...prev, chatId]))
        stickRef.current = true

        const result = await api.sendChat({ chatId, text, providerId, model, agentMode })
        if (!result.ok) {
          setRunningChats((prev) => prev.filter((id) => id !== chatId))
          setActiveChat((prev) =>
            prev ? { ...prev, messages: prev.messages.filter((message) => message.id !== tempId) } : prev
          )
          showToast('error', result.error ?? 'Не удалось отправить сообщение.')
          return false
        }
        void refreshChats()
        return true
      } catch (error) {
        showToast('error', error instanceof Error ? error.message : String(error))
        return false
      } finally {
        sendLockRef.current = false
      }
    },
    [activeChat, agentMode, refreshChats, showToast]
  )

  const stop = useCallback((): void => {
    if (!activeChat) return
    void api.stopChat(activeChat.id)
  }, [activeChat])

  const toggleAgent = useCallback((): void => {
    setAgentMode((value) => {
      const next = !value
      localStorage.setItem('fbc.agent-mode', next ? 'on' : 'off')
      return next
    })
  }, [])

  const closeSettings = useCallback((): void => {
    setSettingsOpen(false)
    if (settingsRef.current?.firstRun) {
      void api
        .saveGeneral({ firstRun: false })
        .then((next) => {
          setSettings(next)
          settingsRef.current = next
        })
        .catch(() => undefined)
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!event.ctrlKey) return
      if (event.key.toLowerCase() === 'n') {
        event.preventDefault()
        void newChat()
      } else if (event.key === ',') {
        event.preventDefault()
        setSettingsOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [newChat])

  if (loading || !settings) {
    return (
      <div className="splash">
        <div className="splash-glow" />
        <img className="splash-mascot" src={mascot} alt="" />
        <div className="splash-name">FemboyCode</div>
        <div className="splash-dots">
          <span />
          <span />
          <span />
        </div>
      </div>
    )
  }

  const providerId = settings.activeProvider
  const providerMeta = PROVIDER_MAP[providerId]
  const connection = settings.connections[providerId]
  const models = connection?.models ?? []
  const isRunning = Boolean(activeChat && runningChats.includes(activeChat.id))
  const visibleMessages = activeChat ? activeChat.messages.filter((message) => !message.hidden) : []

  return (
    <div className="app">
      <Sidebar
        chats={chats}
        activeId={activeChat?.id ?? null}
        agentInfo={agentInfo}
        version={settings.version}
        isMock={!window.femboy}
        open={sidebarOpen}
        onSelect={(id) => void selectChat(id)}
        onNew={() => void newChat()}
        onDelete={(id) => void deleteChat(id)}
        onRename={(id, title) => void renameChat(id, title)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="main">
        <header className="topbar">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSidebarOpen((value) => !value)}
            title={sidebarOpen ? 'Скрыть панель' : 'Показать панель'}
          >
            <PanelLeft size={17} />
          </button>
          <div className="topbar-title">
            <div className="topbar-name">{activeChat?.title ?? 'FemboyCode'}</div>
            <div className="topbar-sub">
              {activeChat
                ? `${visibleMessages.length} сообщений${isRunning ? ' · агент работает' : ''}`
                : 'розовый ИИ-агент с доступом к ПК'}
            </div>
          </div>
          <div className="topbar-spacer" />
          {agentInfo && (
            <span
              className={`status-chip ${agentInfo.isAdmin ? 'ok' : 'warn'}`}
              title={agentInfo.isAdmin ? 'Приложение запущено с правами администратора' : 'Приложение запущено без прав администратора'}
            >
              {agentInfo.isAdmin ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />}
              {agentInfo.isAdmin ? 'Админ' : 'Без админа'}
            </span>
          )}
          <div className="select-wrap provider-select">
            <select
              value={providerId}
              onChange={(event) => void changeProvider(event.target.value as ProviderId)}
              title="Провайдер"
              aria-label="Провайдер"
            >
              {PROVIDERS.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name}
                  {settings.connections[provider.id].hasKey ? '' : ' · нет ключа'}
                </option>
              ))}
            </select>
            <ChevronDown size={13} />
          </div>
          <div className="select-wrap model-select">
            <select
              value={settings.activeModel}
              onChange={(event) => void changeModel(event.target.value)}
              title="Модель"
              aria-label="Модель"
              disabled={models.length === 0}
            >
              {(!settings.activeModel || !models.includes(settings.activeModel)) && (
                <option value={settings.activeModel}>
                  {settings.activeModel || '— выбери модель —'}
                </option>
              )}
              {models.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <ChevronDown size={13} />
          </div>
          {activeChat && visibleMessages.length > 0 && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => void exportChat()}
              title="Экспорт в Markdown"
            >
              <Download size={16} />
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSettingsOpen(true)}
            title="Настройки (Ctrl+,)"
          >
            <Settings size={16} />
          </button>
          <button
            type="button"
            className="icon-btn accent"
            onClick={() => void newChat()}
            title="Новый чат (Ctrl+N)"
          >
            <Plus size={17} />
          </button>
        </header>

        {activeChat ? (
          <section className="chat" ref={scrollRef} onScroll={handleScroll}>
            <div className="chat-inner">
              {visibleMessages.length === 0 ? (
                <div className="chat-empty">
                  <img src={mascot} alt="" />
                  <h2>Новый чат</h2>
                  <p>
                    Напиши первое сообщение —{' '}
                    {agentMode
                      ? 'агент сам посмотрит файлы и сделает работу.'
                      : 'я отвечу без доступа к ПК.'}
                  </p>
                </div>
              ) : (
                visibleMessages.map((message) => <MessageBubble key={message.id} message={message} />)
              )}
            </div>
          </section>
        ) : (
          <Welcome
            settings={settings}
            agentInfo={agentInfo}
            onQuickPrompt={(text) => void send(text)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        <Composer
          chatId={activeChat?.id ?? null}
          onSend={send}
          onStop={stop}
          busy={isRunning}
          agentMode={agentMode}
          onToggleAgent={toggleAgent}
          providerName={providerMeta.name}
          modelName={settings.activeModel}
        />
      </main>

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          agentInfo={agentInfo}
          onClose={closeSettings}
          onSettings={(next) => {
            setSettings(next)
            settingsRef.current = next
          }}
          onAgentInfo={setAgentInfo}
          onToast={showToast}
        />
      )}

      {toast && (
        <div className={`toast ${toast.kind}`} role="status">
          {toast.kind === 'ok' ? <Check size={14} /> : <AlertTriangle size={14} />}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  )
}
