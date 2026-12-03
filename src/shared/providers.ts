import type { ProviderId, ProviderMeta } from './types'

export const PROVIDERS: ProviderMeta[] = [
  {
    id: 'smartapi',
    name: 'SmartAPI',
    short: 'SmartAPI',
    kind: 'openai',
    defaultBaseUrl: 'https://api.smartapi.pro/v1',
    keyRequired: true,
    description: 'Единый API: Claude, GPT, Gemini, DeepSeek, MiniMax и другие модели.',
    presetModels: [],
    color: '#ff7ab8',
    hint: 'Ключ начинается с sk-. После вставки нажми «Загрузить модели».'
  },
  {
    id: 'openai',
    name: 'OpenAI',
    short: 'OpenAI',
    kind: 'openai',
    defaultBaseUrl: 'https://api.openai.com/v1',
    keyRequired: true,
    description: 'Прямой доступ к GPT-моделям OpenAI.',
    presetModels: ['gpt-5.1', 'gpt-5-mini', 'gpt-4.1'],
    color: '#7ee787'
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    short: 'Claude',
    kind: 'anthropic',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    keyRequired: true,
    description: 'Claude Sonnet, Opus и Haiku напрямую через Anthropic API.',
    presetModels: ['claude-sonnet-4-5-20250929', 'claude-opus-4-1-20250805', 'claude-haiku-4-5-20251001'],
    color: '#e8a87c'
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    short: 'Gemini',
    kind: 'gemini',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    keyRequired: true,
    description: 'Gemini через Google AI Studio. У бесплатного тарифа есть лимиты.',
    presetModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    color: '#8ab4f8',
    hint: 'Ключ можно создать бесплатно в Google AI Studio.'
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    short: 'OpenRouter',
    kind: 'openai',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    keyRequired: true,
    description: 'Сотни моделей через один ключ, включая бесплатные.',
    presetModels: ['anthropic/claude-sonnet-4.5', 'openai/gpt-5.1', 'google/gemini-3-pro-preview'],
    color: '#b392f0'
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    short: 'DeepSeek',
    kind: 'openai',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    keyRequired: true,
    description: 'DeepSeek Chat и Reasoner — дешёвые и мощные модели.',
    presetModels: ['deepseek-chat', 'deepseek-reasoner'],
    color: '#79c0ff'
  },
  {
    id: 'opencode',
    name: 'OpenCode Zen',
    short: 'OpenCode',
    kind: 'openai',
    defaultBaseUrl: 'https://opencode.ai/zen/v1',
    keyRequired: true,
    description: 'Модели OpenCode Zen. У сервиса бывают бесплатные модели для кодинга.',
    presetModels: ['grok-code', 'code-supernova', 'big-pickle'],
    color: '#f0b072',
    hint: 'Ключ OpenCode Zen: opencode.ai/auth. Бесплатные модели видны в списке /models.'
  },
  {
    id: 'pollinations',
    name: 'Pollinations (free)',
    short: 'Pollinations',
    kind: 'openai',
    defaultBaseUrl: 'https://text.pollinations.ai/openai',
    keyRequired: false,
    description: 'Бесплатный OpenAI-совместимый шлюз без ключа. Медленный, но бесплатный.',
    presetModels: ['openai', 'openai-fast', 'mistral', 'qwen-coder'],
    color: '#f7d774'
  },
  {
    id: 'ollama',
    name: 'Ollama (local)',
    short: 'Ollama',
    kind: 'openai',
    defaultBaseUrl: 'http://127.0.0.1:11434/v1',
    keyRequired: false,
    description: 'Локальные модели на твоём ПК. Полностью бесплатно и без интернета.',
    presetModels: ['llama3.2', 'qwen2.5-coder', 'deepseek-r1'],
    color: '#a6e3a1',
    hint: 'Сначала запусти Ollama и скачай модель: ollama pull qwen2.5-coder.'
  },
  {
    id: 'custom',
    name: 'Свой OpenAI-совместимый',
    short: 'Custom',
    kind: 'openai',
    defaultBaseUrl: '',
    keyRequired: false,
    description: 'Любой endpoint с /chat/completions: LM Studio, vLLM, прокси и т.д.',
    presetModels: [],
    color: '#c9a7ff'
  }
]

export const PROVIDER_MAP: Record<ProviderId, ProviderMeta> = Object.fromEntries(
  PROVIDERS.map((provider) => [provider.id, provider])
) as Record<ProviderId, ProviderMeta>

export function isProviderId(value: unknown): value is ProviderId {
  return typeof value === 'string' && value in PROVIDER_MAP
}
