import Foundation
import SwiftUI

enum Theme {
    static let bg = Color(hex: "#0e090d")
    static let panel = Color(hex: "#191017")
    static let panel2 = Color(hex: "#22151f")
    static let border = Color.white.opacity(0.08)
    static let text = Color(hex: "#f8eef5")
    static let textSoft = Color(hex: "#d9c4d3")
    static let muted = Color(hex: "#a48a9c")
    static let muted2 = Color(hex: "#7d6577")
    static let pink = Color(hex: "#ff6fb5")
    static let pinkSoft = Color(hex: "#ffa6d2")
    static let purple = Color(hex: "#b478ff")
    static let success = Color(hex: "#67e8a5")
    static let warning = Color(hex: "#ffcf70")
    static let danger = Color(hex: "#ff7d92")

    static let pinkGradient = LinearGradient(
        colors: [Color(hex: "#ff80bd"), Color(hex: "#ea5ea7")],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )

    static let titleGradient = LinearGradient(
        colors: [.white, Color(hex: "#ffb3d8"), Color(hex: "#d8b0ff")],
        startPoint: .leading,
        endPoint: .trailing
    )

    static let accentGradient = LinearGradient(
        colors: [Color(hex: "#ff7ab8"), Color(hex: "#c86bff")],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )
}

extension Color {
    init(hex: String) {
        let cleaned = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var value: UInt64 = 0
        Scanner(string: cleaned).scanHexInt64(&value)
        let red: Double
        let green: Double
        let blue: Double
        let alpha: Double
        switch cleaned.count {
        case 3:
            red = Double((value >> 8) & 0xF) / 15
            green = Double((value >> 4) & 0xF) / 15
            blue = Double(value & 0xF) / 15
            alpha = 1
        case 6:
            red = Double((value >> 16) & 0xFF) / 255
            green = Double((value >> 8) & 0xFF) / 255
            blue = Double(value & 0xFF) / 255
            alpha = 1
        case 8:
            red = Double((value >> 24) & 0xFF) / 255
            green = Double((value >> 16) & 0xFF) / 255
            blue = Double((value >> 8) & 0xFF) / 255
            alpha = Double(value & 0xFF) / 255
        default:
            red = 1
            green = 1
            blue = 1
            alpha = 1
        }
        self.init(.sRGB, red: red, green: green, blue: blue, opacity: alpha)
    }
}

extension View {
    func card() -> some View {
        self
            .padding(14)
            .background(Theme.panel.opacity(0.82))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(Theme.border, lineWidth: 1)
            )
    }
}
