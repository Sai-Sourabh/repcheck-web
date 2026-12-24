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

    /// "View Bookmarks, Share Menu, and Open Tabs": Safari's own tip, shown once per phone.
    func closeTip() {
        let close = safari.popovers.buttons["Close"].firstMatch
        guard close.exists else { return }
        note("closing a tip")
        close.tap()
        sleep(2)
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
        sleep(3)
        // The page, whatever it takes on a slow machine.
        let ready = safari.staticTexts["Get the app"]
        for attempt in 1...8 {
            if ready.waitForExistence(timeout: 20) { break }
            note("not loaded, try \(attempt)")
            closeTip()
            if attempt % 3 == 0 { shot("waiting", safari) }
            safari.buttons["ReloadButton"].firstMatch.tap()
        }
        closeTip()
        sleep(2)
        shot("page", safari)
        // iOS 18 and older show Share. iOS 26 has it behind More, iOS 27 behind the page menu.
        var share = find(safari, ["ShareButton"], wait: 1)
        if share == nil {
            if let menu = find(safari, ["MoreMenuButton"], wait: 1) ?? find(safari, ["PageFormatMenuButton", "Page Menu"], wait: 2) {
                tap(menu, "menu")
            } else { note("no menu button found") }
            shot("menu", safari)
            share = find(safari, ["Share", "Share…", "ShareButton"])
        }
        if let share { tap(share, "share") } else { note("no share found") }
        _ = safari.cells["View More"].waitForExistence(timeout: 25)
        sleep(6)
        shot("sheet", safari)
        var add = find(safari, ["Add to Home Screen"], wait: 1)
        if add == nil, let more = find(safari, ["View More"], wait: 1) { tap(more, "view-more"); sleep(4); shot("sheet-more", safari); add = find(safari, ["Add to Home Screen"], wait: 1) }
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
        _ = safari.textFields.firstMatch.waitForExistence(timeout: 30)
        sleep(8)
        shot("dialog", safari)
        let bar = safari.navigationBars.buttons["Add"].firstMatch
        if let ok = bar.waitForExistence(timeout: 4) ? bar : find(safari, ["Add"]) { tap(ok, "add") } else { note("no add button") }
        sleep(3)
        shot("home", board)
        var icon = find(board, ["RepCheck"], wait: 3)
        tries = 0
        while icon == nil && tries < 3 { tries += 1; board.swipeLeft(); sleep(2); shot("home-next", board); icon = find(board, ["RepCheck"], wait: 1) }
        if let icon { tap(icon, "icon") } else { note("no icon") }
        sleep(12)
        shot("app", board)
        sleep(20)
        shot("app-later", board)
    }
}
