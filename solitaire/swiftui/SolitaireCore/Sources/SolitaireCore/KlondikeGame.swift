import Foundation

public struct KlondikeState: Codable, Equatable, Sendable {
    public var drawCount: Int
    public var seed: UInt64
    public var tableau: [[Card]]
    public var foundations: [[Card]]
    public var stock: [Card]
    public var waste: [Card]
    public var moves: Int
    public var won: Bool

    public init(
        drawCount: Int,
        seed: UInt64,
        tableau: [[Card]],
        foundations: [[Card]],
        stock: [Card],
        waste: [Card],
        moves: Int,
        won: Bool
    ) {
        self.drawCount = drawCount
        self.seed = seed
        self.tableau = tableau
        self.foundations = foundations
        self.stock = stock
        self.waste = waste
        self.moves = moves
        self.won = won
    }
}

public enum KlondikeSource: Equatable, Sendable {
    case waste
    case tableau(col: Int, index: Int)
    case foundation(Int)
}

public enum KlondikeTarget: Equatable, Sendable {
    case tableau(Int)
    case foundation(Int)
}

public struct KlondikeMove: Equatable, Sendable {
    public var from: KlondikeSource
    public var to: KlondikeTarget

    public init(from: KlondikeSource, to: KlondikeTarget) {
        self.from = from
        self.to = to
    }
}

public enum KlondikeGame {
    public static func deal(drawCount: Int, seed: UInt64 = Shuffle.randomSeed()) -> KlondikeState {
        var deck = Shuffle.cards(DeckFactory.standard(), seed: seed)
        var tableau = Array(repeating: [Card](), count: 7)
        for col in 0..<7 {
            for i in 0...col {
                var card = deck.removeLast()
                card.faceUp = i == col
                tableau[col].append(card)
            }
        }
        return KlondikeState(
            drawCount: drawCount == 3 ? 3 : 1,
            seed: seed,
            tableau: tableau,
            foundations: Array(repeating: [], count: 4),
            stock: deck.map { card in
                var next = card
                next.faceUp = false
                return next
            },
            waste: [],
            moves: 0,
            won: false
        )
    }

    public static func isWon(_ state: KlondikeState) -> Bool {
        state.foundations.allSatisfy { $0.count == 13 }
    }

    public static func canPlaceOnTableau(_ moving: Card, dest: Card?) -> Bool {
        guard moving.faceUp else { return false }
        guard let dest else { return moving.rank == .king }
        return dest.faceUp && dest.rank.rawValue == moving.rank.rawValue + 1 && CardRules.oppositeColor(dest.suit, moving.suit)
    }

    public static func canPlaceOnFoundation(_ card: Card, foundation: [Card], suit: Suit) -> Bool {
        guard card.faceUp, card.suit == suit else { return false }
        guard let dest = foundation.last else { return card.rank == .ace }
        return dest.suit == card.suit && card.rank.rawValue == dest.rank.rawValue + 1
    }

    public static func stack(_ state: KlondikeState, col: Int, index: Int) -> [Card]? {
        guard state.tableau.indices.contains(col) else { return nil }
        let pile = state.tableau[col]
        guard pile.indices.contains(index) else { return nil }
        let cards = Array(pile[index...])
        return CardRules.isAlternatingDescending(cards) ? cards : nil
    }

    public static func draw(_ state: KlondikeState) -> KlondikeState? {
        guard !state.won else { return nil }
        var next = state
        if next.stock.isEmpty {
            guard !next.waste.isEmpty else { return nil }
            next.stock = next.waste.reversed().map { card in
                var flipped = card
                flipped.faceUp = false
                return flipped
            }
            next.waste = []
            next.moves += 1
            return next
        }
        let count = min(next.drawCount, next.stock.count)
        for _ in 0..<count {
            var card = next.stock.removeLast()
            card.faceUp = true
            next.waste.append(card)
        }
        next.moves += 1
        return next
    }

    public static func apply(_ state: KlondikeState, move: KlondikeMove) -> KlondikeState? {
        guard !state.won, let moving = cards(in: state, from: move.from), let first = moving.first else { return nil }
        switch move.to {
        case .foundation(let index):
            guard moving.count == 1, state.foundations.indices.contains(index) else { return nil }
            guard canPlaceOnFoundation(first, foundation: state.foundations[index], suit: Suit.allCases[index]) else { return nil }
        case .tableau(let col):
            guard state.tableau.indices.contains(col) else { return nil }
            if case .tableau(let fromCol, _) = move.from, fromCol == col { return nil }
            guard canPlaceOnTableau(first, dest: state.tableau[col].last) else { return nil }
        }

        var next = state
        let taken = remove(from: &next, source: move.from, count: moving.count)
        switch move.to {
        case .foundation(let index):
            next.foundations[index].append(taken[0])
        case .tableau(let col):
            next.tableau[col].append(contentsOf: taken)
        }
        next.moves += 1
        next.won = isWon(next)
        return next
    }

    public static func canAutoComplete(_ state: KlondikeState) -> Bool {
        !state.won
            && state.stock.isEmpty
            && state.waste.isEmpty
            && state.tableau.allSatisfy { $0.allSatisfy(\.faceUp) }
    }

    public static func autoComplete(_ state: KlondikeState) -> KlondikeState? {
        guard canAutoComplete(state) else { return nil }
        var current = state
        for _ in 0..<60 {
            var stepped = false
            for col in 0..<7 {
                guard let card = current.tableau[col].last else { continue }
                let foundation = CardRules.foundationIndex(for: card.suit)
                if canPlaceOnFoundation(card, foundation: current.foundations[foundation], suit: card.suit),
                   let next = apply(current, move: KlondikeMove(
                    from: .tableau(col: col, index: current.tableau[col].count - 1),
                    to: .foundation(foundation)
                   )) {
                    current = next
                    stepped = true
                    break
                }
            }
            if !stepped { break }
            if current.won { return current }
        }
        return current == state ? nil : current
    }

    public static func hint(_ state: KlondikeState) -> KlondikeMove? {
        let moves = legalMoves(state)
        if let foundation = moves.first(where: {
            if case .foundation = $0.to { return true }
            return false
        }) {
            return foundation
        }
        if let revealing = moves.first(where: { move in
            guard case .tableau(let col, let index) = move.from, case .tableau = move.to else { return false }
            return index > 0 && !state.tableau[col][index - 1].faceUp
        }) {
            return revealing
        }
        return moves.first
    }

    public static func bestDestination(_ state: KlondikeState, from: KlondikeSource) -> KlondikeTarget? {
        guard let moving = cards(in: state, from: from), let first = moving.first else { return nil }
        if moving.count == 1 {
            let index = CardRules.foundationIndex(for: first.suit)
            if canPlaceOnFoundation(first, foundation: state.foundations[index], suit: first.suit) {
                return .foundation(index)
            }
        }
        var empty: Int?
        for col in 0..<7 {
            if case .tableau(let fromCol, _) = from, fromCol == col { continue }
            guard canPlaceOnTableau(first, dest: state.tableau[col].last) else { continue }
            if state.tableau[col].last != nil { return .tableau(col) }
            if empty == nil { empty = col }
        }
        if empty != nil, case .tableau(_, let index) = from, index == 0 { return nil }
        if let empty { return .tableau(empty) }
        return nil
    }

    public static func legalMoves(_ state: KlondikeState) -> [KlondikeMove] {
        var sources: [KlondikeSource] = []
        if !state.waste.isEmpty { sources.append(.waste) }
        for col in 0..<7 {
            for index in state.tableau[col].indices where stack(state, col: col, index: index) != nil {
                sources.append(.tableau(col: col, index: index))
            }
        }
        var moves: [KlondikeMove] = []
        for source in sources {
            guard let moving = cards(in: state, from: source), let first = moving.first else { continue }
            if moving.count == 1 {
                let foundation = CardRules.foundationIndex(for: first.suit)
                if canPlaceOnFoundation(first, foundation: state.foundations[foundation], suit: first.suit) {
                    moves.append(KlondikeMove(from: source, to: .foundation(foundation)))
                }
            }
            for col in 0..<7 where canPlaceOnTableau(first, dest: state.tableau[col].last) {
                if case .tableau(let fromCol, _) = source, fromCol == col { continue }
                moves.append(KlondikeMove(from: source, to: .tableau(col)))
            }
        }
        return moves
    }

    private static func cards(in state: KlondikeState, from: KlondikeSource) -> [Card]? {
        switch from {
        case .waste:
            return state.waste.last.map { [$0] }
        case .foundation(let index):
            guard state.foundations.indices.contains(index) else { return nil }
            return state.foundations[index].last.map { [$0] }
        case .tableau(let col, let index):
            return stack(state, col: col, index: index)
        }
    }

    private static func remove(from state: inout KlondikeState, source: KlondikeSource, count: Int) -> [Card] {
        switch source {
        case .waste:
            return [state.waste.removeLast()]
        case .foundation(let index):
            return [state.foundations[index].removeLast()]
        case .tableau(let col, let index):
            let taken = Array(state.tableau[col][index...])
            state.tableau[col].removeSubrange(index...)
            if var top = state.tableau[col].last, !top.faceUp {
                top.faceUp = true
                state.tableau[col][state.tableau[col].count - 1] = top
            }
            _ = count
            return taken
        }
    }
}
