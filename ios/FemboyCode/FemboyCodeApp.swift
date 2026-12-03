import SwiftUI

@main
@MainActor
struct FemboyCodeApp: App {
    @StateObject private var store = AppStore()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(store)
                .preferredColorScheme(.dark)
                .tint(Theme.pink)
        }
    }
}
