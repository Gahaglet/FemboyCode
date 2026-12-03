import { app, safeStorage } from 'electron'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { PROVIDERS, PROVIDER_MAP, isProviderId } from '../shared/providers'
import type {
  AgentSaveInput,
  AgentSettings,
  AppSettingsFile,
  GeneralSaveInput,
  ProviderConnection,
  ProviderId,
  ProviderSaveInput,
  PublicSettings,
  StoredConnection
} from '../shared/types'

function defaultConnections(): Record<ProviderId, StoredConnection> {
  const result = {} as Record<ProviderId, StoredConnection>
  for (const provider of PROVIDERS) {
    result[provider.id] = {
      baseUrl: provider.defaultBaseUrl,
      model: provider.presetModels[0] ?? '',
      models: [...provider.presetModels]
    }
  }
  return result
}

function defaultSettings(): AppSettingsFile {
  return {
    version: 1,
    activeProvider: 'smartapi',
    activeModel: '',
    connections: defaultConnections(),
    agent: {
      autoRun: true,
      cwd: os.homedir(),
      maxSteps: 12
    },
    theme: 'dark',
    firstRun: true
  }
}

function normalizeBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/, '')
}

export class SettingsStore {
  private readonly filePath: string
  private data: AppSettingsFile

  constructor(filePath: string) {
    this.filePath = filePath
    this.data = this.load()
  }

  private load(): AppSettingsFile {
    const base = defaultSettings()
    try {
      if (!fs.existsSync(this.filePath)) {
        this.write(base)
        return base
      }
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<AppSettingsFile>
      const merged: AppSettingsFile = {
        ...base,
        ...parsed,
        version: 1,
        connections: { ...base.connections },
        agent: { ...base.agent, ...(parsed.agent ?? {}) },
        theme: parsed.theme === 'light' ? 'light' : 'dark',
        firstRun: parsed.firstRun !== false
      }
      for (const provider of PROVIDERS) {
        const stored = parsed.connections?.[provider.id]
        if (stored) {
          merged.connections[provider.id] = {
            baseUrl: stored.baseUrl || provider.defaultBaseUrl,
            model: stored.model || provider.presetModels[0] || '',
            models: Array.isArray(stored.models) && stored.models.length > 0
              ? Array.from(new Set(stored.models.filter((m) => typeof m === 'string' && m.trim())))
              : [...provider.presetModels],
            apiKeyEnc: typeof stored.apiKeyEnc === 'string' ? stored.apiKeyEnc : undefined
          }
        }
      }
      if (!isProviderId(merged.activeProvider)) merged.activeProvider = 'smartapi'
      if (!merged.activeModel) {
        merged.activeModel = merged.connections[merged.activeProvider]?.model ?? ''
      }
      if (!fs.existsSync(merged.agent.cwd)) merged.agent.cwd = os.homedir()
      return merged
    } catch {
      return base
    }
  }

  private write(data: AppSettingsFile): void {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true })
      const tmp = `${this.filePath}.tmp`
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8')
      fs.renameSync(tmp, this.filePath)
    } catch (error) {
      console.error('Failed to save settings:', error)
    }
  }

  save(): void {
    this.write(this.data)
  }

  private encryptKey(key: string): string {
    if (safeStorage.isEncryptionAvailable()) {
      return `enc:${safeStorage.encryptString(key).toString('base64')}`
    }
    return `b64:${Buffer.from(key, 'utf8').toString('base64')}`
  }

  private decryptKey(value?: string): string {
    if (!value) return ''
    try {
      if (value.startsWith('enc:')) {
        return safeStorage.decryptString(Buffer.from(value.slice(4), 'base64'))
      }
      if (value.startsWith('b64:')) {
        return Buffer.from(value.slice(4), 'base64').toString('utf8')
      }
      return value
    } catch {
      return ''
    }
  }

  getKey(providerId: ProviderId): string {
    return this.decryptKey(this.data.connections[providerId]?.apiKeyEnc)
  }

  getConnection(providerId: ProviderId): { baseUrl: string; model: string; models: string[]; key: string } {
    const stored = this.data.connections[providerId]
    const meta = PROVIDER_MAP[providerId]
    return {
      baseUrl: normalizeBaseUrl(stored?.baseUrl || meta.defaultBaseUrl),
      model: stored?.model || '',
      models: stored?.models ?? [],
      key: this.getKey(providerId)
    }
  }

  getAgent(): AgentSettings {
    return { ...this.data.agent }
  }

  private maskKey(key: string): string {
    if (!key) return ''
    if (key.length <= 10) return '••••••'
    return `${key.slice(0, 3)}…${key.slice(-4)}`
  }

  publicSettings(): PublicSettings {
    const connections = {} as Record<ProviderId, ProviderConnection>
    for (const provider of PROVIDERS) {
      const conn = this.getConnection(provider.id)
      connections[provider.id] = {
        providerId: provider.id,
        baseUrl: conn.baseUrl,
        model: conn.model,
        models: conn.models,
        hasKey: Boolean(conn.key),
        maskedKey: this.maskKey(conn.key)
      }
    }
    return {
      activeProvider: this.data.activeProvider,
      activeModel: this.data.activeModel,
      connections,
      agent: this.getAgent(),
      theme: this.data.theme,
      firstRun: this.data.firstRun,
      version: app.getVersion()
    }
  }

  saveProvider(input: ProviderSaveInput): PublicSettings {
    if (!isProviderId(input.providerId)) throw new Error('Неизвестный провайдер')
    const provider = PROVIDER_MAP[input.providerId]
    const current = this.data.connections[input.providerId] ?? {
      baseUrl: provider.defaultBaseUrl,
      model: provider.presetModels[0] ?? '',
      models: [...provider.presetModels]
    }

    if (input.clearKey) delete current.apiKeyEnc
    if (typeof input.apiKey === 'string' && input.apiKey.trim()) {
      current.apiKeyEnc = this.encryptKey(input.apiKey.trim())
    }
    if (typeof input.baseUrl === 'string') {
      current.baseUrl = normalizeBaseUrl(input.baseUrl) || provider.defaultBaseUrl
    }
    if (typeof input.model === 'string') current.model = input.model.trim()
    if (Array.isArray(input.models)) {
      current.models = Array.from(new Set(input.models.filter((m) => typeof m === 'string' && m.trim())))
    }

    this.data.connections[input.providerId] = current
    if (this.data.activeProvider === input.providerId && current.model) {
      this.data.activeModel = current.model
    }
    this.save()
    return this.publicSettings()
  }

  setModels(providerId: ProviderId, models: string[]): void {
    const provider = PROVIDER_MAP[providerId]
    const current = this.data.connections[providerId] ?? {
      baseUrl: provider.defaultBaseUrl,
      model: '',
      models: []
    }
    current.models = Array.from(new Set(models.filter((m) => typeof m === 'string' && m.trim())))
    if (!current.model && current.models.length > 0) current.model = current.models[0]
    this.data.connections[providerId] = current
    if (this.data.activeProvider === providerId && !this.data.activeModel && current.model) {
      this.data.activeModel = current.model
    }
    this.save()
  }

  saveAgent(input: AgentSaveInput): PublicSettings {
    if (typeof input.autoRun === 'boolean') this.data.agent.autoRun = input.autoRun
    if (typeof input.cwd === 'string' && input.cwd.trim()) {
      const resolved = path.resolve(input.cwd.trim())
      if (fs.existsSync(resolved) && fs.statSync(resolved).isDirectory()) {
        this.data.agent.cwd = resolved
      }
    }
    if (typeof input.maxSteps === 'number' && Number.isFinite(input.maxSteps)) {
      this.data.agent.maxSteps = Math.max(1, Math.min(30, Math.round(input.maxSteps)))
    }
    this.save()
    return this.publicSettings()
  }

  saveGeneral(input: GeneralSaveInput): PublicSettings {
    if (isProviderId(input.activeProvider)) this.data.activeProvider = input.activeProvider
    if (typeof input.activeModel === 'string') this.data.activeModel = input.activeModel.trim()
    if (input.theme === 'dark' || input.theme === 'light') this.data.theme = input.theme
    if (typeof input.firstRun === 'boolean') this.data.firstRun = input.firstRun
    this.save()
    return this.publicSettings()
  }
}
