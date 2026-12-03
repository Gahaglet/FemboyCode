import type { ReactElement } from 'react'
import { AlertTriangle, Bot } from 'lucide-react'
import { PROVIDER_MAP } from '@shared/providers'
import type { ChatMessage } from '@shared/types'
import { formatTime, stripToolBlocks } from '../lib/format'
import { Markdown } from './Markdown'
import { ToolCard } from './ToolCard'
import mascot from '../assets/mascot.png'

export function MessageBubble({ message }: { message: ChatMessage }): ReactElement | null {
  if (message.hidden) return null

  if (message.role === 'user') {
    return (
      <div className="message message-user">
        <div className="user-bubble">{message.content}</div>
        <div className="message-time">{formatTime(message.createdAt)}</div>
      </div>
    )
  }

  const display = stripToolBlocks(message.content)
  const tools = message.toolCalls ?? []
  const provider = message.providerId ? PROVIDER_MAP[message.providerId] : undefined

  return (
    <div className="message message-assistant">
      <div className="avatar">
        <img src={mascot} alt="" />
      </div>
      <div className="message-body">
        <div className="message-head">
          <span className="message-author">FemboyCode</span>
          {provider && (
            <span className="message-model">
              {provider.short}
              {message.model ? ` · ${message.model}` : ''}
            </span>
          )}
          <span className="message-time">{formatTime(message.createdAt)}</span>
        </div>
        {display && <Markdown content={display} />}
        {tools.length > 0 && (
          <div className="tool-list">
            {tools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        )}
        {message.error && (
          <div className="error-box">
            <AlertTriangle size={15} />
            <span>{message.error}</span>
          </div>
        )}
        {!display && tools.length === 0 && !message.error && (
          <div className="typing">
            <Bot size={15} />
            <span />
            <span />
            <span />
          </div>
        )}
      </div>
    </div>
  )
}
