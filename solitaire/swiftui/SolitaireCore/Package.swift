// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "SolitaireCore",
    platforms: [
        .iOS(.v17),
        .macOS(.v14),
    ],
    products: [
        .library(name: "SolitaireCore", targets: ["SolitaireCore"]),
    ],
    targets: [
        .target(name: "SolitaireCore"),
        .testTarget(name: "SolitaireCoreTests", dependencies: ["SolitaireCore"]),
    ]
)
