import { useEffect, useState, type ReactElement } from 'react'
import {
  AlertTriangle,
  Bot,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  GitBranch,
  Heart,
  Info,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  Zap
} from 'lucide-react'
import { PROVIDERS, PROVIDER_MAP } from '@shared/providers'
import type { AgentInfo, AgentSettings, ProviderId, PublicSettings } from '@shared/types'
import { api } from '../lib/api'
import mascot from '../assets/mascot.png'

type Tab = 'providers' | 'agent' | 'about'

interface SettingsModalProps {
  settings: PublicSettings
  agentInfo: AgentInfo | null
  onClose: () => void
  onSettings: (next: PublicSettings) => void
  onAgentInfo: (info: AgentInfo) => void
  onToast: (kind: 'ok' | 'error', text: string) => void
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function SettingsModal({
  settings,
  agentInfo,
  onClose,
  onSettings,
  onAgentInfo,
  onToast
}: SettingsModalProps): ReactElement {
  const [tab, setTab] = useState<Tab>('providers')
  const [providerId, setProviderId] = useState<ProviderId>(settings.activeProvider)
  const [apiKey, setApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [saving, setSaving] = useState(false)
  const [loadingModels, setLoadingModels] = useState(false)
  const [warning, setWarning] = useState('')
  const [agentForm, setAgentForm] = useState<AgentSettings>({ ...settings.agent })
  const [agentSaving, setAgentSaving] = useState(false)

  const meta = PROVIDER_MAP[providerId]
  const connection = settings.connections[providerId]

  useEffect(() => {
    const current = settings.connections[providerId]
    if (!current) return
    setApiKey('')
    setShowKey(false)
    setBaseUrl(current.baseUrl)
    setModel(current.model)
    setWarning('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providerId])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const saveProvider = async (activate: boolean): Promise<void> => {
    if (activate && !model.trim()) {
      onToast('error', 'Сначала выбери модель.')
      return
    }
    setSaving(true)
    try {
      let next = await api.saveProvider({
        providerId,
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
        baseUrl: baseUrl.trim(),
        model: model.trim()
      })
      if (activate) {
        next = await api.saveGeneral({ activeProvider: providerId, activeModel: model.trim() })
      }
      onSettings(next)
      setApiKey('')
      onToast('ok', activate ? `Активен провайдер ${meta.name}` : 'Настройки провайдера сохранены')
    } catch (error) {
      onToast('error', errorText(error))
    } finally {
      setSaving(false)
    }
  }

  const loadModels = async (): Promise<void> => {
    setLoadingModels(true)
    setWarning('')
    try {
      await api.saveProvider({
        providerId,
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
        baseUrl: baseUrl.trim(),
        model: model.trim()
      })
      const result = await api.listModels(providerId)
      onSettings(result.settings)
      const nextConnection = result.settings.connections[providerId]
      setModel(nextConnection.model || result.models[0] || '')
      setWarning(result.warning ?? '')
      if (result.warning) {
        onToast('error', result.warning)
      } else {
        onToast('ok', `Загружено моделей: ${result.models.length}`)
      }
    } catch (error) {
      onToast('error', errorText(error))
    } finally {
      setLoadingModels(false)
    }
  }

  const clearKey = async (): Promise<void> => {
    setSaving(true)
    try {
      const next = await api.saveProvider({ providerId, clearKey: true })
      onSettings(next)
      setApiKey('')
      onToast('ok', `Ключ ${meta.name} удалён`)
    } catch (error) {
      onToast('error', errorText(error))
    } finally {
      setSaving(false)
    }
  }

  const saveAgent = async (): Promise<void> => {
    setAgentSaving(true)
    try {
      const next = await api.saveAgent({
        autoRun: agentForm.autoRun,
        cwd: agentForm.cwd.trim(),
        maxSteps: agentForm.maxSteps
      })
      onSettings(next)
      const info = await api.getAgentInfo()
      onAgentInfo(info)
      onToast('ok', 'Настройки агента сохранены')
    } catch (error) {
      onToast('error', errorText(error))
    } finally {
      setAgentSaving(false)
    }
  }

  const pickFolder = async (): Promise<void> => {
    const dir = await api.selectDirectory()
    if (dir) setAgentForm((prev) => ({ ...prev, cwd: dir }))
  }

  const relaunch = async (): Promise<void> => {
    const result = await api.relaunchAdmin()
    onToast(result.ok ? 'ok' : 'error', result.message)
  }

  const admin = Boolean(agentInfo?.isAdmin)

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label="Настройки FemboyCode">
        <header className="modal-head">
          <div>
            <h2>Настройки</h2>
            <p>Провайдеры, модели и права агента</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} title="Закрыть">
            <X size={18} />
          </button>
        </header>

        <nav className="modal-tabs">
          <button type="button" className={tab === 'providers' ? 'active' : ''} onClick={() => setTab('providers')}>
            <KeyRound size={14} />
            Провайдеры
          </button>
          <button type="button" className={tab === 'agent' ? 'active' : ''} onClick={() => setTab('agent')}>
            <ShieldCheck size={14} />
            Агент
          </button>
          <button type="button" className={tab === 'about' ? 'active' : ''} onClick={() => setTab('about')}>
            <Info size={14} />
            О приложении
          </button>
        </nav>

        <div className="modal-body">
          {tab === 'providers' && (
            <div className="providers-layout">
              <div className="provider-list">
                {PROVIDERS.map((provider) => {
                  const conn = settings.connections[provider.id]
                  return (
                    <button
                      key={provider.id}
                      type="button"
                      className={`provider-item ${provider.id === providerId ? 'active' : ''}`}
                      onClick={() => setProviderId(provider.id)}
                    >
                      <span className="provider-dot" style={{ background: provider.color }} />
                      <span className="provider-name">{provider.name}</span>
                      {conn.hasKey && <KeyRound size={11} className="provider-key" />}
                      {!provider.keyRequired && <span className="provider-free">free</span>}
                    </button>
                  )
                })}
              </div>

              <div className="provider-form">
                <div className="provider-head">
                  <span
                    className="provider-avatar"
                    style={{
                      color: meta.color,
                      background: `${meta.color}1c`,
                      borderColor: `${meta.color}55`
                    }}
                  >
                    {meta.short.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="provider-head-text">
                    <h3>
                      {meta.name}
                      {settings.activeProvider === providerId && <span className="active-pill">активен</span>}
                    </h3>
                    <p>{meta.description}</p>
                  </div>
                </div>

                <div className="field">
                  <div className="field-label">
                    <span>API-ключ</span>
                    {connection.hasKey ? (
                      <span className="field-badge ok">
                        <Check size={11} /> сохранён · {connection.maskedKey}
                      </span>
                    ) : (
                      <span className="field-badge">не задан</span>
                    )}
                  </div>
                  <div className="input-with-actions">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={apiKey}
                      onChange={(event) => setApiKey(event.target.value)}
                      placeholder={connection.hasKey ? 'Оставь пустым, чтобы не менять' : 'Вставь API-ключ…'}
                      spellCheck={false}
                      autoComplete="off"
                    />
                    <div className="input-actions">
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={() => setShowKey((value) => !value)}
                        title={showKey ? 'Скрыть ключ' : 'Показать ключ'}
                      >
                        {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                  {meta.hint && <div className="field-hint">{meta.hint}</div>}
                </div>

                <div className="field">
                  <label htmlFor="provider-base-url">Base URL</label>
                  <input
                    id="provider-base-url"
                    value={baseUrl}
                    onChange={(event) => setBaseUrl(event.target.value)}
                    placeholder={meta.defaultBaseUrl || 'https://example.com/v1'}
                    spellCheck={false}
                  />
                  <div className="field-hint">
                    OpenAI-совместимый endpoint. Обычно заканчивается на <code>/v1</code>.
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="provider-model">Модель</label>
                  <input
                    id="provider-model"
                    list={`models-${providerId}`}
                    value={model}
                    onChange={(event) => setModel(event.target.value)}
                    placeholder="Например, claude-sonnet-4-5"
                    spellCheck={false}
                  />
                  <datalist id={`models-${providerId}`}>
                    {connection.models.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                  <div className="model-row">
                    <span className="field-hint">Моделей в списке: {connection.models.length}</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => void loadModels()}
                      disabled={loadingModels}
                    >
                      {loadingModels ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />}
                      {loadingModels ? 'Загружаю…' : 'Загрузить модели'}
                    </button>
                  </div>
                </div>

                {warning && (
                  <div className="notice warn">
                    <AlertTriangle size={15} />
                    <span>{warning}</span>
                  </div>
                )}

                <div className="form-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void saveProvider(false)}
                    disabled={saving}
                  >
                    {saving ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
                    Сохранить
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => void saveProvider(true)}
                    disabled={saving}
                  >
                    <Zap size={14} />
                    Сделать активным
                  </button>
                  {connection.hasKey && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => void clearKey()}
                      disabled={saving}
                    >
                      <Trash2 size={14} />
                      Удалить ключ
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'agent' && (
            <div className="settings-pane">
              <div className={`admin-banner ${admin ? 'ok' : 'warn'}`}>
                <span className="admin-icon">
                  {admin ? <ShieldCheck size={22} /> : <ShieldAlert size={22} />}
                </span>
                <div className="admin-text">
                  <strong>
                    {admin
                      ? 'Приложение запущено с правами администратора'
                      : 'Приложение запущено без прав администратора'}
                  </strong>
                  <p>
                    {admin
                      ? 'Агент может устанавливать программы, менять системные настройки и работать с защищёнными папками.'
                      : 'Некоторые команды могут не выполниться. Перезапусти приложение с правами админа.'}
                  </p>
                </div>
                {!admin && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => void relaunch()}>
                    Перезапустить
                  </button>
                )}
              </div>

              <div className="settings-card">
                <div className="card-title">
                  <FolderOpen size={15} />
                  Рабочая папка
                </div>
                <div className="field-row">
                  <input
                    value={agentForm.cwd}
                    onChange={(event) => setAgentForm((prev) => ({ ...prev, cwd: event.target.value }))}
                    spellCheck={false}
                    aria-label="Рабочая папка агента"
                  />
                  <button type="button" className="btn btn-ghost" onClick={() => void pickFolder()}>
                    <FolderOpen size={14} />
                    Выбрать
                  </button>
                </div>
                <div className="field-hint">
                  Относительные пути в инструментах агента считаются от этой папки.
                </div>
              </div>

              <div className="settings-card">
                <div className="card-title">
                  <Bot size={15} />
                  Автономность
                </div>
                <div className="switch-row">
                  <div className="switch-text">
                    <strong>Выполнять инструменты автоматически</strong>
                    <p>Агент сам запускает команды, читает и пишет файлы без подтверждений.</p>
                  </div>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={agentForm.autoRun}
                      onChange={(event) =>
                        setAgentForm((prev) => ({ ...prev, autoRun: event.target.checked }))
                      }
                    />
                    <span className="switch-track">
                      <span className="switch-knob" />
                    </span>
                  </label>
                </div>
                <div className="divider" />
                <div className="switch-row">
                  <div className="switch-text">
                    <strong>Лимит шагов</strong>
                    <p>Сколько раз агент может вызвать инструменты за один запрос.</p>
                  </div>
                  <div className="steps-control">
                    <input
                      type="range"
                      min={1}
                      max={30}
                      value={agentForm.maxSteps}
                      onChange={(event) =>
                        setAgentForm((prev) => ({ ...prev, maxSteps: Number(event.target.value) }))
                      }
                      aria-label="Лимит шагов агента"
                    />
                    <span className="steps-value">{agentForm.maxSteps}</span>
                  </div>
                </div>
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void saveAgent()}
                  disabled={agentSaving}
                >
                  {agentSaving ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
                  Сохранить настройки агента
                </button>
              </div>

              <div className="notice info">
                <Info size={15} />
                <span>
                  На iOS доступен только чат: инструменты ПК работают исключительно в Windows-приложении.
                </span>
              </div>
            </div>
          )}

          {tab === 'about' && (
            <div className="settings-pane about-pane">
              <img className="about-mascot" src={mascot} alt="" />
              <h3 className="about-name">FemboyCode</h3>
              <span className="about-version">v{settings.version}</span>
              <p className="about-text">
                Розовый ИИ-агент для Windows на Electron + React. Читает файлы, запускает PowerShell,
                правит проекты и сохраняет всю историю чатов локально.
              </p>

              <div className="about-links">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => void api.openExternal('https://github.com/Gahaglet/FemboyCode')}
                >
                  <GitBranch size={14} />
                  GitHub
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => void api.openExternal('https://smartapi.pro')}
                >
                  <ExternalLink size={14} />
                  SmartAPI
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => void api.openExternal('https://opencode.ai/auth')}
                >
                  <ExternalLink size={14} />
                  OpenCode Zen
                </button>
              </div>

              <div className="about-grid">
                <div>
                  <span>Ключи API</span>
                  <strong>шифруются Windows DPAPI</strong>
                </div>
                <div>
                  <span>Чаты</span>
                  <strong>%APPDATA%\FemboyCode\chats.json</strong>
                </div>
                <div>
                  <span>Платформа</span>
                  <strong>Windows x64 · Electron</strong>
                </div>
                <div>
                  <span>iOS</span>
                  <strong>только чат, без ПК-агента</strong>
                </div>
              </div>

              <div className="about-foot">
                <Heart size={12} />
                Сделано с любовью и розовым вайбом
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
