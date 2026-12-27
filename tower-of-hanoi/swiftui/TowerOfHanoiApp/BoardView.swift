import SwiftUI
import TowerOfHanoiCore

struct BoardView: View {
    @ObservedObject var store: GameStore

    var body: some View {
        GeometryReader { geo in
            let ringCount = store.state?.ringCount ?? store.draftCount
            let ringHeight = max(14, min(30, (geo.size.height - 92) / CGFloat(max(ringCount, 1)) - 3))
            HStack(alignment: .bottom, spacing: 8) {
                ForEach(0..<3, id: \.self) { peg in
                    PegColumn(
                        store: store,
                        peg: peg,
                        ringHeight: ringHeight,
                        columnWidth: geo.size.width / 3 - 10
                    )
                }
            }
            .padding(.horizontal, 8)
            .padding(.vertical, 12)
        }
        .background(store.theme.panel.opacity(0.72))
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
    }
}

private struct PegColumn: View {
    @ObservedObject var store: GameStore
    let peg: Int
    let ringHeight: CGFloat
    let columnWidth: CGFloat

    var body: some View {
        let rings = store.state?.pegs[peg] ?? []
        VStack(spacing: 6) {
            ZStack(alignment: .bottom) {
                Capsule()
                    .fill(store.theme.peg)
                    .frame(width: 12)
                    .padding(.bottom, 18)
                VStack(spacing: 3) {
                    Spacer(minLength: 0)
                    ForEach(Array(rings.enumerated()), id: \.offset) { index, size in
                        RingView(
                            size: size,
                            ringCount: store.state?.ringCount ?? size,
                            palette: store.palette,
                            width: ringWidth(size),
                            height: ringHeight,
                            lifted: store.selectedPeg == peg && index == rings.count - 1,
                            hinted: store.hint?.from == peg && store.hint?.ring == size
                        )
                        .onDrag {
                            store.selectedPeg = peg
                            return NSItemProvider(object: "\(peg)" as NSString)
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
            RoundedRectangle(cornerRadius: 6)
                .fill(store.theme.base)
                .frame(height: 14)
            Text(peg == 2 ? "Peg 3 · Goal" : "Peg \(peg + 1)")
                .font(.caption.weight(peg == 2 ? .bold : .regular))
                .foregroundStyle(peg == 2 ? store.theme.accent : .secondary)
        }
        .padding(.vertical, 6)
        .background(background)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 16)
                .stroke(store.hint?.to == peg ? store.theme.accent : .clear, lineWidth: 2)
        )
        .contentShape(Rectangle())
        .onTapGesture { store.tapPeg(peg) }
        .onDrop(of: [.text], isTargeted: nil) { providers in
            providers.first?.loadObject(ofClass: NSString.self) { object, _ in
                if let raw = object as? String, let from = Int(raw) {
                    DispatchQueue.main.async { store.drop(from: from, to: peg) }
                }
            }
            return true
        }
        .offset(x: store.invalidPeg == peg ? 6 : 0)
        .animation(store.invalidPeg == peg ? .default.repeatCount(3, autoreverses: true).speed(4) : .default, value: store.invalidPeg)
    }

    private var background: Color {
        if store.invalidPeg == peg { return Color.red.opacity(0.18) }
        if store.selectedPeg == peg || store.hint?.from == peg { return store.theme.accent.opacity(0.12) }
        return .clear
    }

    private func ringWidth(_ size: Int) -> CGFloat {
        let n = CGFloat(store.state?.ringCount ?? store.draftCount)
        let minW = max(34, columnWidth * 0.34)
        let maxW = max(minW + 8, columnWidth * 0.92)
        if n <= 1 { return maxW }
        return minW + (CGFloat(size - 1) / (n - 1)) * (maxW - minW)
    }
}
