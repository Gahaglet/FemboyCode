import type { ReactElement } from 'react'
import {
  AlertTriangle,
  Bot,
  Cpu,
  KeyRound,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench
} from 'lucide-react'
import { PROVIDER_MAP } from '@shared/providers'
import type { AgentInfo, PublicSettings } from '@shared/types'
import mascot from '../assets/mascot.png'

interface WelcomeProps {
  settings: PublicSettings
  agentInfo: AgentInfo | null
  onQuickPrompt: (text: string) => void
  onOpenSettings: () => void
}

const QUICK_PROMPTS = [
  {
    icon: Cpu,
    title: 'Проверь мой ПК',
    text: 'Посмотри мою систему: Windows, процессор, память, диски и права администратора. Расскажи кратко и по делу.',
    accent: '#79c0ff'
  },
  {
    icon: Wrench,
    title: 'Что в рабочей папке?',
    text: 'Посмотри, что находится в рабочей папке агента. Найди проекты, покажи структуру и предложи, чем можно заняться.',
    accent: '#a6e3a1'
  },
  {
    icon: Rocket,
    title: 'Собери проект',
    text: 'Найди в рабочей папке проект с package.json, установи зависимости и попробуй собрать его. Если упадёт — почини.',
    accent: '#ffcf70'
  },
  {
    icon: Sparkles,
    title: 'Напиши приложение',
    text: 'Создай в рабочей папке новый проект на React + Vite: красивую стартовую страницу в розовых тонах. Всё сделай сам и покажи результат.',
    accent: '#ff9ad0'
  }
]

export function Welcome({ settings, agentInfo, onQuickPrompt, onOpenSettings }: WelcomeProps): ReactElement {
  const provider = PROVIDER_MAP[settings.activeProvider]
  const connection = settings.connections[settings.activeProvider]
  const model = settings.activeModel || connection?.model || ''
  const needsKey = Boolean(provider.keyRequired && connection && !connection.hasKey)
  const needsModel = !model
  const admin = Boolean(agentInfo?.isAdmin)

  return (
    <section className="welcome">
      <div className="welcome-inner">
        <div className="welcome-hero">
          <div className="welcome-glow" />
          <img className="welcome-mascot" src={mascot} alt="FemboyCode mascot" />
          <h1 className="welcome-name">FemboyCode</h1>
          <p className="welcome-tagline">
            Розовый ИИ-агент, который живёт на твоём ПК. Читает файлы, запускает команды
            и вайбкодит вместе с тобой.
          </p>
          <div className="welcome-chips">
            <span className="chip">
              <Sparkles size={12} />
              {provider.name}
            </span>
            <span className={`chip ${needsModel ? 'chip-warn' : ''}`}>
              <Bot size={12} />
              {model || 'модель не выбрана'}
            </span>
            <span className={`chip ${admin ? 'chip-ok' : 'chip-warn'}`}>
              {admin ? <ShieldCheck size={12} /> : <ShieldAlert size={12} />}
              {admin ? 'права админа' : 'без прав админа'}
            </span>
          </div>
        </div>

        {(needsKey || needsModel) && (
          <div className="setup-banner">
            <AlertTriangle size={17} />
            <div className="setup-banner-text">
              <strong>{needsKey ? `Подключи ${provider.name}` : 'Выбери модель'}</strong>
              <span>
                {needsKey
                  ? 'Вставь API-ключ и загрузи список моделей — и можно вайбкодить.'
                  : 'В настройках провайдера выбери модель, на которой будем работать.'}
              </span>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenSettings}>
              <KeyRound size={13} />
              Настроить
            </button>
          </div>
        )}

        <div className="quick-grid">
          {QUICK_PROMPTS.map((prompt) => {
            const Icon = prompt.icon
            return (
              <button
                key={prompt.title}
                type="button"
                className="quick-card"
                onClick={() => onQuickPrompt(prompt.text)}
              >
                <span className="quick-icon" style={{ color: prompt.accent, background: `${prompt.accent}18` }}>
                  <Icon size={16} />
                </span>
                <span className="quick-text">
                  <strong>{prompt.title}</strong>
                  <small>{prompt.text}</small>
                </span>
              </button>
            )
          })}
        </div>

        <div className="welcome-foot">
          <span>
            {agentInfo?.cwd ? (
              <>
                Рабочая папка: <code>{agentInfo.cwd}</code>
              </>
            ) : (
              'Агент работает на твоём ПК'
            )}
          </span>
          <span>На iOS — только чат, без доступа к компьютеру.</span>
        </div>
      </div>
    </section>
  )
}
