import Foundation

public struct SpiderState: Codable, Equatable, Sendable {
    public var suitMode: Int
    public var seed: UInt64
    public var tableau: [[Card]]
    public var stock: [Card]
    public var foundations: [[Card]]
    public var moves: Int
    public var won: Bool
}

public struct SpiderMove: Equatable, Sendable {
    public var fromCol: Int
    public var index: Int
    public var toCol: Int

    public init(fromCol: Int, index: Int, toCol: Int) {
        self.fromCol = fromCol
        self.index = index
        self.toCol = toCol
    }
}

public enum SpiderDealResult: Equatable, Sendable {
    case dealt(SpiderState)
    case blocked(String)
}

public enum SpiderGame {
    public static let emptyColumnNotice = "Fill every empty column before dealing from the stock."

    public static func deal(suitMode: Int, seed: UInt64 = Shuffle.randomSeed()) -> SpiderState {
        let mode = [1, 2, 4].contains(suitMode) ? suitMode : 1
        var deck = Shuffle.cards(DeckFactory.spider(suitMode: mode), seed: seed)
        var tableau = Array(repeating: [Card](), count: 10)
        for col in 0..<10 {
            let count = col < 4 ? 6 : 5
            for i in 0..<count {
                var card = deck.removeLast()
                card.faceUp = i == count - 1
                tableau[col].append(card)
            }
        }
        return SpiderState(
            suitMode: mode,
            seed: seed,
            tableau: tableau,
            stock: deck.map { card in
                var next = card
                next.faceUp = false
                return next
            },
            foundations: [],
            moves: 0,
            won: false
        )
    }

    public static func isWon(_ state: SpiderState) -> Bool {
        state.foundations.count == 8
    }

    public static func stack(_ state: SpiderState, col: Int, index: Int) -> [Card]? {
        guard state.tableau.indices.contains(col) else { return nil }
        let pile = state.tableau[col]
        guard pile.indices.contains(index) else { return nil }
        let cards = Array(pile[index...])
        return CardRules.isSameSuitDescending(cards) ? cards : nil
    }

    public static func canPlace(_ moving: Card, dest: Card?) -> Bool {
        guard moving.faceUp else { return false }
        guard let dest else { return true }
        return dest.faceUp && dest.rank.rawValue == moving.rank.rawValue + 1
    }

    public static func apply(_ state: SpiderState, move: SpiderMove) -> SpiderState? {
        guard !state.won, move.fromCol != move.toCol else { return nil }
        guard let moving = stack(state, col: move.fromCol, index: move.index), let first = moving.first else { return nil }
        guard state.tableau.indices.contains(move.toCol), canPlace(first, dest: state.tableau[move.toCol].last) else { return nil }
        var next = state
        let taken = Array(next.tableau[move.fromCol][move.index...])
        next.tableau[move.fromCol].removeSubrange(move.index...)
        flipTop(&next.tableau[move.fromCol])
        next.tableau[move.toCol].append(contentsOf: taken)
        next.moves += 1
        return collectRuns(next)
    }

    public static func canDeal(_ state: SpiderState) -> String? {
        if state.won { return "This deal is already won." }
        if state.stock.count < 10 { return "The stock is empty." }
        if state.tableau.contains(where: \.isEmpty) { return emptyColumnNotice }
        return nil
    }

    public static func dealStock(_ state: SpiderState) -> SpiderDealResult {
        if let reason = canDeal(state) { return .blocked(reason) }
        var next = state
        for col in 0..<10 {
            var card = next.stock.removeLast()
            card.faceUp = true
            next.tableau[col].append(card)
        }
        next.moves += 1
        return .dealt(collectRuns(next))
    }

    public static func collectRuns(_ state: SpiderState) -> SpiderState {
        var next = state
        var moved = true
        while moved {
            moved = false
            for col in 0..<10 where isCompletedRun(next.tableau[col]) {
                let run = Array(next.tableau[col].suffix(13))
                next.tableau[col].removeLast(13)
                next.foundations.append(run)
                flipTop(&next.tableau[col])
                moved = true
            }
        }
        next.won = isWon(next)
        return next
    }

    public static func hint(_ state: SpiderState) -> SpiderMove? {
        let moves = legalMoves(state)
        if let completing = moves.first(where: { move in
            guard let next = apply(state, move: move) else { return false }
            return next.foundations.count > state.foundations.count
        }) {
            return completing
        }
        if let sameSuit = moves.first(where: { move in
            guard let dest = state.tableau[move.toCol].last else { return false }
            return dest.suit == state.tableau[move.fromCol][move.index].suit
        }) {
            return sameSuit
        }
        return moves.first
    }

    public static func bestDestination(_ state: SpiderState, fromCol: Int, index: Int) -> Int? {
        guard let moving = stack(state, col: fromCol, index: index), let first = moving.first else { return nil }
        var empty: Int?
        var any: Int?
        for col in 0..<10 where col != fromCol {
            guard canPlace(first, dest: state.tableau[col].last) else { continue }
            if let dest = state.tableau[col].last, dest.suit == first.suit { return col }
            if state.tableau[col].last != nil, any == nil { any = col }
            if state.tableau[col].isEmpty, empty == nil { empty = col }
        }
        return any ?? empty
    }

    public static func legalMoves(_ state: SpiderState) -> [SpiderMove] {
        var moves: [SpiderMove] = []
        for fromCol in 0..<10 {
            for index in state.tableau[fromCol].indices where stack(state, col: fromCol, index: index) != nil {
                guard let first = stack(state, col: fromCol, index: index)?.first else { continue }
                for toCol in 0..<10 where toCol != fromCol && canPlace(first, dest: state.tableau[toCol].last) {
                    moves.append(SpiderMove(fromCol: fromCol, index: index, toCol: toCol))
                }
            }
        }
        return moves
    }

    private static func isCompletedRun(_ pile: [Card]) -> Bool {
        guard pile.count >= 13 else { return false }
        let run = Array(pile.suffix(13))
        return CardRules.isSameSuitDescending(run) && run.first?.rank == .king && run.last?.rank == .ace
    }

    private static func flipTop(_ pile: inout [Card]) {
        guard var top = pile.last, !top.faceUp else { return }
        top.faceUp = true
        pile[pile.count - 1] = top
    }
}
