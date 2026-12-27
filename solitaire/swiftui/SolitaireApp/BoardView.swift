import SolitaireCore
import SwiftUI

struct BoardView: View {
    @ObservedObject var store: GameStore

    var body: some View {
        GeometryReader { proxy in
            let columns = columnCount
            let spacing: CGFloat = columns >= 10 ? 4 : 8
            let cardWidth = max(28, min(92, (proxy.size.width - spacing * CGFloat(columns + 1)) / CGFloat(columns)))
            let cardHeight = cardWidth / 0.7
            VStack(spacing: spacing) {
                topRow(cardWidth: cardWidth, spacing: spacing)
                    .frame(height: cardHeight)
                tableau(cardWidth: cardWidth, cardHeight: cardHeight, spacing: spacing, available: proxy.size.height - cardHeight - spacing * 2)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, spacing)
            .padding(.top, spacing)
        }
    }

    private var columnCount: Int {
        switch store.game {
        case .klondike: return 7
        case .spider: return 10
        case .freecell: return 8
        }
    }

    @ViewBuilder
    private func topRow(cardWidth: CGFloat, spacing: CGFloat) -> some View {
        HStack(spacing: spacing) {
            switch store.game {
            case .klondike:
                Button { store.tapStock() } label: {
                    CardView(card: store.klondike.stock.isEmpty ? nil : Card(id: "stock", suit: .spades, rank: .ace, faceUp: false), placeholder: "↻")
                }
                .buttonStyle(.plain)
                .frame(width: cardWidth)
                wasteView(cardWidth: cardWidth)
                Spacer(minLength: 0)
                ForEach(0..<4, id: \.self) { index in
                    foundationButton(card: store.klondike.foundations[index].last, cardWidth: cardWidth) {
                        store.tapKlondikeTarget(.foundation(index))
                    } onDouble: {
                        store.tapKlondike(.foundation(index))
                    }
                }
            case .spider:
                Button { store.tapStock() } label: {
                    CardView(card: store.spider.stock.isEmpty ? nil : Card(id: "stock", suit: .spades, rank: .ace, faceUp: false))
                }
                .buttonStyle(.plain)
                .frame(width: cardWidth)
                ForEach(0..<8, id: \.self) { index in
                    CardView(card: store.spider.foundations.indices.contains(index) ? store.spider.foundations[index].last : nil)
                        .frame(width: cardWidth)
                }
            case .freecell:
                ForEach(0..<4, id: \.self) { index in
                    Button {
                        if store.freecell.freeCells[index] != nil {
                            store.tapFreeCell(.freeCell(index))
                        } else {
                            store.tapFreeCellTarget(.freeCell(index))
                        }
                    } label: {
                        CardView(
                            card: store.freecell.freeCells[index],
                            highlighted: store.selection == .freecell(.freeCell(index))
                        )
                    }
                    .buttonStyle(.plain)
                    .frame(width: cardWidth)
                    .simultaneousGesture(TapGesture(count: 2).onEnded {
                        store.doubleTapFreeCell(.freeCell(index))
                    })
                }
                ForEach(0..<4, id: \.self) { index in
                    foundationButton(card: store.freecell.foundations[index].last, cardWidth: cardWidth) {
                        store.tapFreeCellTarget(.foundation(index))
                    } onDouble: {
                        store.tapFreeCell(.foundation(index))
                    }
                }
            }
        }
    }

    private func wasteView(cardWidth: CGFloat) -> some View {
        let visible = Array(store.klondike.waste.suffix(store.klondike.drawCount == 3 ? 3 : 1))
        return ZStack(alignment: .leading) {
            CardView(card: nil)
            ForEach(Array(visible.enumerated()), id: \.element.id) { offset, card in
                CardView(card: card, highlighted: offset == visible.count - 1 && store.selection == .klondike(.waste))
                    .offset(x: CGFloat(offset) * cardWidth * 0.28)
                    .onTapGesture(count: 2) {
                        if offset == visible.count - 1 { store.doubleTapKlondike(.waste) }
                    }
                    .onTapGesture {
                        if offset == visible.count - 1 { store.tapKlondike(.waste) }
                    }
            }
        }
        .frame(width: cardWidth * (store.klondike.drawCount == 3 ? 1.6 : 1), alignment: .leading)
    }

    private func foundationButton(card: Card?, cardWidth: CGFloat, action: @escaping () -> Void, onDouble: @escaping () -> Void) -> some View {
        Button(action: action) {
            CardView(card: card, placeholder: "A")
        }
        .buttonStyle(.plain)
        .frame(width: cardWidth)
        .simultaneousGesture(TapGesture(count: 2).onEnded { onDouble() })
    }

    private func tableau(cardWidth: CGFloat, cardHeight: CGFloat, spacing: CGFloat, available: CGFloat) -> some View {
        let piles: [[Card]]
        switch store.game {
        case .klondike: piles = store.klondike.tableau
        case .spider: piles = store.spider.tableau
        case .freecell: piles = store.freecell.tableau
        }
        return HStack(alignment: .top, spacing: spacing) {
            ForEach(Array(piles.enumerated()), id: \.offset) { col, pile in
                tableauColumn(pile, col: col, cardWidth: cardWidth, cardHeight: cardHeight, available: available)
            }
        }
    }

    private func tableauColumn(_ pile: [Card], col: Int, cardWidth: CGFloat, cardHeight: CGFloat, available: CGFloat) -> some View {
        let offsets = fanOffsets(pile, cardHeight: cardHeight, available: available)
        return ZStack(alignment: .top) {
            CardView(card: nil)
                .frame(width: cardWidth, height: cardHeight)
                .onTapGesture { tapEmpty(col) }
            ForEach(Array(pile.enumerated()), id: \.element.id) { index, card in
                CardView(card: card, highlighted: isSelected(col: col, index: index))
                    .frame(width: cardWidth, height: cardHeight)
                    .offset(y: offsets[index])
                    .onTapGesture(count: 2) { doubleTap(col: col, index: index, card: card) }
                    .onTapGesture { tapCard(col: col, index: index, card: card) }
            }
        }
        .frame(width: cardWidth, height: max(cardHeight, (offsets.last ?? 0) + cardHeight), alignment: .top)
    }

    private func fanOffsets(_ pile: [Card], cardHeight: CGFloat, available: CGFloat) -> [CGFloat] {
        let down = max(8, cardHeight * 0.12)
        let up = max(14, cardHeight * 0.26)
        var offsets: [CGFloat] = []
        var y: CGFloat = 0
        for (index, card) in pile.enumerated() {
            offsets.append(y)
            if index < pile.count - 1 { y += card.faceUp ? up : down }
        }
        let needed = y + cardHeight
        if needed > available, y > 0 {
            let scale = max(0.45, (available - cardHeight) / y)
            return offsets.map { $0 * scale }
        }
        return offsets
    }

    private func isSelected(col: Int, index: Int) -> Bool {
        switch store.selection {
        case .klondike(.tableau(let selectedCol, let selectedIndex)):
            return selectedCol == col && index >= selectedIndex
        case .spider(let selectedCol, let selectedIndex):
            return selectedCol == col && index >= selectedIndex
        case .freecell(.tableau(let selectedCol, let selectedIndex)):
            return selectedCol == col && index >= selectedIndex
        default:
            return false
        }
    }

    private func tapCard(col: Int, index: Int, card: Card) {
        guard card.faceUp else { return }
        switch store.game {
        case .klondike: store.tapKlondike(.tableau(col: col, index: index))
        case .spider: store.tapSpider(col: col, index: index)
        case .freecell: store.tapFreeCell(.tableau(col: col, index: index))
        }
    }

    private func doubleTap(col: Int, index: Int, card: Card) {
        guard card.faceUp else { return }
        switch store.game {
        case .klondike: store.doubleTapKlondike(.tableau(col: col, index: index))
        case .spider: store.tapSpider(col: col, index: index)
        case .freecell: store.doubleTapFreeCell(.tableau(col: col, index: index))
        }
    }

    private func tapEmpty(_ col: Int) {
        switch store.game {
        case .klondike: store.tapKlondikeTarget(.tableau(col))
        case .spider: store.tapSpiderColumn(col)
        case .freecell: store.tapFreeCellTarget(.tableau(col))
        }
    }
}
