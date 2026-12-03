import Foundation

enum ProviderKind: String, Codable {
    case openAI
    case anthropic
    case gemini
}

struct ProviderMeta {
    let name: String
    let short: String
    let color: String
    let description: String
    let hint: String?
    let defaultBaseURL: String
    let keyRequired: Bool
    let kind: ProviderKind
    let presetModels: [String]
}

enum ProviderID: String, CaseIterable, Codable, Identifiable {
    case smartapi
    case openai
    case anthropic
    case gemini
    case openrouter
    case deepseek
    case opencode
    case pollinations
    case ollama
    case custom

    var id: String { rawValue }

    var meta: ProviderMeta {
        switch self {
        case .smartapi:
            return ProviderMeta(
                name: "SmartAPI",
                short: "SA",
                color: "#ff7ab8",
                description: "Единый API: Claude 5.5, GPT-6.2, Gemini 4, DeepSeek V4.1, Grok 4.7 и другие модели.",
                hint: "Ключ начинается с sk-. После вставки нажми «Загрузить модели».",
                defaultBaseURL: "https://api.smartapi.pro/v1",
                keyRequired: true,
                kind: .openAI,
                presetModels: ["claude-opus-5-5", "gpt-6.2-astra", "gemini-4-carbon", "deepseek-v4.1-flash", "grok-4.7"]
            )
        case .openai:
            return ProviderMeta(
                name: "OpenAI",
                short: "AI",
                color: "#7ee787",
                description: "Прямой доступ к GPT-моделям OpenAI.",
                hint: nil,
                defaultBaseURL: "https://api.openai.com/v1",
                keyRequired: true,
                kind: .openAI,
                presetModels: ["gpt-6.2-astra", "gpt-6.2-sol", "gpt-6.1-sol"]
            )
        case .anthropic:
            return ProviderMeta(
                name: "Anthropic Claude",
                short: "Claude",
                color: "#e8a87c",
                description: "Claude Opus, Sonnet и Haiku 5.5 напрямую через Anthropic API.",
                hint: nil,
                defaultBaseURL: "https://api.anthropic.com/v1",
                keyRequired: true,
                kind: .anthropic,
                presetModels: ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"]
            )
        case .gemini:
            return ProviderMeta(
                name: "Google Gemini",
                short: "Gemini",
                color: "#8ab4f8",
                description: "Gemini 4 Carbon, Neon и Hydrogen через Google AI Studio. У бесплатного тарифа есть лимиты.",
                hint: "Ключ можно создать бесплатно в Google AI Studio.",
                defaultBaseURL: "https://generativelanguage.googleapis.com/v1beta",
                keyRequired: true,
                kind: .gemini,
                presetModels: ["gemini-4-carbon", "gemini-4-neon", "gemini-4-hydrogen", "gemini-3.8-flash"]
            )
        case .openrouter:
            return ProviderMeta(
                name: "OpenRouter",
                short: "OR",
                color: "#b392f0",
                description: "Сотни моделей через один ключ, включая бесплатные.",
                hint: nil,
                defaultBaseURL: "https://openrouter.ai/api/v1",
                keyRequired: true,
                kind: .openAI,
                presetModels: ["anthropic/claude-opus-5.5", "openai/gpt-6.2-astra", "google/gemini-4-carbon", "deepseek/deepseek-v4.1-flash"]
            )
        case .deepseek:
            return ProviderMeta(
                name: "DeepSeek",
                short: "DS",
                color: "#79c0ff",
                description: "DeepSeek V4.1 Flash и V4 Pro — 1M контекста, дешёвые и мощные модели.",
                hint: nil,
                defaultBaseURL: "https://api.deepseek.com/v1",
                keyRequired: true,
                kind: .openAI,
                presetModels: ["deepseek-flash", "deepseek-v4-pro"]
            )
        case .opencode:
            return ProviderMeta(
                name: "OpenCode Zen",
                short: "OC",
                color: "#f0b072",
                description: "Claude 5.5, GPT-6.2, Gemini 4 и бесплатные модели для кодинга.",
                hint: "Ключ OpenCode Zen: opencode.ai/auth. Бесплатные модели видны в списке /models.",
                defaultBaseURL: "https://opencode.ai/zen/v1",
                keyRequired: true,
                kind: .openAI,
                presetModels: ["deepseek-v4.1-flash-free", "mimo-v2.6-flash-free", "big-pickle", "seaglass-alpha-free", "claude-opus-5-5"]
            )
        case .pollinations:
            return ProviderMeta(
                name: "Pollinations (free)",
                short: "Free",
                color: "#f7d774",
                description: "Бесплатный OpenAI-совместимый шлюз без ключа. Сейчас доступна модель openai-fast.",
                hint: nil,
                defaultBaseURL: "https://text.pollinations.ai/openai",
                keyRequired: false,
                kind: .openAI,
                presetModels: ["openai-fast", "openai"]
            )
        case .ollama:
            return ProviderMeta(
                name: "Ollama (local)",
                short: "Local",
                color: "#a6e3a1",
                description: "Локальные модели на твоём ПК. Полностью бесплатно и без интернета.",
                hint: "Сначала запусти Ollama и скачай модель: ollama pull qwen3.8. На iPhone укажи IP компьютера в локальной сети.",
                defaultBaseURL: "http://127.0.0.1:11434/v1",
                keyRequired: false,
                kind: .openAI,
                presetModels: ["qwen3.8", "gemma4", "glm-5.4", "nemotron-3.5-lightning"]
            )
        case .custom:
            return ProviderMeta(
                name: "Свой OpenAI-совместимый",
                short: "Custom",
                color: "#c9a7ff",
                description: "Любой endpoint с /chat/completions: LM Studio, vLLM, прокси и т.д.",
                hint: "Укажи полный Base URL, например https://example.com/v1.",
                defaultBaseURL: "",
                keyRequired: false,
                kind: .openAI,
                presetModels: []
            )
        }
    }
}

struct ProviderConfig: Codable, Equatable {
    var baseURL: String
    var model: String
    var models: [String]

    init(baseURL: String = "", model: String = "", models: [String] = []) {
        self.baseURL = baseURL
        self.model = model
        self.models = models
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        baseURL = try container.decodeIfPresent(String.self, forKey: .baseURL) ?? ""
        model = try container.decodeIfPresent(String.self, forKey: .model) ?? ""
        models = try container.decodeIfPresent([String].self, forKey: .models) ?? []
    }

    static func defaultConfig(for provider: ProviderID) -> ProviderConfig {
        let meta = provider.meta
        return ProviderConfig(
            baseURL: meta.defaultBaseURL,
            model: meta.presetModels.first ?? "",
            models: meta.presetModels
        )
    }
}

struct AppSettings: Codable {
    var activeProvider: ProviderID
    var activeModel: String
    var configs: [String: ProviderConfig]
    var version: String

    init(
        activeProvider: ProviderID = .smartapi,
        activeModel: String = "",
        configs: [String: ProviderConfig] = [:],
        version: String = "1.0.0"
    ) {
        self.activeProvider = activeProvider
        self.activeModel = activeModel
        self.configs = configs
        self.version = version
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        activeProvider = try container.decodeIfPresent(ProviderID.self, forKey: .activeProvider) ?? .smartapi
        activeModel = try container.decodeIfPresent(String.self, forKey: .activeModel) ?? ""
        configs = try container.decodeIfPresent([String: ProviderConfig].self, forKey: .configs) ?? [:]
        version = try container.decodeIfPresent(String.self, forKey: .version) ?? "1.0.0"
    }

    static func makeDefault() -> AppSettings {
        var configs: [String: ProviderConfig] = [:]
        for provider in ProviderID.allCases {
            configs[provider.rawValue] = .defaultConfig(for: provider)
        }
        let active = ProviderID.smartapi
        return AppSettings(
            activeProvider: active,
            activeModel: configs[active.rawValue]?.model ?? "",
            configs: configs,
            version: "1.0.0"
        )
    }

    mutating func ensureDefaults() {
        for provider in ProviderID.allCases {
            var config = configs[provider.rawValue] ?? .defaultConfig(for: provider)
            if config.baseURL.isEmpty && provider != .custom {
                config.baseURL = provider.meta.defaultBaseURL
            }
            if config.models.isEmpty {
                config.models = provider.meta.presetModels
            }
            if config.model.isEmpty {
                config.model = config.models.first ?? ""
            }
            configs[provider.rawValue] = config
        }
        if activeModel.isEmpty {
            activeModel = configs[activeProvider.rawValue]?.model ?? ""
        }
    }
}

struct ChatMessage: Codable, Identifiable, Equatable {
    var id: UUID
    var role: String
    var content: String
    var createdAt: Date
    var model: String?
    var provider: String?
    var error: String?

    init(
        id: UUID = UUID(),
        role: String,
        content: String,
        createdAt: Date = Date(),
        model: String? = nil,
        provider: String? = nil,
        error: String? = nil
    ) {
        self.id = id
        self.role = role
        self.content = content
        self.createdAt = createdAt
        self.model = model
        self.provider = provider
        self.error = error
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = try container.decodeIfPresent(UUID.self, forKey: .id) ?? UUID()
        role = try container.decodeIfPresent(String.self, forKey: .role) ?? "assistant"
        content = try container.decodeIfPresent(String.self, forKey: .content) ?? ""
        createdAt = try container.decodeIfPresent(Date.self, forKey: .createdAt) ?? Date()
        model = try container.decodeIfPresent(String.self, forKey: .model)
        provider = try container.decodeIfPresent(String.self, forKey: .provider)
        error = try container.decodeIfPresent(String.self, forKey: .error)
    }

    var isUser: Bool { role == "user" }
}

struct Chat: Codable, Identifiable, Equatable {
    var id: UUID
    var title: String
    var messages: [ChatMessage]
    var createdAt: Date
    var updatedAt: Date
    var providerID: ProviderID?
    var model: String?

    init(
        id: UUID = UUID(),
        title: String = "Новый чат",
        messages: [ChatMessage] = [],
        createdAt: Date = Date(),
        updatedAt: Date = Date(),
        providerID: ProviderID? = nil,
        model: String? = nil
    ) {
        self.id = id
        self.title = title
        self.messages = messages
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.providerID = providerID
        self.model = model
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        id = try container.decodeIfPresent(UUID.self, forKey: .id) ?? UUID()
        title = try container.decodeIfPresent(String.self, forKey: .title) ?? "Новый чат"
        messages = try container.decodeIfPresent([ChatMessage].self, forKey: .messages) ?? []
        createdAt = try container.decodeIfPresent(Date.self, forKey: .createdAt) ?? Date()
        updatedAt = try container.decodeIfPresent(Date.self, forKey: .updatedAt) ?? createdAt
        providerID = try container.decodeIfPresent(ProviderID.self, forKey: .providerID)
        model = try container.decodeIfPresent(String.self, forKey: .model)
    }

    var userMessageCount: Int {
        messages.filter { $0.isUser }.count
    }

    var preview: String {
        messages.last(where: { !$0.content.isEmpty })?.content ?? "Пустой чат"
    }
}
