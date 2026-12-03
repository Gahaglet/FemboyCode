import { useEffect, useRef, useState, type ReactElement } from 'react'
import { ArrowUp, Shield, ShieldCheck, Square } from 'lucide-react'

interface ComposerProps {
  chatId: string | null
  onSend: (text: string) => Promise<boolean>
  onStop: () => void
  busy: boolean
  agentMode: boolean
  onToggleAgent: () => void
  providerName: string
  modelName: string
}

export function Composer({
  chatId,
  onSend,
  onStop,
  busy,
  agentMode,
  onToggleAgent,
  providerName,
  modelName
}: ComposerProps): ReactElement {
  const [value, setValue] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`
  }, [value])

  useEffect(() => {
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 60)
    return () => window.clearTimeout(timer)
  }, [chatId])

  const submit = async (): Promise<void> => {
    const text = value.trim()
    if (!text || busy || submitting) return
    setSubmitting(true)
    try {
      const accepted = await onSend(text)
      if (accepted) setValue('')
    } finally {
      setSubmitting(false)
      textareaRef.current?.focus()
    }
  }

  return (
    <div className="composer-zone">
      <div className="composer">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              void submit()
            }
          }}
          placeholder={
            agentMode
              ? 'Опиши задачу — агент сам посмотрит файлы и всё сделает…'
              : 'Спроси что-нибудь…'
          }
          rows={1}
          spellCheck={false}
          aria-label="Сообщение"
        />
        <div className="composer-bar">
          <button
            type="button"
            className={`agent-toggle ${agentMode ? 'on' : ''}`}
            onClick={onToggleAgent}
            title={
              agentMode
                ? 'Агент включён: может читать файлы, запускать команды и менять систему'
                : 'Режим чата: без доступа к компьютеру'
            }
          >
            {agentMode ? <ShieldCheck size={14} /> : <Shield size={14} />}
            <span>Агент</span>
            <span className="agent-state">{agentMode ? 'вкл' : 'выкл'}</span>
          </button>
          <span className="composer-hint">Enter — отправить · Shift+Enter — перенос</span>
          <div className="composer-spacer" />
          {busy ? (
            <button type="button" className="send-btn stop" onClick={onStop} title="Остановить генерацию">
              <Square size={15} fill="currentColor" />
            </button>
          ) : (
            <button
              type="button"
              className="send-btn"
              onClick={() => void submit()}
              disabled={!value.trim() || submitting}
              title="Отправить"
            >
              <ArrowUp size={18} />
            </button>
          )}
        </div>
      </div>
      <div className="composer-foot">
        <span>
          {agentMode
            ? 'Агент может читать файлы и запускать команды на этом ПК'
            : 'Режим чата: без доступа к ПК'}
        </span>
        <span className="composer-model">
          {modelName ? `${providerName} · ${modelName}` : 'модель не выбрана'}
        </span>
      </div>
    </div>
  )
}
