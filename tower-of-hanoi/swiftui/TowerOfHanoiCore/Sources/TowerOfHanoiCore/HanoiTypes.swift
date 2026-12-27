import Foundation

public enum HanoiRules {
    public static let minRings = 3
    public static let maxRings = 10
    public static let pegCount = 3
    public static let startPeg = 0
    public static let targetPeg = 2

    public static func isValidRingCount(_ count: Int) -> Bool {
        count >= minRings && count <= maxRings
    }

    public static func optimalMoveCount(_ ringCount: Int) throws -> Int {
        guard isValidRingCount(ringCount) else { throw HanoiError.invalidRingCount }
        return (1 << ringCount) - 1
    }
}

public enum HanoiError: Error, Equatable {
    case invalidRingCount
    case illegalState
}

public enum MoveFailure: String, Equatable, Sendable {
    case empty
    case samePeg
    case largerOnSmaller
    case won
    case invalidPeg
}

public struct HintMove: Equatable, Sendable {
    public var from: Int
    public var to: Int
    public var ring: Int

    public init(from: Int, to: Int, ring: Int) {
        self.from = from
        self.to = to
        self.ring = ring
    }
}

public struct MoveResult: Equatable, Sendable {
    public var ok: Bool
    public var reason: MoveFailure?
    public var state: HanoiState?
    public var ring: Int?

    public init(ok: Bool, reason: MoveFailure? = nil, state: HanoiState? = nil, ring: Int? = nil) {
        self.ok = ok
        self.reason = reason
        self.state = state
        self.ring = ring
    }
}

public struct HanoiState: Equatable, Codable, Sendable {
    public var ringCount: Int
    /// Each peg lists rings from bottom to top. Size 1 is the smallest ring.
    public var pegs: [[Int]]
    public var moves: Int

    public init(ringCount: Int, pegs: [[Int]], moves: Int) {
        self.ringCount = ringCount
        self.pegs = pegs
        self.moves = moves
    }
}

public struct RingStats: Equatable, Codable, Sendable {
    public var completed: Int
    public var bestMoves: Int?
    public var bestTimeMs: Int?
    public var perfectSolves: Int

    public init(completed: Int = 0, bestMoves: Int? = nil, bestTimeMs: Int? = nil, perfectSolves: Int = 0) {
        self.completed = completed
        self.bestMoves = bestMoves
        self.bestTimeMs = bestTimeMs
        self.perfectSolves = perfectSolves
    }
}

public struct SavedRound: Equatable, Codable, Sendable {
    public var state: HanoiState
    public var history: [HanoiState]
    public var elapsedMs: Int
    public var started: Bool

    public init(state: HanoiState, history: [HanoiState], elapsedMs: Int, started: Bool) {
        self.state = state
        self.history = history
        self.elapsedMs = elapsedMs
        self.started = started
    }
}
