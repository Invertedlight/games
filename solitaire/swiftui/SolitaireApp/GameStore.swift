import Foundation
import SolitaireCore
import SwiftUI

enum GameKind: String, CaseIterable, Identifiable, Codable {
    case klondike, spider, freecell
    var id: String { rawValue }
    var title: String {
        switch self {
        case .klondike: return "Klondike"
        case .spider: return "Spider"
        case .freecell: return "FreeCell"
        }
    }
}

struct GameStats: Codable, Equatable {
    var played = 0
    var won = 0
    var bestTimeMs: Int?
    var fewestMoves: Int?

    var winRate: Int {
        played == 0 ? 0 : Int((Double(won) / Double(played) * 100).rounded())
    }
}

enum Selection: Equatable {
    case klondike(KlondikeSource)
    case spider(col: Int, index: Int)
    case freecell(FreeCellSource)
}

@MainActor
final class GameStore: ObservableObject {
    @Published var game: GameKind = .klondike
    @Published var klondike: KlondikeState
    @Published var spider: SpiderState
    @Published var freecell: FreeCellState
    @Published var theme: TableTheme = .casino
    @Published var drawCount = 1
    @Published var spiderSuits = 1
    @Published var freecellAutoMove = true
    @Published var selection: Selection?
    @Published var notice: String?
    @Published var elapsedMs = 0
    @Published var stats: [GameKind: GameStats] = [
        .klondike: GameStats(),
        .spider: GameStats(),
        .freecell: GameStats(),
    ]
    @Published var showWin = false

    private var klondikeHistory: [KlondikeState] = []
    private var spiderHistory: [SpiderState] = []
    private var freecellHistory: [FreeCellState] = []
    private var counted = false
    private var wonRecorded = false
    private var timer: Timer?
    private var running = false

    var moves: Int {
        switch game {
        case .klondike: return klondike.moves
        case .spider: return spider.moves
        case .freecell: return freecell.moves
        }
    }

    var canUndo: Bool {
        switch game {
        case .klondike: return !klondikeHistory.isEmpty
        case .spider: return !spiderHistory.isEmpty
        case .freecell: return !freecellHistory.isEmpty
        }
    }

    var isWon: Bool {
        switch game {
        case .klondike: return klondike.won
        case .spider: return spider.won
        case .freecell: return freecell.won
        }
    }

    init() {
        klondike = KlondikeGame.deal(drawCount: 1, seed: 1)
        spider = SpiderGame.deal(suitMode: 1, seed: 1)
        freecell = FreeCellGame.deal(autoMove: true, seed: 1)
        restore()
        startTimer()
    }

    func selectGame(_ next: GameKind) {
        persist()
        game = next
        selection = nil
        notice = nil
        showWin = isWon
        persist()
    }

    func newDeal() {
        recordAbandonedIfNeeded()
        switch game {
        case .klondike:
            klondike = KlondikeGame.deal(drawCount: drawCount)
            klondikeHistory = []
        case .spider:
            spider = SpiderGame.deal(suitMode: spiderSuits)
            spiderHistory = []
        case .freecell:
            freecell = FreeCellGame.deal(autoMove: freecellAutoMove)
            freecellHistory = []
        }
        resetRound()
        persist()
    }

    func restartDeal() {
        switch game {
        case .klondike:
            klondike = KlondikeGame.deal(drawCount: klondike.drawCount, seed: klondike.seed)
            klondikeHistory = []
        case .spider:
            spider = SpiderGame.deal(suitMode: spider.suitMode, seed: spider.seed)
            spiderHistory = []
        case .freecell:
            freecell = FreeCellGame.deal(autoMove: freecell.autoMove, seed: freecell.seed)
            freecellHistory = []
        }
        elapsedMs = 0
        wonRecorded = false
        showWin = false
        selection = nil
        persist()
    }

    func undo() {
        switch game {
        case .klondike:
            guard let previous = klondikeHistory.popLast() else { return }
            klondike = previous
        case .spider:
            guard let previous = spiderHistory.popLast() else { return }
            spider = previous
        case .freecell:
            guard let previous = freecellHistory.popLast() else { return }
            freecell = previous
        }
        showWin = false
        wonRecorded = isWon
        selection = nil
        persist()
    }

    func hint() {
        notice = nil
        switch game {
        case .klondike:
            if let move = KlondikeGame.hint(klondike) {
                selection = .klondike(move.from)
                notice = "Hint: a highlighted card can move."
            } else if !klondike.stock.isEmpty || !klondike.waste.isEmpty {
                notice = "Hint: draw from the stock."
            } else {
                notice = "No hint available."
            }
        case .spider:
            if let move = SpiderGame.hint(spider) {
                selection = .spider(col: move.fromCol, index: move.index)
                notice = "Hint: a highlighted card can move."
            } else if SpiderGame.canDeal(spider) == nil {
                notice = "Hint: deal from the stock."
            } else {
                notice = SpiderGame.canDeal(spider)
            }
        case .freecell:
            if let move = FreeCellGame.hint(freecell) {
                selection = .freecell(move.from)
                notice = "Hint: a highlighted card can move."
            } else {
                notice = "No hint available."
            }
        }
    }

    func tapStock() {
        switch game {
        case .klondike:
            guard let next = KlondikeGame.draw(klondike) else { return }
            klondikeHistory.append(klondike)
            klondike = next
            afterMove()
        case .spider:
            switch SpiderGame.dealStock(spider) {
            case .blocked(let reason):
                notice = reason
            case .dealt(let next):
                spiderHistory.append(spider)
                spider = next
                afterMove()
            }
        case .freecell:
            break
        }
    }

    func tapKlondike(_ source: KlondikeSource) {
        if case .klondike(let selected) = selection, selected != source {
            if tryKlondike(from: selected, toward: source) { return }
        }
        if selection == .klondike(source) {
            autoKlondike(source)
        } else {
            selection = .klondike(source)
        }
    }

    func tapKlondikeTarget(_ target: KlondikeTarget) {
        guard case .klondike(let source) = selection else { return }
        applyKlondike(KlondikeMove(from: source, to: target))
    }

    func doubleTapKlondike(_ source: KlondikeSource) {
        guard let cards = klondikeCards(source), cards.count == 1, let card = cards.first else { return }
        let index = CardRules.foundationIndex(for: card.suit)
        applyKlondike(KlondikeMove(from: source, to: .foundation(index)))
    }

    func autoCompleteKlondike() {
        guard let next = KlondikeGame.autoComplete(klondike) else { return }
        klondikeHistory.append(klondike)
        klondike = next
        afterMove()
    }

    func tapSpider(col: Int, index: Int) {
        if case .spider(let fromCol, let fromIndex) = selection, fromCol != col {
            applySpider(SpiderMove(fromCol: fromCol, index: fromIndex, toCol: col))
            return
        }
        if selection == .spider(col: col, index: index) {
            if let dest = SpiderGame.bestDestination(spider, fromCol: col, index: index) {
                applySpider(SpiderMove(fromCol: col, index: index, toCol: dest))
            }
        } else {
            selection = .spider(col: col, index: index)
        }
    }

    func tapSpiderColumn(_ col: Int) {
        guard case .spider(let fromCol, let index) = selection else { return }
        applySpider(SpiderMove(fromCol: fromCol, index: index, toCol: col))
    }

    func tapFreeCell(_ source: FreeCellSource) {
        if case .freecell(let selected) = selection, selected != source {
            if tryFreeCell(from: selected, toward: source) { return }
        }
        if selection == .freecell(source) {
            if let dest = FreeCellGame.bestDestination(freecell, from: source) {
                applyFreeCell(FreeCellMove(from: source, to: dest))
            }
        } else {
            selection = .freecell(source)
        }
    }

    func tapFreeCellTarget(_ target: FreeCellTarget) {
        guard case .freecell(let source) = selection else { return }
        applyFreeCell(FreeCellMove(from: source, to: target))
    }

    func doubleTapFreeCell(_ source: FreeCellSource) {
        guard let card = freeCellCard(source) else { return }
        applyFreeCell(FreeCellMove(from: source, to: .foundation(CardRules.foundationIndex(for: card.suit))))
    }

    func setDrawCount(_ count: Int) {
        drawCount = count
        game = .klondike
        newDeal()
    }

    func setSpiderSuits(_ count: Int) {
        spiderSuits = count
        game = .spider
        newDeal()
    }

    func toggleAutoMove() {
        freecellAutoMove.toggle()
        freecell = FreeCellGame.setAutoMove(freecell, enabled: freecellAutoMove)
        persist()
    }

    func formattedTime(_ ms: Int) -> String {
        let total = ms / 1000
        return String(format: "%d:%02d", total / 60, total % 60)
    }

    private func autoKlondike(_ source: KlondikeSource) {
        guard let target = KlondikeGame.bestDestination(klondike, from: source) else { return }
        applyKlondike(KlondikeMove(from: source, to: target))
    }

    private func tryKlondike(from: KlondikeSource, toward: KlondikeSource) -> Bool {
        switch toward {
        case .tableau(let col, _):
            return applyKlondike(KlondikeMove(from: from, to: .tableau(col)))
        case .foundation(let index):
            return applyKlondike(KlondikeMove(from: from, to: .foundation(index)))
        case .waste:
            return false
        }
    }

    @discardableResult
    private func applyKlondike(_ move: KlondikeMove) -> Bool {
        guard let next = KlondikeGame.apply(klondike, move: move) else { return false }
        klondikeHistory.append(klondike)
        klondike = next
        afterMove()
        return true
    }

    private func applySpider(_ move: SpiderMove) {
        guard let next = SpiderGame.apply(spider, move: move) else {
            selection = nil
            return
        }
        spiderHistory.append(spider)
        spider = next
        afterMove()
    }

    private func tryFreeCell(from: FreeCellSource, toward: FreeCellSource) -> Bool {
        switch toward {
        case .tableau(let col, _):
            return applyFreeCell(FreeCellMove(from: from, to: .tableau(col)))
        case .freeCell(let index):
            return applyFreeCell(FreeCellMove(from: from, to: .freeCell(index)))
        case .foundation(let index):
            return applyFreeCell(FreeCellMove(from: from, to: .foundation(index)))
        }
    }

    @discardableResult
    private func applyFreeCell(_ move: FreeCellMove) -> Bool {
        guard let next = FreeCellGame.play(freecell, move: move) else { return false }
        freecellHistory.append(freecell)
        freecell = next
        afterMove()
        return true
    }

    private func afterMove() {
        selection = nil
        notice = nil
        if !counted {
            stats[game, default: GameStats()].played += 1
            counted = true
        }
        running = true
        if isWon && !wonRecorded {
            var item = stats[game, default: GameStats()]
            item.won += 1
            item.bestTimeMs = min(item.bestTimeMs ?? elapsedMs, elapsedMs)
            item.fewestMoves = min(item.fewestMoves ?? moves, moves)
            stats[game] = item
            wonRecorded = true
            showWin = true
            running = false
        }
        persist()
    }

    private func resetRound() {
        elapsedMs = 0
        counted = false
        wonRecorded = false
        showWin = false
        selection = nil
        notice = nil
        running = false
    }

    private func recordAbandonedIfNeeded() {
        // A deal is counted when its first move is made.
    }

    private func klondikeCards(_ source: KlondikeSource) -> [Card]? {
        switch source {
        case .waste: return klondike.waste.last.map { [$0] }
        case .foundation(let index): return klondike.foundations[index].last.map { [$0] }
        case .tableau(let col, let index): return KlondikeGame.stack(klondike, col: col, index: index)
        }
    }

    private func freeCellCard(_ source: FreeCellSource) -> Card? {
        switch source {
        case .freeCell(let index): return freecell.freeCells[index]
        case .foundation(let index): return freecell.foundations[index].last
        case .tableau(let col, let index):
            let pile = freecell.tableau[col]
            guard pile.indices.contains(index), index == pile.count - 1 else { return nil }
            return pile[index]
        }
    }

    private func startTimer() {
        timer = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] _ in
            Task { @MainActor in
                guard let self, self.running, !self.isWon else { return }
                self.elapsedMs += 500
            }
        }
    }

    private struct Snapshot: Codable {
        var game: GameKind
        var klondike: KlondikeState
        var spider: SpiderState
        var freecell: FreeCellState
        var theme: TableTheme
        var drawCount: Int
        var spiderSuits: Int
        var freecellAutoMove: Bool
        var stats: [String: GameStats]
        var elapsedMs: Int
    }

    private func persist() {
        let snapshot = Snapshot(
            game: game,
            klondike: klondike,
            spider: spider,
            freecell: freecell,
            theme: theme,
            drawCount: drawCount,
            spiderSuits: spiderSuits,
            freecellAutoMove: freecellAutoMove,
            stats: Dictionary(uniqueKeysWithValues: stats.map { ($0.key.rawValue, $0.value) }),
            elapsedMs: elapsedMs
        )
        if let data = try? JSONEncoder().encode(snapshot) {
            UserDefaults.standard.set(data, forKey: "solitaire.native.v1")
        }
    }

    private func restore() {
        guard let data = UserDefaults.standard.data(forKey: "solitaire.native.v1"),
              let snapshot = try? JSONDecoder().decode(Snapshot.self, from: data) else {
            newDeal()
            counted = false
            stats[.klondike]?.played = 0
            return
        }
        game = snapshot.game
        klondike = snapshot.klondike
        spider = snapshot.spider
        freecell = snapshot.freecell
        theme = snapshot.theme
        drawCount = snapshot.drawCount
        spiderSuits = snapshot.spiderSuits
        freecellAutoMove = snapshot.freecellAutoMove
        elapsedMs = snapshot.elapsedMs
        for (key, value) in snapshot.stats {
            if let kind = GameKind(rawValue: key) { stats[kind] = value }
        }
        counted = moves > 0
        wonRecorded = isWon
        showWin = isWon
    }
}
