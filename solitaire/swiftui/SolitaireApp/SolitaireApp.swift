import SwiftUI

@main
struct SolitaireApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }
        #if os(macOS)
        .defaultSize(width: 1180, height: 780)
        #endif
    }
}
