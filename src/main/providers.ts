import { PROVIDER_MAP } from '../shared/providers'
import type { ProviderId } from '../shared/types'
import type { SettingsStore } from './settings'

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface ModelsResult {
  models: string[]
  warning?: string
}

export interface StreamOptions {
  providerId: ProviderId
  model: string
  system: string
  messages: ChatTurn[]
  signal?: AbortSignal
  onDelta: (text: string) => void
}

function headersFor(providerId: ProviderId, key: string, hasBody = true): Record<string, string> {
  const headers: Record<string, string> = {}
  if (hasBody) headers['Content-Type'] = 'application/json'
  if (providerId === 'anthropic') {
    headers['x-api-key'] = key
    headers['anthropic-version'] = '2023-06-01'
  } else if (key) {
    headers.Authorization = `Bearer ${key}`
  }
  if (providerId === 'openrouter') {
    headers['HTTP-Referer'] = 'https://github.com/Gahaglet/FemboyCode'
    headers['X-Title'] = 'FemboyCode'
  }
  return headers
}

function errorFromResponse(status: number, body: string): Error {
  let detail = body.trim()
  try {
    const parsed = JSON.parse(body) as Record<string, unknown>
    const error = parsed.error as Record<string, unknown> | string | undefined
    if (typeof error === 'string') detail = error
    else if (error && typeof error === 'object' && typeof error.message === 'string') detail = error.message
    else if (typeof parsed.message === 'string') detail = parsed.message
  } catch {
    // keep raw
  }
  if (detail.length > 600) detail = `${detail.slice(0, 600)}…`
  const prefix =
    status === 401 || status === 403
      ? 'Неверный API-ключ или нет доступа'
      : status === 404
        ? 'Модель или endpoint не найдены'
        : status === 429
          ? 'Лимит запросов исчерпан'
          : status >= 500
            ? 'Ошибка на стороне провайдера'
            : `HTTP ${status}`
  return new Error(`${prefix} (${status}). ${detail}`)
}

function normalizeModels(list: unknown): string[] {
  const result: string[] = []
  const push = (value: unknown): void => {
    if (typeof value === 'string' && value.trim()) result.push(value.trim())
  }
  if (Array.isArray(list)) {
    for (const item of list) {
      if (typeof item === 'string') push(item)
      else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>
        push(obj.id ?? obj.name ?? obj.model)
      }
    }
  } else if (list && typeof list === 'object') {
    for (const value of Object.values(list as Record<string, unknown>)) {
      if (typeof value === 'string') push(value)
    }
  }
  return result
}

function isChatModel(id: string): boolean {
  return !/embed|whisper|tts|dall-e|moderation|rerank|transcribe|speech|image|audio/i.test(id)
}

function sortModels(models: string[]): string[] {
  return Array.from(new Set(models)).sort((a, b) => {
    const af = /free|gratis|:free/i.test(a) ? 0 : 1
    const bf = /free|gratis|:free/i.test(b) ? 0 : 1
    if (af !== bf) return af - bf
    return a.localeCompare(b)
  })
}

export async function listModels(settings: SettingsStore, providerId: ProviderId): Promise<ModelsResult> {
  const meta = PROVIDER_MAP[providerId]
  const conn = settings.getConnection(providerId)
  const presets = meta.presetModels
  if (meta.keyRequired && !conn.key) {
    return { models: presets, warning: 'Сначала введи API-ключ.' }
  }
  if (!conn.baseUrl) {
    return { models: presets, warning: 'Укажи Base URL провайдера.' }
  }

  try {
    if (providerId === 'anthropic') {
      const response = await fetch(`${conn.baseUrl}/models?limit=1000`, {
        headers: headersFor(providerId, conn.key, false),
        signal: AbortSignal.timeout(20_000)
      })
      if (!response.ok) throw errorFromResponse(response.status, await response.text())
      const json = (await response.json()) as Record<string, unknown>
      const models = normalizeModels(json.data).filter(isChatModel)
      return { models: sortModels(models.length ? models : presets) }
    }

    if (providerId === 'gemini') {
      const response = await fetch(
        `${conn.baseUrl}/models?key=${encodeURIComponent(conn.key)}&pageSize=1000`,
        { signal: AbortSignal.timeout(20_000) }
      )
      if (!response.ok) throw errorFromResponse(response.status, await response.text())
      const json = (await response.json()) as { models?: Array<Record<string, unknown>> }
      const models = (json.models ?? [])
        .filter((model) => {
          const methods = model.supportedGenerationMethods
          return !Array.isArray(methods) || methods.includes('generateContent')
        })
        .map((model) => String(model.name ?? '').replace(/^models\//, ''))
        .filter((id) => id && isChatModel(id))
      return { models: sortModels(models.length ? models : presets) }
    }

    const response = await fetch(`${conn.baseUrl}/models`, {
      headers: headersFor(providerId, conn.key, false),
      signal: AbortSignal.timeout(20_000)
    })
    if (!response.ok) throw errorFromResponse(response.status, await response.text())
    const json = (await response.json()) as unknown
    const raw = Array.isArray(json) ? json : (json as Record<string, unknown>).data ?? (json as Record<string, unknown>).models ?? json
    const models = normalizeModels(raw).filter(isChatModel)
    return { models: sortModels(models.length ? models : presets) }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return {
      models: presets,
      warning: `Не удалось загрузить список моделей: ${message}`
    }
  }
}

function mergeTurns(messages: ChatTurn[]): ChatTurn[] {
  const merged: ChatTurn[] = []
  for (const message of messages) {
    if (!message.content.trim()) continue
    const last = merged[merged.length - 1]
    if (last && last.role === message.role) {
      last.content += `\n\n${message.content}`
    } else {
      merged.push({ ...message })
    }
  }
  if (merged[0]?.role === 'assistant') {
    merged.unshift({ role: 'user', content: 'Продолжай.' })
  }
  return merged
}

async function consumeSSE(
  response: Response,
  onData: (data: string) => void
): Promise<void> {
  if (!response.body) throw new Error('Провайдер вернул пустой ответ.')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let index = buffer.indexOf('\n')
    while (index !== -1) {
      const line = buffer.slice(0, index).replace(/\r$/, '')
      buffer = buffer.slice(index + 1)
      if (line.startsWith('data:')) onData(line.slice(5).trim())
      index = buffer.indexOf('\n')
    }
  }
  buffer += decoder.decode()
  const tail = buffer.trim()
  if (tail.startsWith('data:')) onData(tail.slice(5).trim())
}

async function streamOpenAI(options: StreamOptions, key: string, baseUrl: string): Promise<void> {
  const body = {
    model: options.model,
    stream: true,
    messages: [
      ...(options.system.trim() ? [{ role: 'system', content: options.system }] : []),
      ...options.messages
    ]
  }
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: headersFor(options.providerId, key),
    body: JSON.stringify(body),
    signal: options.signal
  })
  if (!response.ok) throw errorFromResponse(response.status, await response.text())

  await consumeSSE(response, (data) => {
    if (!data || data === '[DONE]') return
    let json: Record<string, unknown>
    try {
      json = JSON.parse(data) as Record<string, unknown>
    } catch {
      return
    }
    if (json.error) {
      const error = json.error as Record<string, unknown> | string
      const message = typeof error === 'string' ? error : String(error.message ?? JSON.stringify(error))
      throw new Error(message)
    }
    const choices = json.choices as Array<Record<string, unknown>> | undefined
    const choice = choices?.[0]
    if (!choice) return
    const delta = choice.delta as Record<string, unknown> | undefined
    const content = delta?.content ?? choice.text ?? (choice.message as Record<string, unknown> | undefined)?.content
    if (typeof content === 'string' && content) options.onDelta(content)
  })
}

async function streamAnthropic(options: StreamOptions, key: string, baseUrl: string): Promise<void> {
  const body = {
    model: options.model,
    max_tokens: 8192,
    system: options.system || undefined,
    messages: mergeTurns(options.messages),
    stream: true
  }
  const response = await fetch(`${baseUrl}/messages`, {
    method: 'POST',
    headers: headersFor(options.providerId, key),
    body: JSON.stringify(body),
    signal: options.signal
  })
  if (!response.ok) throw errorFromResponse(response.status, await response.text())

  await consumeSSE(response, (data) => {
    if (!data) return
    let json: Record<string, unknown>
    try {
      json = JSON.parse(data) as Record<string, unknown>
    } catch {
      return
    }
    const type = json.type
    if (type === 'error') {
      const error = json.error as Record<string, unknown> | undefined
      throw new Error(String(error?.message ?? 'Ошибка Anthropic'))
    }
    if (type === 'content_block_delta') {
      const delta = json.delta as Record<string, unknown> | undefined
      const text = delta?.text
      if (typeof text === 'string' && text) options.onDelta(text)
    }
  })
}

async function streamGemini(options: StreamOptions, key: string, baseUrl: string): Promise<void> {
  const contents = mergeTurns(options.messages).map((message) => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }]
  }))
  const body = {
    ...(options.system.trim() ? { systemInstruction: { parts: [{ text: options.system }] } } : {}),
    contents,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 8192
    }
  }
  const url = `${baseUrl}/models/${encodeURIComponent(options.model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: options.signal
  })
  if (!response.ok) throw errorFromResponse(response.status, await response.text())

  await consumeSSE(response, (data) => {
    if (!data) return
    let json: Record<string, unknown>
    try {
      json = JSON.parse(data) as Record<string, unknown>
    } catch {
      return
    }
    const feedback = json.promptFeedback as Record<string, unknown> | undefined
    if (feedback?.blockReason) {
      throw new Error(`Gemini заблокировал запрос: ${String(feedback.blockReason)}`)
    }
    const candidates = json.candidates as Array<Record<string, unknown>> | undefined
    const parts = (candidates?.[0]?.content as Record<string, unknown> | undefined)?.parts as
      | Array<Record<string, unknown>>
      | undefined
    if (!parts) return
    for (const part of parts) {
      if (typeof part.text === 'string' && part.text) options.onDelta(part.text)
    }
  })
}

export async function streamChat(settings: SettingsStore, options: StreamOptions): Promise<void> {
  const meta = PROVIDER_MAP[options.providerId]
  const conn = settings.getConnection(options.providerId)
  if (!conn.baseUrl) throw new Error('Не задан Base URL провайдера.')
  if (!options.model) throw new Error('Не выбрана модель.')
  if (meta.keyRequired && !conn.key) throw new Error(`Не задан API-ключ для ${meta.name}.`)

  if (meta.kind === 'anthropic') {
    await streamAnthropic(options, conn.key, conn.baseUrl)
  } else if (meta.kind === 'gemini') {
    await streamGemini(options, conn.key, conn.baseUrl)
  } else {
    await streamOpenAI(options, conn.key, conn.baseUrl)
  }
}
