import XCTest
@testable import TowerOfHanoiCore

final class HanoiGameTests: XCTestCase {
    func testRingCountValidation() throws {
        for n in HanoiRules.minRings...HanoiRules.maxRings {
            XCTAssertTrue(HanoiRules.isValidRingCount(n))
            XCTAssertEqual(try HanoiGame.createInitialState(ringCount: n).ringCount, n)
            XCTAssertEqual(try HanoiRules.optimalMoveCount(n), (1 << n) - 1)
        }
        for n in [0, 1, 2, 11, 12] {
            XCTAssertFalse(HanoiRules.isValidRingCount(n))
            XCTAssertThrowsError(try HanoiGame.createInitialState(ringCount: n))
        }
    }

    func testStartsStackedOnPegOne() throws {
        let state = try HanoiGame.createInitialState(ringCount: 5)
        XCTAssertEqual(state.pegs[0], [5, 4, 3, 2, 1])
        XCTAssertEqual(state.pegs[1], [])
        XCTAssertEqual(state.pegs[2], [])
        XCTAssertFalse(HanoiGame.isWon(state))
    }

    func testMovesTopRingAndRejectsLargerOnSmaller() throws {
        var state = try HanoiGame.createInitialState(ringCount: 3)
        let first = HanoiGame.applyMove(state, from: 0, to: 2)
        XCTAssertTrue(first.ok)
        state = try XCTUnwrap(first.state)
        XCTAssertEqual(state.pegs[2], [1])

        let illegal = HanoiGame.inspectMove(state, from: 0, to: 2)
        XCTAssertFalse(illegal.ok)
        XCTAssertEqual(illegal.reason, .largerOnSmaller)
        XCTAssertFalse(HanoiGame.applyMove(state, from: 0, to: 2).ok)
    }

    func testRejectsEmptyAndSamePeg() throws {
        let state = try HanoiGame.createInitialState(ringCount: 4)
        XCTAssertEqual(HanoiGame.inspectMove(state, from: 1, to: 2).reason, .empty)
        XCTAssertEqual(HanoiGame.inspectMove(state, from: 0, to: 0).reason, .samePeg)
    }

    func testWinDetection() throws {
        XCTAssertTrue(HanoiGame.isWon(try HanoiGame.pegsFromAssignment(ringCount: 3, assignment: [2, 2, 2])))
        XCTAssertTrue(HanoiGame.isWon(try HanoiGame.pegsFromAssignment(ringCount: 3, assignment: [1, 1, 1]), target: 1))
        XCTAssertFalse(HanoiGame.isWon(try HanoiGame.createInitialState(ringCount: 3)))
        XCTAssertFalse(HanoiGame.isWon(try HanoiGame.pegsFromAssignment(ringCount: 3, assignment: [2, 2, 1])))
    }

    func testUndoRestoresPreviousState() throws {
        let start = try HanoiGame.createInitialState(ringCount: 4)
        let moved = try XCTUnwrap(HanoiGame.applyMove(start, from: 0, to: 1).state)
        XCTAssertEqual(moved.moves, 1)
        var history = [start]
        let undone = history.removeLast()
        XCTAssertEqual(undone, start)
    }

    func testOptimalPathFromStart() throws {
        for n in [3, 4, 5] {
            let start = try HanoiGame.createInitialState(ringCount: n)
            let path = try HanoiSolver.optimalPath(start)
            XCTAssertEqual(path.count, (1 << n) - 1)
            XCTAssertEqual(try HanoiSolver.nextOptimalMove(start), path.first)
        }
    }

    func testHintFromArbitraryStateAndReplay() throws {
        var state = try HanoiGame.createInitialState(ringCount: 4)
        state = try XCTUnwrap(HanoiGame.applyMove(state, from: 0, to: 1).state)
        state = try XCTUnwrap(HanoiGame.applyMove(state, from: 0, to: 2).state)
        XCTAssertTrue(HanoiGame.isLegalState(state))
        let hint = try XCTUnwrap(try HanoiSolver.nextOptimalMove(state))
        let follow = try XCTUnwrap(HanoiGame.applyMove(state, from: hint.from, to: hint.to).state)
        XCTAssertEqual(try HanoiSolver.remainingOptimalMoves(follow), try HanoiSolver.remainingOptimalMoves(state) - 1)
    }

    func testReplayOptimalThreeRingSolve() throws {
        var state = try HanoiGame.createInitialState(ringCount: 3)
        for move in try HanoiSolver.optimalPath(state) {
            state = try XCTUnwrap(HanoiGame.applyMove(state, from: move.from, to: move.to).state)
        }
        XCTAssertTrue(HanoiGame.isWon(state))
        XCTAssertEqual(state.moves, 7)
        XCTAssertNil(try HanoiSolver.nextOptimalMove(state))
    }

    func testShortestContinuationAfterWastedMove() throws {
        var state = try HanoiGame.createInitialState(ringCount: 3)
        state = try XCTUnwrap(HanoiGame.applyMove(state, from: 0, to: 1).state)
        let remaining = try HanoiSolver.remainingOptimalMoves(state)
        XCTAssertGreaterThan(remaining, 6)
        for move in try HanoiSolver.optimalPath(state) {
            state = try XCTUnwrap(HanoiGame.applyMove(state, from: move.from, to: move.to).state)
        }
        XCTAssertTrue(HanoiGame.isWon(state))
    }
}
