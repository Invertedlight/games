import SwiftUI

enum TableTheme: String, CaseIterable, Identifiable, Codable {
    case casino
    case emerald
    case midnight
    case slate

    var id: String { rawValue }

    var title: String {
        switch self {
        case .casino: return "Classic Casino"
        case .emerald: return "Emerald Felt"
        case .midnight: return "Midnight Blue"
        case .slate: return "Warm Slate"
        }
    }

    var felt: Color {
        switch self {
        case .casino: return Color(red: 0.05, green: 0.36, blue: 0.24)
        case .emerald: return Color(red: 0.06, green: 0.42, blue: 0.27)
        case .midnight: return Color(red: 0.09, green: 0.20, blue: 0.31)
        case .slate: return Color(red: 0.36, green: 0.33, blue: 0.28)
        }
    }

    var feltDeep: Color {
        switch self {
        case .casino: return Color(red: 0.03, green: 0.24, blue: 0.16)
        case .emerald: return Color(red: 0.03, green: 0.28, blue: 0.19)
        case .midnight: return Color(red: 0.05, green: 0.11, blue: 0.19)
        case .slate: return Color(red: 0.23, green: 0.20, blue: 0.18)
        }
    }

    var accent: Color {
        switch self {
        case .midnight: return Color(red: 0.62, green: 0.77, blue: 1.0)
        case .slate: return Color(red: 0.94, green: 0.79, blue: 0.63)
        default: return Color(red: 0.91, green: 0.76, blue: 0.48)
        }
    }
}
