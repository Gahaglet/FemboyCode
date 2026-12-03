import Foundation
import SwiftUI

struct ChatListSheet: View {
    @EnvironmentObject private var store: AppStore
    @Environment(\.dismiss) private var dismiss
    @State private var renamingChat: Chat?
    @State private var titleDraft = ""

    private var sortedChats: [Chat] {
        store.chats.sorted { $0.updatedAt > $1.updatedAt }
    }

    private var renameBinding: Binding<Bool> {
        Binding(
            get: { renamingChat != nil },
            set: { value in
                if !value { renamingChat = nil }
            }
        )
    }

    var body: some View {
        NavigationStack {
            Group {
                if store.chats.isEmpty {
                    ContentUnavailableView(
                        "Пока нет чатов",
                        systemImage: "bubble.left.and.bubble.right",
                        description: Text("Начни новый разговор — история сохранится на устройстве.")
                    )
                } else {
                    List {
                        ForEach(sortedChats) { chat in
                            Button {
                                store.selectChat(chat.id)
                                dismiss()
                            } label: {
                                chatRow(chat)
                            }
                            .buttonStyle(.plain)
                            .listRowBackground(Theme.panel)
                            .swipeActions(edge: .trailing, allowsFullSwipe: true) {
                                Button(role: .destructive) {
                                    store.deleteChat(chat.id)
                                } label: {
                                    Label("Удалить", systemImage: "trash")
                                }
                            }
                            .contextMenu {
                                Button {
                                    titleDraft = chat.title
                                    renamingChat = chat
                                } label: {
                                    Label("Переименовать", systemImage: "pencil")
                                }
                                Button(role: .destructive) {
                                    store.deleteChat(chat.id)
                                } label: {
                                    Label("Удалить", systemImage: "trash")
                                }
                            }
                        }
                        .onDelete { offsets in
                            store.deleteChats(at: offsets)
                        }
                    }
                    .listStyle(.plain)
                    .scrollContentBackground(.hidden)
                }
            }
            .background(Theme.bg.ignoresSafeArea())
            .navigationTitle("Чаты")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button("Закрыть") { dismiss() }
                        .foregroundStyle(Theme.pinkSoft)
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        store.newChat()
                        dismiss()
                    } label: {
                        Image(systemName: "plus")
                    }
                    .foregroundStyle(Theme.pinkSoft)
                }
            }
            .toolbarBackground(Theme.bg, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
            .toolbarColorScheme(.dark, for: .navigationBar)
            .alert("Переименовать чат", isPresented: renameBinding) {
                TextField("Название", text: $titleDraft)
                Button("Сохранить") {
                    if let chat = renamingChat {
                        store.renameChat(chat.id, title: titleDraft)
                    }
                    renamingChat = nil
                }
                Button("Отмена", role: .cancel) {
                    renamingChat = nil
                }
            }
        }
        .preferredColorScheme(.dark)
    }

    private func chatRow(_ chat: Chat) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(chat.title)
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(Theme.text)
                    .lineLimit(1)
                Spacer(minLength: 0)
                Text(chat.updatedAt.chatTimestamp)
                    .font(.system(size: 9.5))
                    .foregroundStyle(Theme.muted2)
            }
            Text("\(chat.userMessageCount) сообщений · \(chat.model ?? "—")")
                .font(.system(size: 10))
                .foregroundStyle(Theme.muted2)
                .lineLimit(1)
        }
        .padding(.vertical, 4)
        .contentShape(Rectangle())
    }
}
