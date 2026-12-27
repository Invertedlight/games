import XCTest
@testable import SolitaireCore

final class KlondikeGameTests: XCTestCase {
    func testDealLayout() {
        let state = KlondikeGame.deal(drawCount: 1, seed: 42)
        XCTAssertEqual(state.tableau.count, 7)
        for (col, pile) in state.tableau.enumerated() {
            XCTAssertEqual(pile.count, col + 1)
            XCTAssertTrue(pile.last?.faceUp == true)
            XCTAssertTrue(pile.dropLast().allSatisfy { !$0.faceUp })
        }
        XCTAssertEqual(state.stock.count, 24)
    }

    func testDrawOneAndDrawThree() {
        let one = KlondikeGame.draw(KlondikeGame.deal(drawCount: 1, seed: 7))
        XCTAssertEqual(one?.waste.count, 1)
        XCTAssertEqual(one?.stock.count, 23)

        let three = KlondikeGame.draw(KlondikeGame.deal(drawCount: 3, seed: 7))
        XCTAssertEqual(three?.waste.count, 3)
        XCTAssertEqual(three?.stock.count, 21)
    }

    func testRecycleWaste() {
        var state = blank()
        state.stock = [card(.hearts, .five, faceUp: false), card(.spades, .nine, faceUp: false)]
        state = KlondikeGame.draw(state)!
        state = KlondikeGame.draw(state)!
        XCTAssertTrue(state.stock.isEmpty)
        let recycled = KlondikeGame.draw(state)!
        XCTAssertEqual(recycled.stock.count, 2)
        XCTAssertTrue(recycled.waste.isEmpty)
        XCTAssertTrue(recycled.stock.allSatisfy { !$0.faceUp })
    }

    func testValidAndInvalidTableauMoves() {
        var state = blank()
        state.tableau[0] = [card(.hearts, .seven)]
        state.tableau[1] = [card(.spades, .six)]
        state.tableau[2] = [card(.diamonds, .six)]
        XCTAssertNotNil(KlondikeGame.apply(state, move: KlondikeMove(from: .tableau(col: 1, index: 0), to: .tableau(0))))
        XCTAssertNil(KlondikeGame.apply(state, move: KlondikeMove(from: .tableau(col: 2, index: 0), to: .tableau(0))))
    }

    func testOnlyKingOnEmptyColumn() {
        var state = blank()
        state.tableau[0] = [card(.clubs, .king)]
        state.tableau[1] = [card(.hearts, .queen)]
        XCTAssertNotNil(KlondikeGame.apply(state, move: KlondikeMove(from: .tableau(col: 0, index: 0), to: .tableau(2))))
        XCTAssertNil(KlondikeGame.apply(state, move: KlondikeMove(from: .tableau(col: 1, index: 0), to: .tableau(2))))
    }

    func testFoundationAndWin() {
        var state = blank()
        state.waste = [card(.hearts, .ace)]
        let next = KlondikeGame.apply(state, move: KlondikeMove(from: .waste, to: .foundation(1)))
        XCTAssertEqual(next?.foundations[1].count, 1)

        state.foundations = Suit.allCases.map { suit in
            Rank.allCases.map { card(suit, $0) }
        }
        XCTAssertTrue(KlondikeGame.isWon(state))
        state.foundations[3].removeLast()
        XCTAssertFalse(KlondikeGame.isWon(state))
    }

    func testUndoSnapshotAndAutoCompleteGate() {
        let start = KlondikeGame.deal(drawCount: 1, seed: 99)
        let drawn = KlondikeGame.draw(start)!
        XCTAssertEqual(start.waste.count, 0)
        XCTAssertEqual(drawn.waste.count, 1)

        var ready = blank()
        ready.tableau[0] = [card(.spades, .ace)]
        XCTAssertTrue(KlondikeGame.canAutoComplete(ready))
        ready.stock = [card(.hearts, .two, faceUp: false)]
        XCTAssertFalse(KlondikeGame.canAutoComplete(ready))
    }

    private func blank() -> KlondikeState {
        KlondikeState(
            drawCount: 1,
            seed: 1,
            tableau: Array(repeating: [], count: 7),
            foundations: Array(repeating: [], count: 4),
            stock: [],
            waste: [],
            moves: 0,
            won: false
        )
    }

    private func card(_ suit: Suit, _ rank: Rank, faceUp: Bool = true) -> Card {
        Card(id: "\(suit.rawValue)-\(rank.rawValue)-\(faceUp)", suit: suit, rank: rank, faceUp: faceUp)
    }
}
