import SwiftUI

enum ThemeID: String, CaseIterable, Identifiable {
    case wood, slate, felt
    var id: String { rawValue }

    var label: String {
        switch self {
        case .wood: return "Warm Wood & Brass"
        case .slate: return "Midnight Slate"
        case .felt: return "Classic Felt"
        }
    }

    var background: Color {
        switch self {
        case .wood: return Color(red: 0.23, green: 0.14, blue: 0.09)
        case .slate: return Color(red: 0.07, green: 0.09, blue: 0.13)
        case .felt: return Color(red: 0.05, green: 0.23, blue: 0.18)
        }
    }

    var panel: Color {
        switch self {
        case .wood: return Color(red: 0.17, green: 0.11, blue: 0.07)
        case .slate: return Color(red: 0.09, green: 0.13, blue: 0.18)
        case .felt: return Color(red: 0.06, green: 0.20, blue: 0.16)
        }
    }

    var accent: Color {
        switch self {
        case .wood: return Color(red: 0.83, green: 0.69, blue: 0.40)
        case .slate: return Color(red: 0.56, green: 0.71, blue: 0.84)
        case .felt: return Color(red: 0.90, green: 0.76, blue: 0.42)
        }
    }

    var peg: Color {
        switch self {
        case .wood: return Color(red: 0.79, green: 0.64, blue: 0.42)
        case .slate: return Color(red: 0.54, green: 0.63, blue: 0.71)
        case .felt: return Color(red: 0.84, green: 0.71, blue: 0.43)
        }
    }

    var base: Color {
        switch self {
        case .wood: return Color(red: 0.54, green: 0.35, blue: 0.19)
        case .slate: return Color(red: 0.17, green: 0.23, blue: 0.29)
        case .felt: return Color(red: 0.42, green: 0.29, blue: 0.16)
        }
    }
}

enum PaletteID: String, CaseIterable, Identifiable {
    case rainbow, brass, ocean, ember
    var id: String { rawValue }

    var label: String {
        switch self {
        case .rainbow: return "Rainbow"
        case .brass: return "Brass"
        case .ocean: return "Ocean"
        case .ember: return "Ember"
        }
    }

    var colors: [Color] {
        switch self {
        case .rainbow:
            return [
                Color(red: 0.96, green: 0.83, blue: 0.37),
                Color(red: 0.93, green: 0.59, blue: 0.29),
                Color(red: 0.98, green: 0.34, blue: 0.22),
                Color(red: 0.77, green: 0.27, blue: 0.41),
                Color(red: 0.42, green: 0.30, blue: 0.58),
                Color(red: 0.24, green: 0.35, blue: 0.50),
                Color(red: 0.16, green: 0.62, blue: 0.56),
                Color(red: 0.30, green: 0.79, blue: 0.94),
                Color(red: 0.50, green: 0.93, blue: 0.60),
                Color(red: 0.97, green: 0.15, blue: 0.52),
            ]
        case .brass:
            return [
                Color(red: 0.95, green: 0.88, blue: 0.71),
                Color(red: 0.90, green: 0.79, blue: 0.54),
                Color(red: 0.83, green: 0.69, blue: 0.40),
                Color(red: 0.77, green: 0.59, blue: 0.29),
                Color(red: 0.69, green: 0.49, blue: 0.22),
                Color(red: 0.60, green: 0.41, blue: 0.17),
                Color(red: 0.52, green: 0.34, blue: 0.14),
                Color(red: 0.44, green: 0.28, blue: 0.12),
                Color(red: 0.36, green: 0.22, blue: 0.09),
                Color(red: 0.29, green: 0.18, blue: 0.08),
            ]
        case .ocean:
            return [
                Color(red: 0.79, green: 0.94, blue: 0.97),
                Color(red: 0.56, green: 0.88, blue: 0.94),
                Color(red: 0.28, green: 0.79, blue: 0.89),
                Color(red: 0.00, green: 0.71, blue: 0.85),
                Color(red: 0.00, green: 0.59, blue: 0.78),
                Color(red: 0.00, green: 0.47, blue: 0.71),
                Color(red: 0.01, green: 0.24, blue: 0.54),
                Color(red: 0.02, green: 0.40, blue: 0.78),
                Color(red: 0.01, green: 0.33, blue: 0.64),
                Color(red: 0.01, green: 0.24, blue: 0.54),
            ]
        case .ember:
            return [
                Color(red: 1.00, green: 0.90, blue: 0.85),
                Color(red: 1.00, green: 0.79, blue: 0.71),
                Color(red: 1.00, green: 0.71, blue: 0.64),
                Color(red: 0.90, green: 0.60, blue: 0.61),
                Color(red: 0.71, green: 0.51, blue: 0.55),
                Color(red: 1.00, green: 0.48, blue: 0.33),
                Color(red: 0.91, green: 0.36, blue: 0.02),
                Color(red: 0.86, green: 0.18, blue: 0.01),
                Color(red: 0.62, green: 0.01, blue: 0.03),
                Color(red: 0.42, green: 0.02, blue: 0.06),
            ]
        }
    }

    func color(for size: Int, ringCount: Int) -> Color {
        let palette = colors
        let index = min(palette.count - 1, max(0, Int(round(Double(size - 1) / Double(max(1, ringCount - 1)) * Double(palette.count - 1)))))
        return palette[index]
    }
}
