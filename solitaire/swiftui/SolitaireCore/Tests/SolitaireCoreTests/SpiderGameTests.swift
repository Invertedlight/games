import XCTest
@testable import SolitaireCore

final class SpiderGameTests: XCTestCase {
    func testDealLayout() {
        let state = SpiderGame.deal(suitMode: 1, seed: 11)
        XCTAssertEqual(state.tableau.count, 10)
        for (col, pile) in state.tableau.enumerated() {
            XCTAssertEqual(pile.count, col < 4 ? 6 : 5)
            XCTAssertTrue(pile.last?.faceUp == true)
        }
        XCTAssertEqual(state.stock.count, 50)
    }

    func testSameSuitSequenceMovesAndMixedSuitDoesNot() {
        var state = blank(suitMode: 2)
        state.tableau[0] = [card(.spades, .nine), card(.spades, .eight)]
        state.tableau[1] = [card(.hearts, .ten)]
        XCTAssertNotNil(SpiderGame.apply(state, move: SpiderMove(fromCol: 0, index: 0, toCol: 1)))

        state.tableau[0] = [card(.spades, .nine), card(.hearts, .eight)]
        state.tableau[1] = [card(.clubs, .nine)]
        XCTAssertNil(SpiderGame.apply(state, move: SpiderMove(fromCol: 0, index: 0, toCol: 1)))
        XCTAssertNotNil(SpiderGame.apply(state, move: SpiderMove(fromCol: 0, index: 1, toCol: 1)))
    }

    func testStockRequiresFilledColumns() {
        var state = blank()
        for col in 0..<9 { state.tableau[col] = [card(.spades, .five)] }
        state.stock = (0..<10).map { Card(id: "stock-\($0)", suit: .hearts, rank: .ace, faceUp: false) }
        XCTAssertEqual(SpiderGame.canDeal(state), SpiderGame.emptyColumnNotice)
        if case .blocked(let reason) = SpiderGame.dealStock(state) {
            XCTAssertEqual(reason, SpiderGame.emptyColumnNotice)
        } else {
            XCTFail("Expected a blocked deal")
        }

        state.tableau[9] = [card(.spades, .four)]
        if case .dealt(let next) = SpiderGame.dealStock(state) {
            XCTAssertTrue(next.stock.isEmpty)
            XCTAssertTrue(next.tableau.allSatisfy { $0.count == 2 && $0.last?.faceUp == true })
        } else {
            XCTFail("Expected a stock deal")
        }
    }

    func testKingToAceCompletionAndWin() {
        var state = blank()
        state.tableau[0] = Rank.allCases.reversed().dropLast().map { card(.spades, $0) }
        state.tableau[1] = [card(.spades, .ace)]
        let next = SpiderGame.apply(state, move: SpiderMove(fromCol: 1, index: 0, toCol: 0))
        XCTAssertEqual(next?.foundations.count, 1)
        XCTAssertEqual(next?.foundations.first?.count, 13)
        XCTAssertEqual(next?.tableau[0].count, 0)

        state.foundations = Array(repeating: Rank.allCases.reversed().map { card(.spades, $0) }, count: 8)
        XCTAssertTrue(SpiderGame.isWon(state))
    }

    private func blank(suitMode: Int = 1) -> SpiderState {
        SpiderState(
            suitMode: suitMode,
            seed: 1,
            tableau: Array(repeating: [], count: 10),
            stock: [],
            foundations: [],
            moves: 0,
            won: false
        )
    }

    private func card(_ suit: Suit, _ rank: Rank) -> Card {
        Card(id: "\(suit.rawValue)-\(rank.rawValue)-\(UUID().uuidString)", suit: suit, rank: rank, faceUp: true)
    }
}
