// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "TowerOfHanoiCore",
    platforms: [
        .iOS(.v17),
        .macOS(.v14),
    ],
    products: [
        .library(name: "TowerOfHanoiCore", targets: ["TowerOfHanoiCore"]),
    ],
    targets: [
        .target(name: "TowerOfHanoiCore"),
        .testTarget(name: "TowerOfHanoiCoreTests", dependencies: ["TowerOfHanoiCore"]),
    ]
)
