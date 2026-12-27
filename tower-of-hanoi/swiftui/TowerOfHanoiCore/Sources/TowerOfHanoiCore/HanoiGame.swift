import Foundation

public enum HanoiGame {
    public static func createInitialState(ringCount: Int) throws -> HanoiState {
        guard HanoiRules.isValidRingCount(ringCount) else { throw HanoiError.invalidRingCount }
        let start = Array((1...ringCount).reversed())
        return HanoiState(ringCount: ringCount, pegs: [start, [], []], moves: 0)
    }

    public static func topRing(_ state: HanoiState, peg: Int) -> Int? {
        guard state.pegs.indices.contains(peg), let last = state.pegs[peg].last else { return nil }
        return last
    }

    public static func isWon(_ state: HanoiState, target: Int = HanoiRules.targetPeg) -> Bool {
        guard state.pegs.indices.contains(target), state.pegs[target].count == state.ringCount else { return false }
        for index in 0..<state.ringCount {
            if state.pegs[target][index] != state.ringCount - index { return false }
        }
        return state.pegs.enumerated().allSatisfy { peg, stack in peg == target || stack.isEmpty }
    }

    public static func isLegalState(_ state: HanoiState) -> Bool {
        guard HanoiRules.isValidRingCount(state.ringCount), state.pegs.count == HanoiRules.pegCount else { return false }
        var seen = Set<Int>()
        for peg in state.pegs {
            for (index, ring) in peg.enumerated() {
                if ring < 1 || ring > state.ringCount || seen.contains(ring) { return false }
                seen.insert(ring)
                if index > 0 && ring > peg[index - 1] { return false }
            }
        }
        return seen.count == state.ringCount
    }

    public static func inspectMove(_ state: HanoiState, from: Int, to: Int) -> MoveResult {
        guard (0..<HanoiRules.pegCount).contains(from), (0..<HanoiRules.pegCount).contains(to) else {
            return MoveResult(ok: false, reason: .invalidPeg)
        }
        if isWon(state) { return MoveResult(ok: false, reason: .won) }
        if from == to { return MoveResult(ok: false, reason: .samePeg) }
        guard let ring = topRing(state, peg: from) else { return MoveResult(ok: false, reason: .empty) }
        if let destTop = topRing(state, peg: to), ring > destTop {
            return MoveResult(ok: false, reason: .largerOnSmaller, ring: ring)
        }
        return MoveResult(ok: true, ring: ring)
    }

    public static func applyMove(_ state: HanoiState, from: Int, to: Int) -> MoveResult {
        let check = inspectMove(state, from: from, to: to)
        guard check.ok, let ring = check.ring else { return check }
        var next = state
        next.pegs[from].removeLast()
        next.pegs[to].append(ring)
        next.moves += 1
        return MoveResult(ok: true, state: next, ring: ring)
    }

    public static func legalMoves(_ state: HanoiState) -> [HintMove] {
        var moves: [HintMove] = []
        for from in 0..<HanoiRules.pegCount {
            for to in 0..<HanoiRules.pegCount {
                let result = inspectMove(state, from: from, to: to)
                if result.ok, let ring = result.ring {
                    moves.append(HintMove(from: from, to: to, ring: ring))
                }
            }
        }
        return moves
    }

    public static func pegsFromAssignment(ringCount: Int, assignment: [Int]) throws -> HanoiState {
        guard HanoiRules.isValidRingCount(ringCount) else { throw HanoiError.invalidRingCount }
        guard assignment.count == ringCount else { throw HanoiError.illegalState }
        var pegs = Array(repeating: [Int](), count: HanoiRules.pegCount)
        for size in stride(from: ringCount, through: 1, by: -1) {
            let peg = assignment[size - 1]
            guard (0..<HanoiRules.pegCount).contains(peg) else { throw HanoiError.illegalState }
            pegs[peg].append(size)
        }
        let state = HanoiState(ringCount: ringCount, pegs: pegs, moves: 0)
        guard isLegalState(state) else { throw HanoiError.illegalState }
        return state
    }
}
