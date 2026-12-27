import Foundation

public struct FreeCellState: Codable, Equatable, Sendable {
    public var seed: UInt64
    public var tableau: [[Card]]
    public var freeCells: [Card?]
    public var foundations: [[Card]]
    public var moves: Int
    public var won: Bool
    public var autoMove: Bool
}

public enum FreeCellSource: Equatable, Sendable {
    case tableau(col: Int, index: Int)
    case freeCell(Int)
    case foundation(Int)
}

public enum FreeCellTarget: Equatable, Sendable {
    case tableau(Int)
    case freeCell(Int)
    case foundation(Int)
}

public struct FreeCellMove: Equatable, Sendable {
    public var from: FreeCellSource
    public var to: FreeCellTarget

    public init(from: FreeCellSource, to: FreeCellTarget) {
        self.from = from
        self.to = to
    }
}

public enum FreeCellGame {
    public static func deal(autoMove: Bool, seed: UInt64 = Shuffle.randomSeed()) -> FreeCellState {
        let deck = Shuffle.cards(DeckFactory.standard(), seed: seed).map { card -> Card in
            var next = card
            next.faceUp = true
            return next
        }
        var tableau = Array(repeating: [Card](), count: 8)
        var i = 0
        for col in 0..<8 {
            let count = col < 4 ? 7 : 6
            for _ in 0..<count {
                tableau[col].append(deck[i])
                i += 1
            }
        }
        let state = FreeCellState(
            seed: seed,
            tableau: tableau,
            freeCells: Array(repeating: nil, count: 4),
            foundations: Array(repeating: [], count: 4),
            moves: 0,
            won: false,
            autoMove: autoMove
        )
        return autoMove ? applyAutoMoves(state, countMoves: false) : state
    }

    public static func isWon(_ state: FreeCellState) -> Bool {
        state.foundations.allSatisfy { $0.count == 13 }
    }

    public static func supermoveLimit(_ state: FreeCellState, destCol: Int?) -> Int {
        let emptyCells = state.freeCells.filter { $0 == nil }.count
        let emptyCols = state.tableau.enumerated().filter { col, pile in
            pile.isEmpty && col != destCol
        }.count
        let adjustedEmpty: Int
        if let destCol, state.tableau.indices.contains(destCol), state.tableau[destCol].isEmpty {
            adjustedEmpty = emptyCols
        } else if destCol != nil {
            adjustedEmpty = state.tableau.filter(\.isEmpty).count
        } else {
            adjustedEmpty = state.tableau.filter(\.isEmpty).count
        }
        return (1 + emptyCells) * (1 << adjustedEmpty)
    }

    public static func stack(_ state: FreeCellState, col: Int, index: Int) -> [Card]? {
        guard state.tableau.indices.contains(col) else { return nil }
        let pile = state.tableau[col]
        guard pile.indices.contains(index) else { return nil }
        let cards = Array(pile[index...])
        return CardRules.isAlternatingDescending(cards) ? cards : nil
    }

    public static func canPlaceOnTableau(_ moving: Card, dest: Card?) -> Bool {
        guard let dest else { return true }
        return dest.rank.rawValue == moving.rank.rawValue + 1 && CardRules.oppositeColor(dest.suit, moving.suit)
    }

    public static func canPlaceOnFoundation(_ card: Card, foundation: [Card], suit: Suit) -> Bool {
        guard card.suit == suit else { return false }
        guard let dest = foundation.last else { return card.rank == .ace }
        return card.rank.rawValue == dest.rank.rawValue + 1
    }

    public static func apply(_ state: FreeCellState, move: FreeCellMove) -> FreeCellState? {
        guard !state.won, let moving = cards(in: state, from: move.from), let first = moving.first else { return nil }
        switch move.to {
        case .freeCell(let index):
            guard moving.count == 1, state.freeCells.indices.contains(index), state.freeCells[index] == nil else { return nil }
        case .foundation(let index):
            guard moving.count == 1, state.foundations.indices.contains(index) else { return nil }
            guard canPlaceOnFoundation(first, foundation: state.foundations[index], suit: Suit.allCases[index]) else { return nil }
        case .tableau(let col):
            guard state.tableau.indices.contains(col) else { return nil }
            if case .tableau(let fromCol, _) = move.from, fromCol == col { return nil }
            guard canPlaceOnTableau(first, dest: state.tableau[col].last) else { return nil }
            guard moving.count <= supermoveLimit(state, destCol: col) else { return nil }
        }

        var next = state
        let taken = remove(from: &next, source: move.from)
        switch move.to {
        case .freeCell(let index): next.freeCells[index] = taken[0]
        case .foundation(let index): next.foundations[index].append(taken[0])
        case .tableau(let col): next.tableau[col].append(contentsOf: taken)
        }
        next.moves += 1
        next.won = isWon(next)
        return next
    }

    public static func play(_ state: FreeCellState, move: FreeCellMove) -> FreeCellState? {
        guard let next = apply(state, move: move) else { return nil }
        return applyAutoMoves(next, countMoves: true)
    }

    public static func isSafeFoundationMove(_ state: FreeCellState, card: Card) -> Bool {
        let index = CardRules.foundationIndex(for: card.suit)
        guard canPlaceOnFoundation(card, foundation: state.foundations[index], suit: card.suit) else { return false }
        if card.rank.rawValue <= 2 { return true }
        let opposite: [Suit] = card.suit.isRed ? [.spades, .clubs] : [.hearts, .diamonds]
        return opposite.allSatisfy { suit in
            state.foundations[CardRules.foundationIndex(for: suit)].count >= card.rank.rawValue - 1
        }
    }

    public static func applyAutoMoves(_ state: FreeCellState, countMoves: Bool) -> FreeCellState {
        guard state.autoMove else { return state }
        var current = state
        let startMoves = state.moves
        for _ in 0..<52 {
            guard let next = autoMoveOnce(current) else { break }
            current = next
        }
        if !countMoves { current.moves = startMoves }
        current.won = isWon(current)
        return current
    }

    public static func setAutoMove(_ state: FreeCellState, enabled: Bool) -> FreeCellState {
        var next = state
        next.autoMove = enabled
        return enabled ? applyAutoMoves(next, countMoves: true) : next
    }

    public static func hint(_ state: FreeCellState) -> FreeCellMove? {
        let moves = legalMoves(state)
        if let foundation = moves.first(where: {
            if case .foundation = $0.to { return true }
            return false
        }) {
            return foundation
        }
        return moves.first(where: {
            if case .tableau(let col) = $0.to { return !state.tableau[col].isEmpty }
            return false
        }) ?? moves.first
    }

    public static func bestDestination(_ state: FreeCellState, from: FreeCellSource) -> FreeCellTarget? {
        guard let moving = cards(in: state, from: from), let first = moving.first else { return nil }
        if moving.count == 1 {
            let index = CardRules.foundationIndex(for: first.suit)
            if canPlaceOnFoundation(first, foundation: state.foundations[index], suit: first.suit) {
                return .foundation(index)
            }
        }
        var empty: Int?
        for col in 0..<8 {
            if case .tableau(let fromCol, _) = from, fromCol == col { continue }
            guard canPlaceOnTableau(first, dest: state.tableau[col].last) else { continue }
            guard moving.count <= supermoveLimit(state, destCol: col) else { continue }
            if !state.tableau[col].isEmpty { return .tableau(col) }
            if empty == nil { empty = col }
        }
        if let empty { return .tableau(empty) }
        if moving.count == 1, let cell = state.freeCells.firstIndex(where: { $0 == nil }) {
            if case .freeCell = from { return nil }
            return .freeCell(cell)
        }
        return nil
    }

    public static func legalMoves(_ state: FreeCellState) -> [FreeCellMove] {
        var sources: [FreeCellSource] = []
        for index in 0..<4 {
            if state.freeCells[index] != nil { sources.append(.freeCell(index)) }
        }
        for col in 0..<8 {
            for index in state.tableau[col].indices where stack(state, col: col, index: index) != nil {
                sources.append(.tableau(col: col, index: index))
            }
        }
        var moves: [FreeCellMove] = []
        for source in sources {
            guard let moving = cards(in: state, from: source), let first = moving.first else { continue }
            if moving.count == 1 {
                let foundation = CardRules.foundationIndex(for: first.suit)
                if canPlaceOnFoundation(first, foundation: state.foundations[foundation], suit: first.suit) {
                    moves.append(FreeCellMove(from: source, to: .foundation(foundation)))
                }
                for index in 0..<4 where state.freeCells[index] == nil {
                    moves.append(FreeCellMove(from: source, to: .freeCell(index)))
                }
            }
            for col in 0..<8 {
                if case .tableau(let fromCol, _) = source, fromCol == col { continue }
                guard canPlaceOnTableau(first, dest: state.tableau[col].last) else { continue }
                guard moving.count <= supermoveLimit(state, destCol: col) else { continue }
                moves.append(FreeCellMove(from: source, to: .tableau(col)))
            }
        }
        return moves
    }

    private static func autoMoveOnce(_ state: FreeCellState) -> FreeCellState? {
        for index in 0..<4 {
            if let card = state.freeCells[index], isSafeFoundationMove(state, card: card) {
                return apply(state, move: FreeCellMove(from: .freeCell(index), to: .foundation(CardRules.foundationIndex(for: card.suit))))
            }
        }
        for col in 0..<8 {
            if let card = state.tableau[col].last, isSafeFoundationMove(state, card: card) {
                return apply(state, move: FreeCellMove(
                    from: .tableau(col: col, index: state.tableau[col].count - 1),
                    to: .foundation(CardRules.foundationIndex(for: card.suit))
                ))
            }
        }
        return nil
    }

    private static func cards(in state: FreeCellState, from: FreeCellSource) -> [Card]? {
        switch from {
        case .freeCell(let index):
            guard state.freeCells.indices.contains(index), let card = state.freeCells[index] else { return nil }
            return [card]
        case .foundation(let index):
            guard state.foundations.indices.contains(index) else { return nil }
            return state.foundations[index].last.map { [$0] }
        case .tableau(let col, let index):
            return stack(state, col: col, index: index)
        }
    }

    private static func remove(from state: inout FreeCellState, source: FreeCellSource) -> [Card] {
        switch source {
        case .freeCell(let index):
            let card = state.freeCells[index]!
            state.freeCells[index] = nil
            return [card]
        case .foundation(let index):
            return [state.foundations[index].removeLast()]
        case .tableau(let col, let index):
            let taken = Array(state.tableau[col][index...])
            state.tableau[col].removeSubrange(index...)
            return taken
        }
    }
}
