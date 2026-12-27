import Foundation

public enum Suit: String, CaseIterable, Codable, Sendable {
    case spades, hearts, diamonds, clubs

    public var isRed: Bool { self == .hearts || self == .diamonds }

    public var symbol: String {
        switch self {
        case .spades: return "♠"
        case .hearts: return "♥"
        case .diamonds: return "♦"
        case .clubs: return "♣"
        }
    }
}

public enum Rank: Int, CaseIterable, Codable, Sendable, Comparable {
    case ace = 1, two, three, four, five, six, seven, eight, nine, ten, jack, queen, king

    public var label: String {
        switch self {
        case .ace: return "A"
        case .jack: return "J"
        case .queen: return "Q"
        case .king: return "K"
        default: return String(rawValue)
        }
    }

    public static func < (lhs: Rank, rhs: Rank) -> Bool {
        lhs.rawValue < rhs.rawValue
    }
}

public struct Card: Identifiable, Codable, Equatable, Sendable, Hashable {
    public var id: String
    public var suit: Suit
    public var rank: Rank
    public var faceUp: Bool

    public init(id: String, suit: Suit, rank: Rank, faceUp: Bool) {
        self.id = id
        self.suit = suit
        self.rank = rank
        self.faceUp = faceUp
    }
}

public enum DeckFactory {
    public static func standard() -> [Card] {
        var deck: [Card] = []
        for suit in Suit.allCases {
            for rank in Rank.allCases {
                deck.append(Card(id: "\(suit.rawValue)-\(rank.rawValue)", suit: suit, rank: rank, faceUp: false))
            }
        }
        return deck
    }

    public static func spider(suitMode: Int) -> [Card] {
        let suits: [Suit]
        switch suitMode {
        case 1: suits = [.spades]
        case 2: suits = [.spades, .hearts]
        default: suits = Suit.allCases
        }
        let copies = 8 / suits.count
        var deck: [Card] = []
        var n = 0
        for _ in 0..<copies {
            for suit in suits {
                for rank in Rank.allCases {
                    deck.append(Card(id: "s\(n)-\(suit.rawValue)-\(rank.rawValue)", suit: suit, rank: rank, faceUp: false))
                    n += 1
                }
            }
        }
        return deck
    }
}

public struct SeededGenerator: RandomNumberGenerator, Sendable {
    private var state: UInt64

    public init(seed: UInt64) {
        self.state = seed == 0 ? 0x9E3779B97F4A7C15 : seed
    }

    public mutating func next() -> UInt64 {
        state &+= 0x9E3779B97F4A7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58476D1CE4E5B9
        z = (z ^ (z >> 27)) &* 0x94D049BB133111EB
        return z ^ (z >> 31)
    }
}

public enum Shuffle {
    public static func cards(_ deck: [Card], seed: UInt64) -> [Card] {
        var items = deck
        var generator = SeededGenerator(seed: seed)
        if items.count < 2 { return items }
        for i in stride(from: items.count - 1, through: 1, by: -1) {
            let j = Int(generator.next() % UInt64(i + 1))
            items.swapAt(i, j)
        }
        return items
    }

    public static func randomSeed() -> UInt64 {
        UInt64.random(in: 1...UInt64.max)
    }
}

public enum CardRules {
    public static func oppositeColor(_ a: Suit, _ b: Suit) -> Bool {
        a.isRed != b.isRed
    }

    public static func isAlternatingDescending(_ cards: [Card]) -> Bool {
        guard !cards.isEmpty, cards.allSatisfy(\.faceUp) else { return false }
        for i in 1..<cards.count {
            if cards[i].rank.rawValue != cards[i - 1].rank.rawValue - 1 { return false }
            if !oppositeColor(cards[i - 1].suit, cards[i].suit) { return false }
        }
        return true
    }

    public static func isSameSuitDescending(_ cards: [Card]) -> Bool {
        guard !cards.isEmpty, cards.allSatisfy(\.faceUp) else { return false }
        for i in 1..<cards.count {
            if cards[i].suit != cards[i - 1].suit { return false }
            if cards[i].rank.rawValue != cards[i - 1].rank.rawValue - 1 { return false }
        }
        return true
    }

    public static func foundationIndex(for suit: Suit) -> Int {
        Suit.allCases.firstIndex(of: suit) ?? 0
    }
}
