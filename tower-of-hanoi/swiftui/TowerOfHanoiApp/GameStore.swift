import Foundation
import SwiftUI
import TowerOfHanoiCore

@MainActor
final class GameStore: ObservableObject {
    @Published var state: HanoiState?
    @Published var history: [HanoiState] = []
    @Published var selectedPeg: Int?
    @Published var hint: HintMove?
    @Published var elapsedMs: Int = 0
    @Published var setupOpen = true
    @Published var statsOpen = false
    @Published var winOpen = false
    @Published var draftCount = 5
    @Published var invalidPeg: Int?
    @Published var autoSolving = false
    @Published var autoPaused = false
    @Published var theme: ThemeID = .wood
    @Published var palette: PaletteID = .rainbow
    @Published var soundEnabled = true
    @Published var animateStack = true
    @Published var stats: [Int: RingStats] = [:]
    @Published var statusMessage: String?

    private var timerStarted = false
    private var timer: Timer?
    private var autoTask: Task<Void, Never>?
    private let defaults = UserDefaults.standard

    init() {
        loadSettings()
        loadStats()
        if let saved = loadSave(), !HanoiGame.isWon(saved.state) {
            state = saved.state
            history = saved.history
            elapsedMs = saved.elapsedMs
            timerStarted = saved.started
            setupOpen = false
            draftCount = saved.state.ringCount
            statusMessage = "Round resumed"
        }
        startClock()
    }

    var minMoves: Int {
        let count = state?.ringCount ?? draftCount
        return (try? HanoiRules.optimalMoveCount(count)) ?? 0
    }

    func startRound() {
        stopAuto()
        do {
            state = try HanoiGame.createInitialState(ringCount: draftCount)
        } catch {
            return
        }
        history = []
        selectedPeg = nil
        hint = nil
        elapsedMs = 0
        timerStarted = false
        setupOpen = false
        winOpen = false
        persistSettings()
        persistSave()
    }

    func openSetup() {
        stopAuto()
        setupOpen = true
        winOpen = false
        draftCount = state?.ringCount ?? draftCount
    }

    func restartRound() {
        if let count = state?.ringCount { draftCount = count }
        startRound()
    }

    func undo() {
        guard !setupOpen, let previous = history.popLast() else { return }
        stopAuto()
        state = previous
        selectedPeg = nil
        hint = nil
        winOpen = false
        persistSave()
    }

    func showHint() {
        guard let state, !setupOpen, !HanoiGame.isWon(state) else { return }
        hint = try? HanoiSolver.nextOptimalMove(state)
        if let hint {
            statusMessage = "Hint: move ring \(hint.ring) from Peg \(hint.from + 1) to Peg \(hint.to + 1)"
        }
    }

    func tapPeg(_ peg: Int) {
        guard let current = state, !setupOpen, !HanoiGame.isWon(current) else { return }
        stopAuto()
        if selectedPeg == nil {
            if HanoiGame.topRing(current, peg: peg) == nil {
                flashInvalid(peg)
                return
            }
            selectedPeg = peg
            return
        }
        if selectedPeg == peg {
            selectedPeg = nil
            return
        }
        commitMove(from: selectedPeg!, to: peg)
    }

    func drop(from: Int, to: Int) {
        stopAuto()
        commitMove(from: from, to: to)
    }

    func toggleAuto() {
        guard let state, !setupOpen, !HanoiGame.isWon(state) else { return }
        if !autoSolving {
            autoSolving = true
            autoPaused = false
            selectedPeg = nil
            hint = nil
            runAuto()
            return
        }
        autoPaused.toggle()
        if !autoPaused { runAuto() }
    }

    func setTheme(_ theme: ThemeID) {
        self.theme = theme
        persistSettings()
    }

    func setPalette(_ palette: PaletteID) {
        self.palette = palette
        persistSettings()
    }

    private func commitMove(from: Int, to: Int) {
        guard let current = state else { return }
        let check = HanoiGame.inspectMove(current, from: from, to: to)
        guard check.ok, let next = HanoiGame.applyMove(current, from: from, to: to).state else {
            selectedPeg = nil
            flashInvalid(to)
            return
        }
        history.append(current)
        state = next
        selectedPeg = nil
        hint = nil
        timerStarted = true
        if HanoiGame.isWon(next) {
            finishWin(next)
        }
        persistSave()
    }

    private func finishWin(_ state: HanoiState) {
        let perfect = state.moves == minMoves
        var row = stats[state.ringCount] ?? RingStats()
        row.completed += 1
        row.bestMoves = min(row.bestMoves ?? state.moves, state.moves)
        row.bestTimeMs = min(row.bestTimeMs ?? elapsedMs, elapsedMs)
        if perfect { row.perfectSolves += 1 }
        stats[state.ringCount] = row
        winOpen = true
        persistStats()
        defaults.removeObject(forKey: Keys.save)
    }

    private func flashInvalid(_ peg: Int) {
        invalidPeg = peg
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { [weak self] in
            if self?.invalidPeg == peg { self?.invalidPeg = nil }
        }
    }

    private func runAuto() {
        autoTask?.cancel()
        autoTask = Task { [weak self] in
            while let self, self.autoSolving, !self.autoPaused, let state = self.state, !HanoiGame.isWon(state) {
                guard let move = try? HanoiSolver.nextOptimalMove(state) else { break }
                try? await Task.sleep(nanoseconds: 420_000_000)
                if Task.isCancelled || self.autoPaused { return }
                self.commitMove(from: move.from, to: move.to)
            }
            self?.autoSolving = false
            self?.autoPaused = false
        }
    }

    private func stopAuto() {
        autoSolving = false
        autoPaused = false
        autoTask?.cancel()
        autoTask = nil
    }

    private func startClock() {
        timer = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in
            Task { @MainActor in
                guard let self, self.timerStarted, let state = self.state, !HanoiGame.isWon(state), !self.autoPaused else { return }
                self.elapsedMs += 250
            }
        }
    }

    private func persistSettings() {
        defaults.set(theme.rawValue, forKey: Keys.theme)
        defaults.set(palette.rawValue, forKey: Keys.palette)
        defaults.set(soundEnabled, forKey: Keys.sound)
        defaults.set(animateStack, forKey: Keys.animate)
        defaults.set(draftCount, forKey: Keys.lastCount)
    }

    private func loadSettings() {
        if let raw = defaults.string(forKey: Keys.theme), let value = ThemeID(rawValue: raw) { theme = value }
        if let raw = defaults.string(forKey: Keys.palette), let value = PaletteID(rawValue: raw) { palette = value }
        if defaults.object(forKey: Keys.sound) != nil { soundEnabled = defaults.bool(forKey: Keys.sound) }
        if defaults.object(forKey: Keys.animate) != nil { animateStack = defaults.bool(forKey: Keys.animate) }
        let stored = defaults.integer(forKey: Keys.lastCount)
        if HanoiRules.isValidRingCount(stored) { draftCount = stored }
    }

    private func persistStats() {
        let encoded = Dictionary(uniqueKeysWithValues: stats.map { (String($0.key), $0.value) })
        if let data = try? JSONEncoder().encode(encoded) {
            defaults.set(data, forKey: Keys.stats)
        }
    }

    private func loadStats() {
        var table: [Int: RingStats] = [:]
        for n in HanoiRules.minRings...HanoiRules.maxRings { table[n] = RingStats() }
        if let data = defaults.data(forKey: Keys.stats),
           let decoded = try? JSONDecoder().decode([String: RingStats].self, from: data) {
            for (key, value) in decoded {
                if let n = Int(key) { table[n] = value }
            }
        }
        stats = table
    }

    private func persistSave() {
        guard let state, !HanoiGame.isWon(state), !setupOpen else {
            defaults.removeObject(forKey: Keys.save)
            return
        }
        let blob = SavedRound(state: state, history: history, elapsedMs: elapsedMs, started: timerStarted)
        if let data = try? JSONEncoder().encode(blob) {
            defaults.set(data, forKey: Keys.save)
        }
    }

    private func loadSave() -> SavedRound? {
        guard let data = defaults.data(forKey: Keys.save) else { return nil }
        return try? JSONDecoder().decode(SavedRound.self, from: data)
    }

    private enum Keys {
        static let theme = "hanoi.theme"
        static let palette = "hanoi.palette"
        static let sound = "hanoi.sound"
        static let animate = "hanoi.animate"
        static let lastCount = "hanoi.lastCount"
        static let stats = "hanoi.stats.v1"
        static let save = "hanoi.save.v1"
    }
}
