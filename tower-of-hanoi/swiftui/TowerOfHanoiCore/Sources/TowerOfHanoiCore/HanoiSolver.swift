import Foundation

public enum HanoiSolver {
    /// Breadth-first search over the legal Tower of Hanoi graph.
    /// At most 10 rings means 3^10 = 59,049 assignments, so a shortest path is instant.
    public static func optimalPath(_ state: HanoiState, target: Int = HanoiRules.targetPeg) throws -> [HintMove] {
        guard HanoiGame.isLegalState(state) else { throw HanoiError.illegalState }
        if HanoiGame.isWon(state, target: target) { return [] }

        var start = state
        start.moves = 0
        let goalKey = key(goalState(ringCount: state.ringCount, target: target))
        var queue: [HanoiState] = [start]
        var parent: [String: (prev: String, move: HintMove)] = [:]
        var seen: Set<String> = [key(start)]
        var head = 0

        while head < queue.count {
            let current = queue[head]
            head += 1
            let currentKey = key(current)
            for move in HanoiGame.legalMoves(current) {
                let nextResult = HanoiGame.applyMove(current, from: move.from, to: move.to)
                guard nextResult.ok, let next = nextResult.state else { continue }
                let nextKey = key(next)
                if seen.contains(nextKey) { continue }
                seen.insert(nextKey)
                parent[nextKey] = (currentKey, move)
                if nextKey == goalKey {
                    var path: [HintMove] = []
                    var cursor = nextKey
                    let startKey = key(start)
                    while cursor != startKey {
                        guard let step = parent[cursor] else { break }
                        path.append(step.move)
                        cursor = step.prev
                    }
                    return path.reversed()
                }
                queue.append(next)
            }
        }
        return []
    }

    public static func nextOptimalMove(_ state: HanoiState, target: Int = HanoiRules.targetPeg) throws -> HintMove? {
        try optimalPath(state, target: target).first
    }

    public static func remainingOptimalMoves(_ state: HanoiState, target: Int = HanoiRules.targetPeg) throws -> Int {
        try optimalPath(state, target: target).count
    }

    private static func goalState(ringCount: Int, target: Int) -> HanoiState {
        var pegs = Array(repeating: [Int](), count: HanoiRules.pegCount)
        pegs[target] = Array((1...ringCount).reversed())
        return HanoiState(ringCount: ringCount, pegs: pegs, moves: 0)
    }

    private static func key(_ state: HanoiState) -> String {
        state.pegs.map { $0.map(String.init).joined(separator: ",") }.joined(separator: "|")
    }
}
