import SwiftUI
#if os(iOS)
import UIKit
#elseif os(macOS)
import AppKit
#endif

struct RingView: View {
    let size: Int
    let ringCount: Int
    let palette: PaletteID
    let width: CGFloat
    let height: CGFloat
    var lifted = false
    var hinted = false

    var body: some View {
        let fill = palette.color(for: size, ringCount: ringCount)
        Text("\(size)")
            .font(.system(size: max(10, height * 0.48), weight: .heavy, design: .rounded))
            .foregroundStyle(labelColor(for: fill))
            .frame(width: width, height: height)
            .background(
                Capsule()
                    .fill(
                        LinearGradient(colors: [fill.opacity(0.92), fill], startPoint: .top, endPoint: .bottom)
                    )
            )
            .overlay(
                Capsule().stroke(hinted ? Color.white : Color.white.opacity(0.22), lineWidth: hinted ? 3 : 1)
            )
            .shadow(color: .black.opacity(0.22), radius: 1, y: 2)
            .offset(y: lifted ? -8 : 0)
            .scaleEffect(lifted ? 1.03 : 1)
    }

    private func labelColor(for color: Color) -> Color {
        #if os(macOS)
        let ns = NSColor(color)
        guard let rgb = ns.usingColorSpace(.sRGB) else { return .white }
        let luma = 0.2126 * rgb.redComponent + 0.7152 * rgb.greenComponent + 0.0722 * rgb.blueComponent
        return luma > 0.62 ? Color(red: 0.16, green: 0.10, blue: 0.06) : .white
        #else
        let ui = UIColor(color)
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        ui.getRed(&r, green: &g, blue: &b, alpha: &a)
        let luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
        return luma > 0.62 ? Color(red: 0.16, green: 0.10, blue: 0.06) : .white
        #endif
    }
}
