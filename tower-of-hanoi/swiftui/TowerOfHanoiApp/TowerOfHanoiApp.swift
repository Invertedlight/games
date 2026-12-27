import SwiftUI

@main
struct TowerOfHanoiApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }
        #if os(macOS)
        .defaultSize(width: 1080, height: 760)
        .commands {
            CommandGroup(replacing: .undoRedo) {
                Button("Undo") {
                    NotificationCenter.default.post(name: .hanoiUndo, object: nil)
                }
                .keyboardShortcut("z", modifiers: .command)
            }
            CommandMenu("Round") {
                Button("Hint") {
                    NotificationCenter.default.post(name: .hanoiHint, object: nil)
                }
                .keyboardShortcut("h", modifiers: [])
                Button("Restart Round") {
                    NotificationCenter.default.post(name: .hanoiRestart, object: nil)
                }
                .keyboardShortcut("r", modifiers: [])
                Button("New Round") {
                    NotificationCenter.default.post(name: .hanoiNewRound, object: nil)
                }
                .keyboardShortcut("n", modifiers: [])
            }
        }
        #endif
    }
}

extension Notification.Name {
    static let hanoiUndo = Notification.Name("hanoi.undo")
    static let hanoiHint = Notification.Name("hanoi.hint")
    static let hanoiRestart = Notification.Name("hanoi.restart")
    static let hanoiNewRound = Notification.Name("hanoi.newRound")
    static let hanoiPeg = Notification.Name("hanoi.peg")
}
