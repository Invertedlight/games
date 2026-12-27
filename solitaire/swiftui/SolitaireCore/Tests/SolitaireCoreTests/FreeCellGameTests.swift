import XCTest
@testable import SolitaireCore

final class FreeCellGameTests: XCTestCase {
    func testDealLayout() {
        let state = FreeCellGame.deal(autoMove: false, seed: 5)
        XCTAssertEqual(state.tableau.count, 8)
        for (col, pile) in state.tableau.enumerated() {
            XCTAssertEqual(pile.count, col < 4 ? 7 : 6)
            XCTAssertTrue(pile.allSatisfy(\.faceUp))
        }
        XCTAssertEqual(state.tableau.flatMap { $0 }.count, 52)
    }

    func testTableauAndFreeCellMoves() {
        var state = blank()
        state.tableau[0] = [card(.hearts, .eight)]
        state.tableau[1] = [card(.spades, .seven)]
        state.tableau[2] = [card(.diamonds, .seven)]
        XCTAssertNotNil(FreeCellGame.apply(state, move: FreeCellMove(from: .tableau(col: 1, index: 0), to: .tableau(0))))
        XCTAssertNil(FreeCellGame.apply(state, move: FreeCellMove(from: .tableau(col: 2, index: 0), to: .tableau(0))))

        let parked = FreeCellGame.apply(state, move: FreeCellMove(from: .tableau(col: 1, index: 0), to: .freeCell(0)))
        XCTAssertEqual(parked?.freeCells[0]?.rank, .seven)
        var occupied = parked!
        occupied.tableau[3] = [card(.clubs, .four)]
        XCTAssertNil(FreeCellGame.apply(occupied, move: FreeCellMove(from: .tableau(col: 3, index: 0), to: .freeCell(0))))
    }

    func testSupermoveCapacity() {
        var state = blank()
        for col in 0..<8 { state.tableau[col] = [card(.spades, .king)] }
        XCTAssertEqual(FreeCellGame.supermoveLimit(state, destCol: 0), 5)

        state.freeCells = [card(.hearts, .two), nil, nil, nil]
        XCTAssertEqual(FreeCellGame.supermoveLimit(state, destCol: 0), 4)

        state.tableau[7] = []
        XCTAssertEqual(FreeCellGame.supermoveLimit(state, destCol: 0), 8)
        XCTAssertEqual(FreeCellGame.supermoveLimit(state, destCol: 7), 4)
    }

    func testSupermoveRejectsLongSequence() {
        var state = blank()
        for col in 2..<8 { state.tableau[col] = [card(.clubs, .king)] }
        state.freeCells = [card(.spades, .ace), card(.hearts, .ace), card(.diamonds, .ace), card(.clubs, .two)]
        state.tableau[0] = [card(.clubs, .eight), card(.hearts, .seven), card(.spades, .six)]
        state.tableau[1] = [card(.diamonds, .nine)]
        XCTAssertEqual(FreeCellGame.supermoveLimit(state, destCol: 1), 1)
        XCTAssertNil(FreeCellGame.apply(state, move: FreeCellMove(from: .tableau(col: 0, index: 0), to: .tableau(1))))

        state.freeCells[3] = nil
        XCTAssertEqual(FreeCellGame.supermoveLimit(state, destCol: 1), 2)
        XCTAssertNil(FreeCellGame.apply(state, move: FreeCellMove(from: .tableau(col: 0, index: 0), to: .tableau(1))))
    }

    func testSafeAutoMoveUndoAndWin() {
        var state = blank(autoMove: true)
        state.tableau[0] = [card(.spades, .ace)]
        let moved = FreeCellGame.applyAutoMoves(state, countMoves: false)
        XCTAssertEqual(moved.foundations[0].map(\.rank), [.ace])
        XCTAssertEqual(moved.moves, 0)

        let start = FreeCellGame.deal(autoMove: false, seed: 8)
        let snapshot = start
        let next = FreeCellGame.apply(start, move: FreeCellMove(from: .tableau(col: 0, index: 6), to: .freeCell(0)))
        XCTAssertNotNil(next)
        XCTAssertEqual(start, snapshot)

        state.foundations = Suit.allCases.map { suit in Rank.allCases.map { card(suit, $0) } }
        XCTAssertTrue(FreeCellGame.isWon(state))
    }

    private func blank(autoMove: Bool = false) -> FreeCellState {
        FreeCellState(
            seed: 1,
            tableau: Array(repeating: [], count: 8),
            freeCells: Array(repeating: nil, count: 4),
            foundations: Array(repeating: [], count: 4),
            moves: 0,
            won: false,
            autoMove: autoMove
        )
    }

    private func card(_ suit: Suit, _ rank: Rank) -> Card {
        Card(id: "\(suit.rawValue)-\(rank.rawValue)-\(UUID().uuidString)", suit: suit, rank: rank, faceUp: true)
    }
}
