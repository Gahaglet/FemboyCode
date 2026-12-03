import type { ProviderId, ProviderMeta } from './types'

export const PROVIDERS: ProviderMeta[] = [
  {
    id: 'smartapi',
    name: 'SmartAPI',
    short: 'SmartAPI',
    kind: 'openai',
    defaultBaseUrl: 'https://api.smartapi.pro/v1',
    keyRequired: true,
    description: 'Единый API: Claude 5.5, GPT-6.2, Gemini 4, DeepSeek V4.1, Grok 4.7 и другие модели.',
    presetModels: ['claude-opus-5-5', 'gpt-6.2-astra', 'gemini-4-carbon', 'deepseek-v4.1-flash', 'grok-4.7'],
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
    presetModels: ['gpt-6.2-astra', 'gpt-6.2-sol', 'gpt-6.1-sol'],
    color: '#7ee787'
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    short: 'Claude',
    kind: 'anthropic',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    keyRequired: true,
    description: 'Claude Opus, Sonnet и Haiku 5.5 напрямую через Anthropic API.',
    presetModels: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'],
    color: '#e8a87c'
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    short: 'Gemini',
    kind: 'gemini',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    keyRequired: true,
    description: 'Gemini 4 Carbon, Neon и Hydrogen через Google AI Studio. У бесплатного тарифа есть лимиты.',
    presetModels: ['gemini-4-carbon', 'gemini-4-neon', 'gemini-4-hydrogen', 'gemini-3.8-flash'],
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
    presetModels: ['anthropic/claude-opus-5.5', 'openai/gpt-6.2-astra', 'google/gemini-4-carbon', 'deepseek/deepseek-v4.1-flash'],
    color: '#b392f0'
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    short: 'DeepSeek',
    kind: 'openai',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    keyRequired: true,
    description: 'DeepSeek V4.1 Flash и V4 Pro — 1M контекста, дешёвые и мощные модели.',
    presetModels: ['deepseek-flash', 'deepseek-v4-pro'],
    color: '#79c0ff'
  },
  {
    id: 'opencode',
    name: 'OpenCode Zen',
    short: 'OpenCode',
    kind: 'openai',
    defaultBaseUrl: 'https://opencode.ai/zen/v1',
    keyRequired: true,
    description: 'Claude 5.5, GPT-6.2, Gemini 4 и бесплатные модели для кодинга.',
    presetModels: ['deepseek-v4.1-flash-free', 'mimo-v2.6-flash-free', 'big-pickle', 'seaglass-alpha-free', 'claude-opus-5-5'],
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
    description: 'Бесплатный OpenAI-совместимый шлюз без ключа. Сейчас доступна модель openai-fast.',
    presetModels: ['openai-fast', 'openai'],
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
    presetModels: ['qwen3.8', 'gemma4', 'glm-5.4', 'nemotron-3.5-lightning'],
    color: '#a6e3a1',
    hint: 'Сначала запусти Ollama и скачай модель: ollama pull qwen3.8.'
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
