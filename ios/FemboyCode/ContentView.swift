import SwiftUI

struct ContentView: View {
    @EnvironmentObject private var store: AppStore
    @State private var showSettings = false
    @State private var showChats = false

    var body: some View {
        NavigationStack {
            ZStack {
                Theme.bg.ignoresSafeArea()
                VStack(spacing: 0) {
                    topBar
                    if store.activeChat == nil {
                        WelcomeView()
                    } else {
                        ChatScreen()
                    }
                }
            }
            .toolbar(.hidden, for: .navigationBar)
        }
        .sheet(isPresented: $showSettings) {
            SettingsView()
        }
        .sheet(isPresented: $showChats) {
            ChatListSheet()
        }
        .alert("Ошибка", isPresented: errorBinding) {
            Button("OK", role: .cancel) { store.errorMessage = nil }
        } message: {
            Text(store.errorMessage ?? "")
        }
    }

    private var errorBinding: Binding<Bool> {
        Binding(
            get: { store.errorMessage != nil },
            set: { value in
                if !value { store.errorMessage = nil }
            }
        )
    }

    private var topBar: some View {
        HStack(spacing: 9) {
            Button {
                showChats = true
            } label: {
                Image(systemName: "line.3.horizontal")
            }
            .buttonStyle(HeaderButtonStyle())

            HStack(spacing: 8) {
                Image("Mascot")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 32, height: 34)
                    .padding(2)
                    .background(Theme.panel2)
                    .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .stroke(Theme.pink.opacity(0.26), lineWidth: 1)
                    )

                VStack(alignment: .leading, spacing: 1) {
                    Text("FemboyCode")
                        .font(.system(size: 17, weight: .heavy, design: .rounded))
                        .foregroundStyle(Theme.titleGradient)
                    Text(store.activeChat?.title ?? "iOS · только чат")
                        .font(.system(size: 10.5))
                        .foregroundStyle(Theme.muted2)
                        .lineLimit(1)
                }
            }

            Spacer(minLength: 4)

            Button {
                showSettings = true
            } label: {
                Image(systemName: "slider.horizontal.3")
            }
            .buttonStyle(HeaderButtonStyle())

            Button {
                store.newChat()
            } label: {
                Image(systemName: "square.and.pencil")
            }
            .buttonStyle(HeaderButtonStyle(accent: true))
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 9)
        .background(Theme.bg.opacity(0.94))
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(Theme.border)
                .frame(height: 1)
        }
    }
}

private struct HeaderButtonStyle: ButtonStyle {
    var accent = false

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 15, weight: .semibold))
            .foregroundStyle(accent ? Theme.pinkSoft : Theme.muted)
            .frame(width: 36, height: 36)
            .background(accent ? Theme.pink.opacity(0.12) : Theme.panel.opacity(0.8))
            .clipShape(RoundedRectangle(cornerRadius: 11, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 11, style: .continuous)
                    .stroke(accent ? Theme.pink.opacity(0.28) : Theme.border, lineWidth: 1)
            )
            .opacity(configuration.isPressed ? 0.65 : 1)
    }
}

struct WelcomeView: View {
    @EnvironmentObject private var store: AppStore

    private let prompts: [(icon: String, title: String, text: String)] = [
        (
            "chevron.left.forwardslash.chevron.right",
            "Помоги с кодом",
            "Объясни, как работает async/await в Swift, на простом примере."
        ),
        (
            "lightbulb",
            "Придумай идею",
            "Придумай идею небольшого проекта на React, который можно собрать за вечер."
        ),
        (
            "text.alignleft",
            "Напиши текст",
            "Напиши короткое дружелюбное описание приложения FemboyCode для GitHub."
        )
    ]

    var body: some View {
        ScrollView {
            VStack(spacing: 14) {
                Spacer(minLength: 18)

                Image("Mascot")
                    .resizable()
                    .scaledToFit()
                    .frame(maxHeight: 245)
                    .shadow(color: Theme.pink.opacity(0.25), radius: 30, y: 16)

                Text("FemboyCode")
                    .font(.system(size: 40, weight: .heavy, design: .rounded))
                    .foregroundStyle(Theme.titleGradient)

                Text("Розовый ИИ-ассистент для чата. На iOS — только разговоры, без доступа к компьютеру.")
                    .font(.system(size: 13))
                    .foregroundStyle(Theme.muted)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 16)

                HStack(spacing: 6) {
                    StatusChip(
                        text: store.settings.activeProvider.meta.name,
                        icon: "sparkles",
                        color: Theme.pinkSoft
                    )
                    StatusChip(
                        text: store.settings.activeModel.isEmpty ? "модель не выбрана" : store.settings.activeModel,
                        icon: "cpu",
                        color: store.settings.activeModel.isEmpty ? Theme.warning : Theme.muted
                    )
                    StatusChip(text: "iOS · чат", icon: "iphone", color: Theme.success)
                }
                .padding(.top, 2)

                VStack(spacing: 9) {
                    ForEach(prompts.indices, id: \.self) { index in
                        let prompt = prompts[index]
                        Button {
                            store.quickSend(prompt.text)
                        } label: {
                            HStack(spacing: 11) {
                                Image(systemName: prompt.icon)
                                    .font(.system(size: 14, weight: .semibold))
                                    .foregroundStyle(Theme.pinkSoft)
                                    .frame(width: 32, height: 32)
                                    .background(Theme.pink.opacity(0.1))
                                    .clipShape(RoundedRectangle(cornerRadius: 9, style: .continuous))

                                VStack(alignment: .leading, spacing: 2) {
                                    Text(prompt.title)
                                        .font(.system(size: 13, weight: .semibold))
                                        .foregroundStyle(Theme.textSoft)
                                    Text(prompt.text)
                                        .font(.system(size: 11))
                                        .foregroundStyle(Theme.muted2)
                                        .lineLimit(2)
                                        .multilineTextAlignment(.leading)
                                }

                                Spacer(minLength: 0)
                            }
                            .padding(12)
                            .background(Theme.panel.opacity(0.72))
                            .clipShape(RoundedRectangle(cornerRadius: 13, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 13, style: .continuous)
                                    .stroke(Theme.border, lineWidth: 1)
                            )
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.top, 10)

                Text("Настрой провайдера и модель в правом верхнем углу.")
                    .font(.system(size: 10.5))
                    .foregroundStyle(Theme.muted2)
                    .padding(.top, 4)

                Spacer(minLength: 18)
            }
            .padding(.horizontal, 20)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity)
        }
    }
}

struct ChatScreen: View {
    @EnvironmentObject private var store: AppStore
    @State private var draft = ""
    @FocusState private var focused: Bool

    var body: some View {
        VStack(spacing: 0) {
            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 18) {
                        ForEach(store.activeChat?.messages ?? []) { message in
                            MessageRow(
                                message: message,
                                isStreaming: store.isStreaming && message.id == store.activeChat?.messages.last?.id
                            )
                            .id(message.id)
                        }
                        Color.clear
                            .frame(height: 1)
                            .id("bottom")
                    }
                    .padding(.horizontal, 14)
                    .padding(.top, 16)
                    .padding(.bottom, 8)
                }
                .scrollDismissesKeyboard(.interactively)
                .onChange(of: store.activeChat?.messages.last?.content) { _, _ in
                    scrollToBottom(proxy)
                }
                .onChange(of: store.activeChat?.messages.count) { _, _ in
                    scrollToBottom(proxy)
                }
                .onAppear {
                    scrollToBottom(proxy)
                }
            }

            composer
        }
    }

    private var composer: some View {
        VStack(spacing: 6) {
            HStack(alignment: .bottom, spacing: 8) {
                TextField("Сообщение…", text: $draft, axis: .vertical)
                    .lineLimit(1...6)
                    .focused($focused)
                    .textFieldStyle(.plain)
                    .font(.system(size: 15))
                    .padding(.horizontal, 12)
                    .padding(.vertical, 10)
                    .background(Theme.panel)
                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 16, style: .continuous)
                            .stroke(Theme.border, lineWidth: 1)
                    )

                Button {
                    if store.isStreaming {
                        store.stop()
                    } else {
                        send()
                    }
                } label: {
                    Image(systemName: store.isStreaming ? "stop.fill" : "arrow.up")
                        .font(.system(size: 16, weight: .bold))
                        .foregroundStyle(store.isStreaming ? Theme.danger : Color(hex: "#2b0a1d"))
                        .frame(width: 44, height: 44)
                        .background {
                            if store.isStreaming {
                                Theme.danger.opacity(0.14)
                            } else {
                                Theme.accentGradient
                            }
                        }
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: 14, style: .continuous)
                                .stroke(store.isStreaming ? Theme.danger.opacity(0.3) : Color.clear, lineWidth: 1)
                        )
                }
                .buttonStyle(.plain)
                .disabled(!store.isStreaming && draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                .opacity(!store.isStreaming && draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? 0.4 : 1)
            }

            HStack {
                Text("iOS · только чат, без доступа к ПК")
                    .font(.system(size: 9.5))
                    .foregroundStyle(Theme.muted2)
                Spacer()
                Text(modelLine)
                    .font(.system(size: 9.5))
                    .foregroundStyle(Theme.muted2)
                    .lineLimit(1)
            }
            .padding(.horizontal, 4)
        }
        .padding(.horizontal, 12)
        .padding(.top, 8)
        .padding(.bottom, 6)
        .background(Theme.bg.opacity(0.97))
    }

    private var modelLine: String {
        let name = store.settings.activeProvider.meta.name
        let model = store.settings.activeModel
        return model.isEmpty ? name : "\(name) · \(model)"
    }

    private func send() {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, !store.isStreaming else { return }
        draft = ""
        store.send(text)
        focused = true
    }

    private func scrollToBottom(_ proxy: ScrollViewProxy) {
        withAnimation(.easeOut(duration: 0.15)) {
            proxy.scrollTo("bottom", anchor: .bottom)
        }
    }
}

struct MessageRow: View {
    let message: ChatMessage
    let isStreaming: Bool

    var body: some View {
        if message.isUser {
            HStack {
                Spacer(minLength: 44)
                Text(message.content)
                    .font(.system(size: 15))
                    .foregroundStyle(Color(hex: "#2b0a1d"))
                    .padding(.horizontal, 14)
                    .padding(.vertical, 10)
                    .background(Theme.pinkGradient)
                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            }
        } else {
            HStack(alignment: .top, spacing: 9) {
                Image("Mascot")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 28, height: 34)
                    .padding(2)
                    .background(Theme.panel2)
                    .clipShape(RoundedRectangle(cornerRadius: 9, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 9, style: .continuous)
                            .stroke(Theme.pink.opacity(0.22), lineWidth: 1)
                    )

                VStack(alignment: .leading, spacing: 5) {
                    HStack(spacing: 6) {
                        Text("FemboyCode")
                            .font(.system(size: 11, weight: .bold))
                            .foregroundStyle(Theme.pinkSoft)
                        if let model = message.model, !model.isEmpty {
                            Text(model)
                                .font(.system(size: 9.5))
                                .foregroundStyle(Theme.muted2)
                                .lineLimit(1)
                        }
                    }

                    if message.content.isEmpty && isStreaming {
                        TypingDots()
                    } else {
                        MarkdownText(content: message.content)
                            .font(.system(size: 15))
                            .foregroundStyle(Theme.text)
                            .textSelection(.enabled)
                    }

                    if let error = message.error {
                        HStack(alignment: .top, spacing: 5) {
                            Image(systemName: "exclamationmark.triangle.fill")
                                .font(.system(size: 10))
                            Text(error)
                                .font(.system(size: 11))
                        }
                        .foregroundStyle(Theme.danger)
                        .padding(8)
                        .background(Theme.danger.opacity(0.08))
                        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                    }
                }

                Spacer(minLength: 0)
            }
        }
    }
}
