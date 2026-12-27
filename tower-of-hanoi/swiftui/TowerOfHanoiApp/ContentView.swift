import SwiftUI
import TowerOfHanoiCore
#if os(macOS)
import AppKit
#endif

struct ContentView: View {
    @StateObject private var store = GameStore()

    var body: some View {
        ZStack {
            store.theme.background.ignoresSafeArea()
            VStack(spacing: 10) {
                header
                hud
                BoardView(store: store)
                toolbar
            }
            .padding()
            if store.setupOpen { setupSheet }
            if store.statsOpen { statsSheet }
            if store.winOpen { winSheet }
        }
        .preferredColorScheme(.dark)
        .onReceive(NotificationCenter.default.publisher(for: .hanoiUndo)) { _ in store.undo() }
        .onReceive(NotificationCenter.default.publisher(for: .hanoiHint)) { _ in store.showHint() }
        .onReceive(NotificationCenter.default.publisher(for: .hanoiRestart)) { _ in store.restartRound() }
        .onReceive(NotificationCenter.default.publisher(for: .hanoiNewRound)) { _ in store.openSetup() }
        #if os(macOS)
        .onAppear { NSApp.keyWindow?.makeFirstResponder(nil) }
        .background(KeyCatcher(store: store))
        #endif
    }

    private var header: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text("Tower of Hanoi").font(.title2.bold())
                Text("Move the tower to Peg 3. A larger ring never sits on a smaller one.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Spacer()
            Button("Stats") { store.statsOpen = true }
            Button("New Round") { store.openSetup() }
        }
        .padding(12)
        .background(store.theme.panel.opacity(0.86))
        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private var hud: some View {
        HStack {
            hudChip("Moves", "\(store.state?.moves ?? 0) / Min: \(store.minMoves)")
            hudChip("Time", formatTime(store.elapsedMs))
            hudChip("Rings", "\(store.state?.ringCount ?? store.draftCount)")
            hudChip("Best", store.stats[store.state?.ringCount ?? store.draftCount]?.bestMoves.map(String.init) ?? "—")
        }
        .padding(10)
        .background(store.theme.panel.opacity(0.86))
        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private func hudChip(_ title: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title.uppercased()).font(.caption2).foregroundStyle(.secondary)
            Text(value).font(.headline.monospacedDigit())
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var toolbar: some View {
        HStack {
            Button("Undo") { store.undo() }.disabled(store.history.isEmpty)
            Button("Hint") { store.showHint() }
            Button(store.autoSolving ? (store.autoPaused ? "Resume" : "Pause") : "Auto-Solve") { store.toggleAuto() }
            Button("Restart") { store.restartRound() }
        }
        .buttonStyle(.bordered)
        .padding(8)
        .background(store.theme.panel.opacity(0.86))
        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private var setupSheet: some View {
        sheet {
            Text("Create the rings").font(.title2.bold())
            Text("Choose 3 to 10 rings. The optimal minimum is 2ⁿ − 1 moves.")
                .foregroundStyle(.secondary)
            HStack {
                Button("−") { store.draftCount = max(HanoiRules.minRings, store.draftCount - 1) }
                VStack {
                    Text("\(store.draftCount)").font(.largeTitle.bold())
                    Text("Min: \(store.minMoves) moves").foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity)
                Button("+") { store.draftCount = min(HanoiRules.maxRings, store.draftCount + 1) }
            }
            ScrollView(.horizontal, showsIndicators: false) {
                HStack {
                    ForEach(HanoiRules.minRings...HanoiRules.maxRings, id: \.self) { n in
                        Button("\(n) · \((1 << n) - 1)") { store.draftCount = n }
                            .buttonStyle(.borderedProminent)
                            .tint(n == store.draftCount ? store.theme.accent : .gray.opacity(0.4))
                    }
                }
            }
            Picker("Palette", selection: Binding(get: { store.palette }, set: { store.setPalette($0) })) {
                ForEach(PaletteID.allCases) { Text($0.label).tag($0) }
            }
            .pickerStyle(.segmented)
            Picker("Theme", selection: Binding(get: { store.theme }, set: { store.setTheme($0) })) {
                ForEach(ThemeID.allCases) { Text($0.label).tag($0) }
            }
            Toggle("Stack rings onto Peg 1", isOn: $store.animateStack)
            Toggle("Sound effects", isOn: $store.soundEnabled)
            Button("Start Round") { store.startRound() }
                .buttonStyle(.borderedProminent)
                .tint(store.theme.accent)
        }
    }

    private var statsSheet: some View {
        sheet {
            Text("Per-ring statistics").font(.title2.bold())
            ForEach(HanoiRules.minRings...HanoiRules.maxRings, id: \.self) { n in
                let row = store.stats[n] ?? RingStats()
                HStack {
                    Text("\(n) rings")
                    Spacer()
                    Text("Won \(row.completed)")
                    Text("Best \(row.bestMoves.map(String.init) ?? "—")")
                    if row.perfectSolves > 0 {
                        Text("Perfect ×\(row.perfectSolves)").foregroundStyle(.green)
                    }
                }
                .font(.subheadline)
            }
            Button("Close") { store.statsOpen = false }
        }
    }

    private var winSheet: some View {
        sheet {
            Text("Tower complete").font(.title2.bold())
            Text("All \(store.state?.ringCount ?? 0) rings are stacked on Peg 3.")
            Text("Moves: \(store.state?.moves ?? 0) / Min: \(store.minMoves)")
            Text("Time: \(formatTime(store.elapsedMs))")
            if store.state?.moves == store.minMoves {
                Text("Perfect solve — you matched the minimum.").foregroundStyle(.green)
            }
            HStack {
                Button("Play again") { store.restartRound() }
                Button("New Round") { store.openSetup() }
                    .buttonStyle(.borderedProminent)
            }
        }
    }

    private func sheet<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        ZStack {
            Color.black.opacity(0.5).ignoresSafeArea()
            VStack(alignment: .leading, spacing: 12, content: content)
                .padding(18)
                .frame(maxWidth: 520)
                .background(store.theme.panel)
                .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
                .padding()
        }
    }

    private func formatTime(_ ms: Int) -> String {
        let total = max(0, ms / 1000)
        return String(format: "%02d:%02d", total / 60, total % 60)
    }
}

#if os(macOS)
import AppKit

private struct KeyCatcher: NSViewRepresentable {
    @ObservedObject var store: GameStore

    func makeNSView(context: Context) -> KeyView {
        let view = KeyView()
        view.store = store
        DispatchQueue.main.async { view.window?.makeFirstResponder(view) }
        return view
    }

    func updateNSView(_ nsView: KeyView, context: Context) {
        nsView.store = store
    }

    final class KeyView: NSView {
        var store: GameStore?
        override var acceptsFirstResponder: Bool { true }
        override func keyDown(with event: NSEvent) {
            guard let store else { return }
            switch event.charactersIgnoringModifiers {
            case "1": store.tapPeg(0)
            case "2": store.tapPeg(1)
            case "3": store.tapPeg(2)
            case "h": store.showHint()
            case "r": store.restartRound()
            case "n": store.openSetup()
            default: super.keyDown(with: event)
            }
        }
    }
}
#endif
