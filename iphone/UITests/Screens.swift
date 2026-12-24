import XCTest

/// Adds RepCheck to the Home Screen by hand, as a person would, and keeps a picture of every step.
final class Screens: XCTestCase {
    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    let board = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    let out = URL(fileURLWithPath: ProcessInfo.processInfo.environment["OUT"] ?? "/tmp/iphone-out")
    var count = 0

    func note(_ line: String) {
        let text = String(format: "%.3f ", Date().timeIntervalSince1970) + line + "\n"
        print("STEP " + text)
        let file = out.appendingPathComponent("steps.txt")
        if let handle = try? FileHandle(forWritingTo: file) { handle.seekToEndOfFile(); handle.write(text.data(using: .utf8)!); try? handle.close() }
        else { try? text.write(to: file, atomically: true, encoding: .utf8) }
    }

    func shot(_ name: String, _ app: XCUIApplication) {
        count += 1
        let base = String(format: "%02d-", count) + name
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: out.appendingPathComponent(base + ".png"))
        try? app.debugDescription.write(to: out.appendingPathComponent(base + ".txt"), atomically: true, encoding: .utf8)
        note("shot " + base)
    }

    /// Buttons, menu items and rows only: looking through the whole page is slow.
    func find(_ app: XCUIApplication, _ names: [String], wait: TimeInterval = 4) -> XCUIElement? {
        let until = Date().addingTimeInterval(wait)
        repeat {
            for name in names {
                let same = NSPredicate(format: "label ==[c] %@ OR identifier == %@", name, name)
                for query in [app.buttons, app.cells, app.menuItems, app.icons, app.staticTexts] {
                    let e = query.matching(same).firstMatch
                    if e.exists && e.isHittable { return e }
                }
            }
            usleep(300_000)
        } while Date() < until
        return nil
    }

    func tap(_ e: XCUIElement, _ what: String) {
        let f = e.frame
        note("tap \(what) label=\(e.label) id=\(e.identifier) frame=\(f.minX),\(f.minY),\(f.width),\(f.height)")
        sleep(1)
        e.tap()
        sleep(2)
    }

    func testAdd() throws {
        continueAfterFailure = true
        try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
        let screen = XCUIScreen.main.screenshot().image.size
        note("screen \(screen.width)x\(screen.height)")
        safari.activate()
        sleep(4)
        for _ in 0..<3 { if let e = find(safari, ["Continue", "Not Now", "Skip", "Dismiss"], wait: 1) { tap(e, "first-run") } }
        sleep(6)
        shot("page", safari)
        var share = find(safari, ["ShareButton"], wait: 1)
        if share == nil {
            if let menu = find(safari, ["Page Menu", "PageMenuButton", "More", "MoreMenuButton", "MoreButton", "Page Format Menu", "PageFormatMenuButton"]) {
                tap(menu, "menu")
            } else { note("no menu button found") }
            shot("menu", safari)
            share = find(safari, ["Share", "Share…"])
        }
        if let share { tap(share, "share") } else { note("no share found") }
        sleep(1)
        shot("sheet", safari)
        var add = find(safari, ["Add to Home Screen"], wait: 1)
        if add == nil, let more = find(safari, ["View More", "More", "Expand"], wait: 1) { tap(more, "view-more"); shot("sheet-more", safari); add = find(safari, ["Add to Home Screen"], wait: 1) }
        var tries = 0
        while add == nil && tries < 5 {
            tries += 1
            note("scroll")
            let low = safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.85))
            low.press(forDuration: 0.05, thenDragTo: safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.45)))
            sleep(2)
            shot("sheet-scrolled", safari)
            add = find(safari, ["Add to Home Screen"], wait: 1)
        }
        if let add { tap(add, "add-to-home") } else { note("no add to home") }
        sleep(2)
        shot("dialog", safari)
        if let ok = find(safari, ["Add"]) { tap(ok, "add") } else { note("no add button") }
        sleep(3)
        shot("home", board)
        var icon = find(board, ["RepCheck"], wait: 3)
        tries = 0
        while icon == nil && tries < 3 { tries += 1; board.swipeLeft(); sleep(2); shot("home-next", board); icon = find(board, ["RepCheck"], wait: 1) }
        if let icon { tap(icon, "icon") } else { note("no icon") }
        sleep(7)
        shot("app", board)
    }
}
