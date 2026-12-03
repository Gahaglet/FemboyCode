import Foundation

enum APIError: LocalizedError {
    case badURL
    case http(Int, String)
    case message(String)

    var errorDescription: String? {
        switch self {
        case .badURL:
            return "Некорректный Base URL. Проверь адрес провайдера."
        case .http(let code, let text):
            return "HTTP \(code): \(text)"
        case .message(let text):
            return text
        }
    }
}

struct ChatRequest {
    let provider: ProviderID
    let config: ProviderConfig
    let apiKey: String
    let model: String
    let messages: [ChatMessage]
    let system: String
}

enum APIClient {
    static func streamChat(_ request: ChatRequest) -> AsyncThrowingStream<String, Error> {
        AsyncThrowingStream { continuation in
            let task = Task {
                do {
                    try await performStream(request) { delta in
                        continuation.yield(delta)
                    }
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { _ in
                task.cancel()
            }
        }
    }

    static func fetchModels(provider: ProviderID, config: ProviderConfig, apiKey: String) async throws -> [String] {
        switch provider.meta.kind {
        case .openAI:
            var request = URLRequest(url: try endpoint(config.baseURL, path: "/models"))
            request.httpMethod = "GET"
            if !apiKey.isEmpty {
                request.setValue("Bearer \(apiKey)", forHTTPHeaderField: "Authorization")
            }
            let (data, response) = try await URLSession.shared.data(for: request)
            try validate(response, data)
            let object = try JSONSerialization.jsonObject(with: data)
            if let dictionary = object as? [String: Any] {
                try throwIfError(dictionary)
                if let items = dictionary["data"] as? [[String: Any]] {
                    let ids = items.compactMap { $0["id"] as? String }
                    if !ids.isEmpty { return ids.sorted() }
                }
            }
            if let items = object as? [[String: Any]] {
                let ids = items.compactMap { $0["id"] as? String }
                if !ids.isEmpty { return ids.sorted() }
            }
            throw APIError.message("Сервер не вернул список моделей.")

        case .anthropic:
            var request = URLRequest(url: try endpoint(config.baseURL, path: "/models?limit=100"))
            request.httpMethod = "GET"
            request.setValue(apiKey, forHTTPHeaderField: "x-api-key")
            request.setValue("2023-06-01", forHTTPHeaderField: "anthropic-version")
            let (data, response) = try await URLSession.shared.data(for: request)
            try validate(response, data)
            guard
                let dictionary = try JSONSerialization.jsonObject(with: data) as? [String: Any],
                let items = dictionary["data"] as? [[String: Any]]
            else {
                throw APIError.message("Anthropic не вернул список моделей.")
            }
            try throwIfError(dictionary)
            let ids = items.compactMap { $0["id"] as? String }
            if ids.isEmpty { throw APIError.message("Список моделей пуст.") }
            return ids.sorted()

        case .gemini:
            var request = URLRequest(url: try endpoint(config.baseURL, path: "/models?pageSize=200"))
            request.httpMethod = "GET"
            request.setValue(apiKey, forHTTPHeaderField: "x-goog-api-key")
            let (data, response) = try await URLSession.shared.data(for: request)
            try validate(response, data)
            guard
                let dictionary = try JSONSerialization.jsonObject(with: data) as? [String: Any],
                let items = dictionary["models"] as? [[String: Any]]
            else {
                throw APIError.message("Gemini не вернул список моделей.")
            }
            try throwIfError(dictionary)
            let ids = items.compactMap { item -> String? in
                if let methods = item["supportedGenerationMethods"] as? [String],
                   !methods.contains("generateContent") {
                    return nil
                }
                guard let name = item["name"] as? String else { return nil }
                return name.hasPrefix("models/") ? String(name.dropFirst("models/".count)) : name
            }
            if ids.isEmpty { throw APIError.message("Список моделей пуст.") }
            return ids.sorted()
        }
    }

    private static func performStream(_ request: ChatRequest, onDelta: @escaping (String) -> Void) async throws {
        switch request.provider.meta.kind {
        case .openAI:
            var urlRequest = URLRequest(url: try endpoint(request.config.baseURL, path: "/chat/completions"))
            urlRequest.httpMethod = "POST"
            urlRequest.setValue("application/json", forHTTPHeaderField: "Content-Type")
            urlRequest.setValue("text/event-stream", forHTTPHeaderField: "Accept")
            if !request.apiKey.isEmpty {
                urlRequest.setValue("Bearer \(request.apiKey)", forHTTPHeaderField: "Authorization")
            }
            var messages: [[String: Any]] = [["role": "system", "content": request.system]]
            for message in request.messages where !message.content.isEmpty {
                messages.append([
                    "role": message.isUser ? "user" : "assistant",
                    "content": message.content
                ])
            }
            let body: [String: Any] = [
                "model": request.model,
                "messages": messages,
                "stream": true
            ]
            urlRequest.httpBody = try JSONSerialization.data(withJSONObject: body)
            try await streamSSE(urlRequest, parse: parseOpenAI, onDelta: onDelta)

        case .anthropic:
            var urlRequest = URLRequest(url: try endpoint(request.config.baseURL, path: "/messages"))
            urlRequest.httpMethod = "POST"
            urlRequest.setValue("application/json", forHTTPHeaderField: "Content-Type")
            urlRequest.setValue("text/event-stream", forHTTPHeaderField: "Accept")
            urlRequest.setValue(request.apiKey, forHTTPHeaderField: "x-api-key")
            urlRequest.setValue("2023-06-01", forHTTPHeaderField: "anthropic-version")
            let messages: [[String: Any]] = request.messages
                .filter { !$0.content.isEmpty }
                .map { message in
                    [
                        "role": message.isUser ? "user" : "assistant",
                        "content": message.content
                    ]
                }
            let body: [String: Any] = [
                "model": request.model,
                "max_tokens": 4096,
                "system": request.system,
                "messages": messages,
                "stream": true
            ]
            urlRequest.httpBody = try JSONSerialization.data(withJSONObject: body)
            try await streamSSE(urlRequest, parse: parseAnthropic, onDelta: onDelta)

        case .gemini:
            let model = request.model.trimmingCharacters(in: .whitespacesAndNewlines)
            let encodedModel = model.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? model
            var urlRequest = URLRequest(
                url: try endpoint(request.config.baseURL, path: "/models/\(encodedModel):streamGenerateContent?alt=sse")
            )
            urlRequest.httpMethod = "POST"
            urlRequest.setValue("application/json", forHTTPHeaderField: "Content-Type")
            urlRequest.setValue("text/event-stream", forHTTPHeaderField: "Accept")
            urlRequest.setValue(request.apiKey, forHTTPHeaderField: "x-goog-api-key")
            let contents: [[String: Any]] = request.messages
                .filter { !$0.content.isEmpty }
                .map { message in
                    [
                        "role": message.isUser ? "user" : "model",
                        "parts": [["text": message.content]]
                    ]
                }
            let body: [String: Any] = [
                "systemInstruction": ["parts": [["text": request.system]]],
                "contents": contents,
                "generationConfig": [
                    "temperature": 0.7,
                    "maxOutputTokens": 8192
                ]
            ]
            urlRequest.httpBody = try JSONSerialization.data(withJSONObject: body)
            try await streamSSE(urlRequest, parse: parseGemini, onDelta: onDelta)
        }
    }

    private static func streamSSE(
        _ request: URLRequest,
        parse: @escaping (Data) throws -> String?,
        onDelta: (String) -> Void
    ) async throws {
        let (bytes, response) = try await URLSession.shared.bytes(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw APIError.message("Сервер не ответил.")
        }
        if http.statusCode >= 400 {
            var raw = ""
            for try await line in bytes.lines {
                raw += line + "\n"
                if raw.count > 3000 { break }
            }
            throw APIError.http(http.statusCode, extractError(raw))
        }
        for try await line in bytes.lines {
            if Task.isCancelled { return }
            let trimmed = line.trimmingCharacters(in: .whitespaces)
            guard trimmed.hasPrefix("data:") else { continue }
            let payload = String(trimmed.dropFirst(5)).trimmingCharacters(in: .whitespaces)
            guard !payload.isEmpty else { continue }
            if payload == "[DONE]" { break }
            guard let data = payload.data(using: .utf8) else { continue }
            if let delta = try parse(data), !delta.isEmpty {
                onDelta(delta)
            }
        }
    }

    private static func parseOpenAI(_ data: Data) throws -> String? {
        guard let object = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return nil
        }
        try throwIfError(object)
        if let choices = object["choices"] as? [[String: Any]], let first = choices.first {
            if let delta = first["delta"] as? [String: Any] {
                if let text = delta["content"] as? String { return text }
                if let parts = delta["content"] as? [[String: Any]] {
                    let text = parts.compactMap { $0["text"] as? String }.joined()
                    return text.isEmpty ? nil : text
                }
            }
            if let text = first["text"] as? String { return text }
        }
        return nil
    }

    private static func parseAnthropic(_ data: Data) throws -> String? {
        guard let object = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return nil
        }
        if let type = object["type"] as? String {
            if type == "content_block_delta",
               let delta = object["delta"] as? [String: Any],
               let text = delta["text"] as? String {
                return text
            }
            if type == "error", let error = object["error"] as? [String: Any] {
                throw APIError.message(error["message"] as? String ?? "Ошибка Anthropic.")
            }
        }
        return nil
    }

    private static func parseGemini(_ data: Data) throws -> String? {
        guard let object = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return nil
        }
        try throwIfError(object)
        if let feedback = object["promptFeedback"] as? [String: Any],
           let reason = feedback["blockReason"] as? String {
            throw APIError.message("Запрос заблокирован Gemini: \(reason).")
        }
        if let candidates = object["candidates"] as? [[String: Any]],
           let first = candidates.first,
           let content = first["content"] as? [String: Any],
           let parts = content["parts"] as? [[String: Any]] {
            let text = parts.compactMap { $0["text"] as? String }.joined()
            return text.isEmpty ? nil : text
        }
        return nil
    }

    private static func endpoint(_ base: String, path: String) throws -> URL {
        var trimmed = base.trimmingCharacters(in: .whitespacesAndNewlines)
        while trimmed.hasSuffix("/") {
            trimmed.removeLast()
        }
        guard !trimmed.isEmpty, let url = URL(string: trimmed + path) else {
            throw APIError.badURL
        }
        return url
    }

    private static func validate(_ response: URLResponse, _ data: Data) throws {
        guard let http = response as? HTTPURLResponse else { return }
        if http.statusCode >= 400 {
            let raw = String(data: data, encoding: .utf8) ?? ""
            throw APIError.http(http.statusCode, extractError(raw))
        }
    }

    private static func throwIfError(_ object: [String: Any]) throws {
        if let error = object["error"] as? [String: Any] {
            let message = error["message"] as? String ?? error["type"] as? String ?? "Ошибка API."
            throw APIError.message(message)
        }
        if let error = object["error"] as? String {
            throw APIError.message(error)
        }
    }

    private static func extractError(_ raw: String) -> String {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if let data = trimmed.data(using: .utf8),
           let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            if let error = object["error"] as? [String: Any],
               let message = error["message"] as? String {
                return message
            }
            if let message = object["message"] as? String { return message }
            if let detail = object["detail"] as? String { return detail }
        }
        return trimmed.isEmpty ? "Неизвестная ошибка" : String(trimmed.prefix(600))
    }
}
