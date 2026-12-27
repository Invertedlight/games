import SolitaireCore
import SwiftUI

struct CardView: View {
    let card: Card?
    var highlighted = false
    var placeholder = ""

    var body: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            ZStack {
                if let card {
                    if card.faceUp {
                        face(card, width: width)
                    } else {
                        back
                    }
                } else {
                    RoundedRectangle(cornerRadius: width * 0.1, style: .continuous)
                        .strokeBorder(style: StrokeStyle(lineWidth: 1.2, dash: [4, 3]))
                        .foregroundStyle(.white.opacity(0.35))
                        .overlay {
                            Text(placeholder)
                                .font(.system(size: width * 0.28, weight: .semibold))
                                .foregroundStyle(.white.opacity(0.4))
                        }
                }
            }
            .overlay {
                if highlighted {
                    RoundedRectangle(cornerRadius: width * 0.1, style: .continuous)
                        .stroke(Color(red: 0.95, green: 0.84, blue: 0.5), lineWidth: 2)
                }
            }
        }
        .aspectRatio(0.7, contentMode: .fit)
    }

    private func face(_ card: Card, width: CGFloat) -> some View {
        let color: Color = card.suit.isRed ? Color(red: 0.78, green: 0.12, blue: 0.23) : Color(red: 0.11, green: 0.12, blue: 0.14)
        return RoundedRectangle(cornerRadius: width * 0.1, style: .continuous)
            .fill(Color(red: 0.99, green: 0.98, blue: 0.95))
            .overlay(alignment: .topLeading) {
                corner(card, width: width, color: color)
                    .padding(width * 0.06)
            }
            .overlay(alignment: .bottomTrailing) {
                corner(card, width: width, color: color)
                    .rotationEffect(.degrees(180))
                    .padding(width * 0.06)
            }
            .overlay {
                Text(card.suit.symbol)
                    .font(.system(size: width * 0.42))
                    .foregroundStyle(color)
            }
            .overlay {
                RoundedRectangle(cornerRadius: width * 0.1, style: .continuous)
                    .stroke(Color.black.opacity(0.08), lineWidth: 1)
            }
            .shadow(color: .black.opacity(0.22), radius: 2, y: 1)
            .foregroundStyle(color)
    }

    private func corner(_ card: Card, width: CGFloat, color: Color) -> some View {
        VStack(spacing: 0) {
            Text(card.rank.label)
                .font(.system(size: width * 0.22, weight: .bold, design: .rounded))
            Text(card.suit.symbol)
                .font(.system(size: width * 0.16))
        }
        .foregroundStyle(color)
    }

    private var back: some View {
        RoundedRectangle(cornerRadius: 8, style: .continuous)
            .fill(
                LinearGradient(
                    colors: [Color(red: 0.10, green: 0.28, blue: 0.48), Color(red: 0.06, green: 0.18, blue: 0.34)],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )
            )
            .overlay {
                RoundedRectangle(cornerRadius: 6, style: .continuous)
                    .stroke(Color(red: 0.91, green: 0.76, blue: 0.48).opacity(0.7), lineWidth: 1)
                    .padding(5)
            }
    }
}
