import Foundation
import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var store: AppStore
    @Environment(\.dismiss) private var dismiss
    @State private var provider: ProviderID = .smartapi
    @State private var keyDraft = ""
    @State private var showKey = false

    private var models: [String] {
        store.config(for: provider).models
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    providerCard
                    keyCard
                    modelCard
                    aboutCard
                }
                .padding(14)
                .frame(maxWidth: 620)
                .frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
            .background(Theme.bg.ignoresSafeArea())
            .navigationTitle("Настройки")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button("Закрыть") { dismiss() }
                        .foregroundStyle(Theme.pinkSoft)
                }
            }
            .toolbarBackground(Theme.bg, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
            .toolbarColorScheme(.dark, for: .navigationBar)
        }
        .preferredColorScheme(.dark)
        .onAppear {
            provider = store.settings.activeProvider
        }
        .onChange(of: provider) { _, _ in
            keyDraft = ""
            showKey = false
        }
    }

    private var providerCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            SectionTitle(title: "Провайдер", icon: "server.rack")

            Menu {
                ForEach(ProviderID.allCases) { item in
                    Button {
                        provider = item
                    } label: {
                        if store.settings.activeProvider == item {
                            Label(item.meta.name, systemImage: "checkmark")
                        } else {
                            Text(item.meta.name)
                        }
                    }
                }
            } label: {
                HStack(spacing: 10) {
                    Circle()
                        .fill(Color(hex: provider.meta.color))
                        .frame(width: 8, height: 8)

                    VStack(alignment: .leading, spacing: 2) {
                        Text(provider.meta.name)
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(Theme.text)
                        Text(provider.meta.description)
                            .font(.system(size: 10.5))
                            .foregroundStyle(Theme.muted2)
                            .lineLimit(2)
                            .multilineTextAlignment(.leading)
                    }

                    Spacer(minLength: 0)

                    Image(systemName: "chevron.up.chevron.down")
                        .font(.system(size: 10))
                        .foregroundStyle(Theme.muted)
                }
                .padding(12)
                .background(Theme.panel2)
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }

            if store.settings.activeProvider == provider {
                Label("Активен", systemImage: "checkmark.seal.fill")
                    .font(.system(size: 10, weight: .semibold))
                    .foregroundStyle(Theme.success)
            }
        }
        .card()
    }

    private var keyCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            SectionTitle(title: "API-ключ", icon: "key.fill")

            HStack(spacing: 8) {
                Group {
                    if showKey {
                        TextField("Вставь ключ…", text: $keyDraft)
                    } else {
                        SecureField("Вставь ключ…", text: $keyDraft)
                    }
                }
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .font(.system(size: 12, design: .monospaced))
                .padding(10)
                .background(Theme.panel2)
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))

                Button {
                    showKey.toggle()
                } label: {
                    Image(systemName: showKey ? "eye.slash" : "eye")
                        .font(.system(size: 13))
                        .foregroundStyle(Theme.muted)
                        .frame(width: 36, height: 38)
                        .background(Theme.panel2)
                        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                }
                .buttonStyle(.plain)
            }

            HStack(spacing: 10) {
                if store.hasKey(for: provider) {
                    Label("Ключ сохранён", systemImage: "checkmark.circle.fill")
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundStyle(Theme.success)
                } else {
                    Text(provider.meta.keyRequired ? "Ключ не задан" : "Ключ не обязателен")
                        .font(.system(size: 10))
                        .foregroundStyle(Theme.muted2)
                }

                Spacer(minLength: 0)

                if store.hasKey(for: provider) {
                    Button("Удалить", role: .destructive) {
                        store.setKey("", for: provider)
                        keyDraft = ""
                    }
                    .font(.system(size: 10, weight: .semibold))
                }

                Button("Сохранить") {
                    store.setKey(keyDraft, for: provider)
                    keyDraft = ""
                }
                .font(.system(size: 10, weight: .semibold))
                .disabled(keyDraft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }

            if let hint = provider.meta.hint {
                Text(hint)
                    .font(.system(size: 10))
                    .foregroundStyle(Theme.muted2)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .card()
    }

    private var modelCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            SectionTitle(title: "Модель и endpoint", icon: "cpu")

            TextField(
                "https://api.example.com/v1",
                text: Binding(
                    get: { store.config(for: provider).baseURL },
                    set: { store.setBaseURL($0, for: provider) }
                )
            )
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            .keyboardType(.URL)
            .font(.system(size: 12, design: .monospaced))
            .padding(10)
            .background(Theme.panel2)
            .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))

            HStack(spacing: 8) {
                TextField(
                    "Модель",
                    text: Binding(
                        get: { store.config(for: provider).model },
                        set: { store.setModel($0, for: provider) }
                    )
                )
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .font(.system(size: 12, design: .monospaced))
                .padding(10)
                .background(Theme.panel2)
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))

                Menu {
                    if models.isEmpty {
                        Text("Сначала загрузи модели")
                    } else {
                        ForEach(models, id: \.self) { model in
                            Button(model) {
                                store.setModel(model, for: provider)
                            }
                        }
                    }
                } label: {
                    Image(systemName: "list.bullet")
                        .font(.system(size: 13))
                        .foregroundStyle(Theme.muted)
                        .frame(width: 36, height: 38)
                        .background(Theme.panel2)
                        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                }
            }

            HStack(spacing: 10) {
                Button {
                    Task { await store.loadModels(for: provider) }
                } label: {
                    HStack(spacing: 6) {
                        if store.loadingModels {
                            ProgressView()
                                .scaleEffect(0.7)
                                .tint(Theme.pinkSoft)
                        } else {
                            Image(systemName: "arrow.clockwise")
                        }
                        Text(store.loadingModels ? "Загружаю…" : "Загрузить модели")
                    }
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(Theme.pinkSoft)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 7)
                    .background(Theme.pink.opacity(0.1))
                    .clipShape(Capsule())
                }
                .buttonStyle(.plain)
                .disabled(store.loadingModels)

                Spacer(minLength: 0)

                Button {
                    store.setActive(provider: provider, model: store.config(for: provider).model)
                } label: {
                    Label("Сделать активным", systemImage: "bolt.fill")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(Theme.pinkSoft)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 7)
                        .background(Theme.pink.opacity(0.1))
                        .clipShape(Capsule())
                }
                .buttonStyle(.plain)
            }

            Text("Моделей в списке: \(models.count)")
                .font(.system(size: 10))
                .foregroundStyle(Theme.muted2)
        }
        .card()
    }

    private var aboutCard: some View {
        VStack(spacing: 9) {
            Image("Mascot")
                .resizable()
                .scaledToFit()
                .frame(height: 100)

            Text("FemboyCode")
                .font(.system(size: 22, weight: .heavy, design: .rounded))
                .foregroundStyle(Theme.titleGradient)

            Text("v1.0.0 · iOS")
                .font(.system(size: 10))
                .foregroundStyle(Theme.muted2)

            Text("Чат-версия розового ИИ-агента. Полноценный агент с доступом к файлам и PowerShell — в Windows-приложении.")
                .font(.system(size: 11))
                .foregroundStyle(Theme.muted)
                .multilineTextAlignment(.center)

            HStack(spacing: 14) {
                Link("GitHub", destination: URL(string: "https://github.com/Gahaglet/FemboyCode")!)
                Link("SmartAPI", destination: URL(string: "https://smartapi.pro")!)
                Link("OpenCode Zen", destination: URL(string: "https://opencode.ai/auth")!)
            }
            .font(.system(size: 11, weight: .semibold))
            .foregroundStyle(Theme.pinkSoft)

            Text("Ключи хранятся в Keychain. Чаты — в Documents/chats.json.")
                .font(.system(size: 9.5))
                .foregroundStyle(Theme.muted2)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
        .card()
    }
}
