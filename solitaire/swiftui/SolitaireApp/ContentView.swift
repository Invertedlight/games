import SolitaireCore
import SwiftUI

struct ContentView: View {
    @StateObject private var store = GameStore()
    @State private var showStats = false
    @State private var showThemes = false

    var body: some View {
        ZStack {
            LinearGradient(colors: [store.theme.felt, store.theme.feltDeep], startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea()
            VStack(spacing: 10) {
                header
                controls
                if let notice = store.notice {
                    Text(notice)
                        .font(.footnote)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(.black.opacity(0.28), in: Capsule())
                }
                BoardView(store: store)
                if store.game == .klondike && KlondikeGame.canAutoComplete(store.klondike) {
                    Button("Auto-complete") { store.autoCompleteKlondike() }
                        .buttonStyle(.borderedProminent)
                        .tint(store.theme.accent)
                }
            }
            .padding(.horizontal, 8)
            .padding(.bottom, 8)
        }
        .foregroundStyle(.white)
        .sheet(isPresented: $showStats) { statsSheet }
        .sheet(isPresented: $showThemes) { themeSheet }
        .alert("You won", isPresented: $store.showWin) {
            Button("New Deal") { store.newDeal() }
            Button("Keep looking", role: .cancel) {}
        } message: {
            Text("\(store.game.title) cleared in \(store.formattedTime(store.elapsedMs)) and \(store.moves) moves.")
        }
    }

    private var header: some View {
        HStack(alignment: .center, spacing: 8) {
            VStack(alignment: .leading, spacing: 2) {
                Text("Solitaire").font(.title2.weight(.semibold))
                Text("Klondike · Spider · FreeCell").font(.caption).foregroundStyle(.white.opacity(0.7))
            }
            Spacer()
            Picker("Game", selection: Binding(get: { store.game }, set: { store.selectGame($0) })) {
                ForEach(GameKind.allCases) { game in
                    Text(game.title).tag(game)
                }
            }
            .pickerStyle(.segmented)
            .frame(maxWidth: 320)
        }
        .padding(.top, 6)
    }

    private var controls: some View {
        VStack(spacing: 8) {
            HStack {
                modeControls
                Spacer()
                Button("Stats") { showStats = true }
                Button("Table") { showThemes = true }
            }
            HStack {
                Button("Undo") { store.undo() }
                    .disabled(!store.canUndo)
                    .keyboardShortcut("z", modifiers: .command)
                Button("Hint") { store.hint() }
                    .keyboardShortcut("h", modifiers: [])
                Button("Restart") { store.restartDeal() }
                Button("New Deal") { store.newDeal() }
                    .keyboardShortcut("n", modifiers: [])
                Spacer()
                Text("Moves \(store.moves)")
                Text(store.formattedTime(store.elapsedMs))
                    .monospacedDigit()
            }
        }
        .buttonStyle(.bordered)
    }

    @ViewBuilder
    private var modeControls: some View {
        switch store.game {
        case .klondike:
            Picker("Draw", selection: Binding(get: { store.drawCount }, set: { store.setDrawCount($0) })) {
                Text("Draw 1").tag(1)
                Text("Draw 3").tag(3)
            }
            .pickerStyle(.segmented)
            .frame(maxWidth: 180)
        case .spider:
            Picker("Suits", selection: Binding(get: { store.spiderSuits }, set: { store.setSpiderSuits($0) })) {
                Text("1 Suit").tag(1)
                Text("2 Suit").tag(2)
                Text("4 Suit").tag(4)
            }
            .pickerStyle(.segmented)
            .frame(maxWidth: 260)
        case .freecell:
            Button(store.freecellAutoMove ? "Safe auto-move on" : "Safe auto-move off") {
                store.toggleAutoMove()
            }
        }
    }

    private var statsSheet: some View {
        NavigationStack {
            List(GameKind.allCases) { game in
                let item = store.stats[game] ?? GameStats()
                VStack(alignment: .leading, spacing: 4) {
                    Text(game.title).font(.headline)
                    Text("Played \(item.played) · Won \(item.won) · Win rate \(item.winRate)%")
                    Text("Best time \(item.bestTimeMs.map(store.formattedTime) ?? "—") · Fewest moves \(item.fewestMoves.map(String.init) ?? "—")")
                        .foregroundStyle(.secondary)
                }
                .padding(.vertical, 4)
            }
            .navigationTitle("Statistics")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Done") { showStats = false }
                }
            }
        }
        #if os(macOS)
        .frame(minWidth: 420, minHeight: 320)
        #endif
    }

    private var themeSheet: some View {
        NavigationStack {
            List(TableTheme.allCases) { theme in
                Button {
                    store.theme = theme
                } label: {
                    HStack {
                        Circle().fill(theme.felt).frame(width: 22, height: 22)
                        Text(theme.title)
                        Spacer()
                        if store.theme == theme { Image(systemName: "checkmark") }
                    }
                }
            }
            .navigationTitle("Table")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Done") { showThemes = false }
                }
            }
        }
        #if os(macOS)
        .frame(minWidth: 360, minHeight: 280)
        #endif
    }
}
