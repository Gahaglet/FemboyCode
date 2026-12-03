import Foundation

extension Date {
    private static let timeFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "ru_RU")
        formatter.dateFormat = "HH:mm"
        return formatter
    }()

    private static let shortDateFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "ru_RU")
        formatter.dateFormat = "d MMM"
        return formatter
    }()

    var chatTimestamp: String {
        if Calendar.current.isDateInToday(self) {
            return Date.timeFormatter.string(from: self)
        }
        if Calendar.current.isDateInYesterday(self) {
            return "вчера"
        }
        return Date.shortDateFormatter.string(from: self)
    }
}

enum ChatTitle {
    static func make(from text: String) -> String {
        let firstLine = text.split(separator: "\n", omittingEmptySubsequences: false).first.map(String.init) ?? text
        let trimmed = firstLine.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return "Новый чат" }
        if trimmed.count <= 52 { return trimmed }
        return String(trimmed.prefix(52)) + "…"
    }
}
