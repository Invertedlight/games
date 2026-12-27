# Tower of Hanoi for iOS and macOS

A universal SwiftUI app for iPhone, iPad, and Mac. Choose 3 to 10 rings each round, move the tower to Peg 3, and use hints, undo, a timer, and per-ring statistics.

## Open and run

1. On a Mac with Xcode 15 or later, open `swiftui/TowerOfHanoi.xcodeproj`.
2. Choose the **TowerOfHanoi** scheme.
3. For Mac: set the destination to **My Mac** and press Run.
4. For iPhone or iPad: connect the device or pick a simulator, then press Run.

The project links the local `TowerOfHanoiCore` package. Game rules live in that package; the SwiftUI interface lives in `TowerOfHanoiApp`.

If you prefer to regenerate the project, install [XcodeGen](https://github.com/yonaskolb/XcodeGen) and run `xcodegen generate` from this folder. The checked-in `TowerOfHanoi.xcodeproj` is ready to open without that step.

## Play

- Choose 3 to 10 rings at the start of each round. The minimum move count `2^n - 1` is shown beside the ring count.
- Drag the top ring to another peg, or tap a peg to lift and tap another peg to drop.
- Undo, Hint, Auto-Solve, Restart, and New Round are in the toolbar.
- On a Mac, use `1` `2` `3` to select or move between pegs, Command-Z to undo, H for a hint, R to restart the round, and N for a new round.

The current round, settings, and statistics are saved on the device in `UserDefaults`.

## Tests

The rules engine is plain Swift and does not depend on UIKit or AppKit:

```bash
cd TowerOfHanoiCore
swift test
```
