# Solitaire for iOS and macOS

A universal SwiftUI app for iPhone, iPad, and Mac. It includes Klondike (Draw 1 and Draw 3), Spider (1, 2, and 4 suits), and FreeCell with supermoves and optional safe auto-move.

## Open and run

1. On a Mac with Xcode 15 or later, open `swiftui/Solitaire.xcodeproj`.
2. Choose the **Solitaire** scheme.
3. For Mac: set the destination to **My Mac** and press Run.
4. For iPhone or iPad: connect the device or pick a simulator, then press Run.

The project links the local `SolitaireCore` package. Game rules live in that package; the SwiftUI interface lives in `SolitaireApp`.

If you prefer to regenerate the project, install [XcodeGen](https://github.com/yonaskolb/XcodeGen) and run `xcodegen generate` from this folder. The checked-in `Solitaire.xcodeproj` is ready to open without that step.

## Play

- Tap a card to select it, then tap a destination. Tap the selected card again to send it to the best legal spot.
- Double-tap a card to send it to its foundation.
- Tap the stock to draw in Klondike or deal a row in Spider. Spider will not deal while a column is empty.
- Undo, Hint, Restart, and New Deal are in the toolbar.
- On a Mac, use Command-Z to undo, H for a hint, and N for a new deal.

The current deal, settings, and statistics are saved on the device.

## Tests

The rules engine is plain Swift and does not depend on UIKit or AppKit:

```bash
cd SolitaireCore
swift test
```
