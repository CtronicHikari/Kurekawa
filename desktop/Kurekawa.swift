import AppKit
import WebKit

final class Backdrop: NSWindow {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }

    init(display: NSScreen) {
        super.init(contentRect: display.frame, styleMask: .borderless, backing: .buffered, defer: false)
        level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopWindow)) + 1)
        collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle, .fullScreenNone]
        isReleasedWhenClosed = false
        hasShadow = false
        ignoresMouseEvents = true
        isExcludedFromWindowsMenu = true
        isRestorable = false
        canHide = false
        animationBehavior = .none
        backgroundColor = .black
    }
}

// 窗口和桌面共用一个 WebGL 实例。切换只搬移视图，不重载页面。
@main @MainActor final class Kurekawa: NSObject, NSApplicationDelegate, NSWindowDelegate, NSMenuDelegate {
    #if KEYAKI
    private let title = "榉树下"
    private let filmName = "Kurekawa"
    private let menuIcon = "tree.fill"
    #else
    private let title = "暮川町"
    private let filmName = "暮川町"
    private let menuIcon = "sun.horizon.fill"
    #endif
    static func main() {
        let app = NSApplication.shared
        let controller = Kurekawa()
        if controller.checking { setbuf(stdout, nil) }
        app.setActivationPolicy(controller.checking ? .accessory : .regular)
        app.delegate = controller
        withExtendedLifetime(controller) { app.run() }
    }

    let checking = CommandLine.arguments.contains("--smoke")
    var soakSeconds: Int {
        let args = CommandLine.arguments
        guard let i = args.firstIndex(of: "--soak"), i + 1 < args.count,
            let seconds = Int(args[i + 1]), (1...86400).contains(seconds)
        else { return 0 }
        return seconds
    }
    private var status: NSStatusItem?
    private var wallpaperButton = NSButton()
    private(set) var scene: Bridge!
    private(set) var gallery: NSWindow!
    private(set) var wallpaper: Backdrop!
    private(set) var onDesktop = false
    private var afterFullscreen: NSScreen?
    private var targetScreen: NSNumber?
    private var ordinaryOptions: Bridge.Patch = [:]
    private var desktopEco = true
    private var interruptions = Set<String>()
    private var wasPlaying = false
    var smokeStarted = false, smokeComplete = false
    private var alerting = false
    private var canQuit = false
    private var displays: [NSScreen] { NSScreen.screens }
    private func id(_ screen: NSScreen) -> NSNumber? {
        screen.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        guard let film = Bundle.main.url(forResource: filmName, withExtension: "html"),
            let screen = displays.first
        else {
            fail("没有找到随包导览或可用屏幕。")
            return
        }
        gallery = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1168, height: 657),
            styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        gallery.title = title
        gallery.appearance = NSAppearance(named: .darkAqua)
        gallery.tabbingMode = .disallowed
        gallery.isRestorable = false
        gallery.collectionBehavior = [.fullScreenPrimary]
        gallery.isReleasedWhenClosed = false
        gallery.minSize = NSSize(width: 674, height: 426)
        gallery.delegate = self
        gallery.backgroundColor = NSColor(calibratedRed: 0.12, green: 0.11, blue: 0.20, alpha: 1)
        gallery.center()

        wallpaper = Backdrop(display: screen)
        scene = Bridge(file: film, testing: checking)
        scene.onFailure = { [weak self] why in self?.fail(why) }
        scene.onReady = { [weak self] in self?.loaded() }
        host(in: gallery)
        addMenus()
        if checking {
            // 不抢焦点、不改系统偏好。低透明桌面层能获得 WebKit 的真实可见性回调。
            for panel in [gallery!, wallpaper!] {
                panel.alphaValue = 0.002
                panel.isOpaque = false
                panel.ignoresMouseEvents = true
            }
            gallery.setFrame(NSRect(x: 60, y: 60, width: 750, height: 490), display: true)
            gallery.level = .floating
            gallery.orderFrontRegardless()
            DispatchQueue.main.asyncAfter(deadline: .now() + Double(soakSeconds + 120)) { self.fail("自检超时") }
        } else {
            observeWorkspace()
            bringForward()
        }
        scene.load()
    }

    private func host(in window: NSWindow) {
        guard let target = window.contentView else { return }
        scene.view.removeFromSuperview()
        scene.view.frame = target.bounds
        target.addSubview(scene.view)
    }

    private func loaded() {
        wallpaperButton.isEnabled = true
        if checking && !smokeStarted {
            smokeStarted = true
            Task { await self.runSmoke() }
        }
    }

    func fail(_ reason: String) {
        if checking {
            FileHandle.standardError.write(Data(("自检失败　" + reason + "\n").utf8))
            exit(1)
        }
        guard !alerting else { return }
        alerting = true
        if onDesktop { showGallery() }
        let alert = NSAlert()
        alert.messageText = title + "暂时无法显示"
        alert.informativeText = reason
        if scene != nil { alert.addButton(withTitle: "重新加载") }
        alert.addButton(withTitle: "退出")
        if alert.runModal() == .alertFirstButtonReturn, let scene { scene.load() } else { NSApp.terminate(nil) }
        alerting = false
    }

    private func bringForward() {
        if checking {
            gallery.orderFrontRegardless()
            return
        }
        NSApp.unhide(nil)
        NSApp.activate()
        if gallery.isMiniaturized { gallery.deminiaturize(nil) }
        gallery.makeKeyAndOrderFront(nil)
        gallery.makeFirstResponder(scene.view)
    }

    func showDesktop(on screen: NSScreen) {
        guard scene.ready else { return }
        if gallery.styleMask.contains(.fullScreen) {
            afterFullscreen = screen
            gallery.toggleFullScreen(nil)
            return
        }
        targetScreen = id(screen)
        wallpaper.setFrame(screen.frame, display: true)
        if !onDesktop {
            let s = scene.state
            ordinaryOptions = ["clean": s.clean, "eco": s.eco, "sound": s.sound]
            onDesktop = true
            scene.apply(["clean": true, "eco": desktopEco, "sound": false])
            host(in: wallpaper)
        }
        wallpaper.orderFrontRegardless()
        gallery.orderOut(nil)
    }

    @objc func showGallery() {
        if onDesktop {
            desktopEco = scene.state.eco
            onDesktop = false
            host(in: gallery)
            scene.apply(ordinaryOptions)
        }
        bringForward()
        wallpaper.orderOut(nil)
    }
    @objc func toggleDesktop() {
        if onDesktop {
            showGallery()
        } else if let screen = gallery.screen ?? displays.first {
            showDesktop(on: screen)
        }
    }
    @objc func toggleFullscreen() {
        if onDesktop { showGallery() }
        gallery.toggleFullScreen(nil)
    }
    func windowDidExitFullScreen(_ n: Notification) {
        if let screen = afterFullscreen {
            afterFullscreen = nil
            showDesktop(on: screen)
        }
    }
    func windowDidFailToExitFullScreen(_ window: NSWindow) { afterFullscreen = nil }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        showGallery()
        return true
    }
    func windowWillClose(_ notification: Notification) {
        if !onDesktop && !checking && !canQuit {
            canQuit = true
            NSApp.terminate(nil)
        }
    }
    func applicationWillTerminate(_ n: Notification) {
        if checking && !smokeComplete { fail("尚未完成测试，窗口提前关闭") }
        canQuit = true
        if let status { NSStatusBar.system.removeStatusItem(status) }
        NSWorkspace.shared.notificationCenter.removeObserver(self)
        NotificationCenter.default.removeObserver(self)
    }

    private func observeWorkspace() {
        let center = NSWorkspace.shared.notificationCenter
        for name in [
            NSWorkspace.screensDidSleepNotification, NSWorkspace.willSleepNotification,
            NSWorkspace.sessionDidResignActiveNotification, NSWorkspace.screensDidWakeNotification,
            NSWorkspace.didWakeNotification, NSWorkspace.sessionDidBecomeActiveNotification,
        ] {
            center.addObserver(self, selector: #selector(workspaceEvent), name: name, object: nil)
        }
        NotificationCenter.default.addObserver(
            self, selector: #selector(displaysChanged),
            name: NSApplication.didChangeScreenParametersNotification, object: nil)
    }

    @objc private func displaysChanged() {
        guard onDesktop, let display = displays.first(where: { id($0) == targetScreen }) ?? displays.first else {
            return
        }
        targetScreen = id(display)
        wallpaper.setFrame(display.frame, display: true)
        wallpaper.orderFrontRegardless()
    }
    @objc func workspaceEvent(_ n: Notification) {
        switch n.name {
        case NSWorkspace.screensDidSleepNotification: interrupt("screen")
        case NSWorkspace.willSleepNotification: interrupt("host")
        case NSWorkspace.sessionDidResignActiveNotification: interrupt("user")
        case NSWorkspace.screensDidWakeNotification: resume("screen")
        case NSWorkspace.didWakeNotification: resume("host")
        case NSWorkspace.sessionDidBecomeActiveNotification: resume("user")
        default: break
        }
    }
    private func interrupt(_ reason: String) {
        if interruptions.isEmpty {
            wasPlaying = scene.state.playing
            scene.apply(["playing": false])
        }
        interruptions.insert(reason)
    }
    private func resume(_ reason: String) {
        guard interruptions.remove(reason) != nil && interruptions.isEmpty else { return }
        displaysChanged()
        if wasPlaying { scene.apply(["playing": true]) }
    }

    private func item(
        _ menu: NSMenu, _ name: String, _ call: Selector, key: String = "",
        marked: Bool = false, index: Int = 0, enabled: Bool = true
    ) {
        let entry = menu.addItem(withTitle: name, action: call, keyEquivalent: key)
        entry.target = self
        entry.tag = index
        entry.state = marked ? .on : .off
        entry.isEnabled = enabled
    }
    private func submenu(_ menu: NSMenu, _ title: String) -> NSMenu {
        let sub = NSMenu(title: title)
        sub.autoenablesItems = false
        menu.addItem(withTitle: title, action: nil, keyEquivalent: "").submenu = sub
        return sub
    }
    private func addMenus() {
        let bar = NSMenu()
        let app = submenu(bar, title)
        item(app, "关于" + title, #selector(about))
        app.addItem(.separator())
        item(app, "退出" + title, #selector(quit), key: "q")
        let display = submenu(bar, "观赏")
        display.delegate = self
        let window = submenu(bar, "窗口")
        item(window, "显示观赏窗口", #selector(showGallery), key: "1")
        item(window, "窗口与动态桌面切换", #selector(toggleDesktop), key: "d")
        item(window, "最小化", #selector(mini), key: "m")
        item(window, "关闭窗口", #selector(close), key: "w")
        item(window, "切换全屏", #selector(toggleFullscreen), key: "f")
        window.items.last?.keyEquivalentModifierMask = [.command, .control]
        NSApp.mainMenu = bar
        if !checking {
            let status = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
            if let icon = NSImage(systemSymbolName: menuIcon, accessibilityDescription: title) {
                icon.isTemplate = true
                status.button?.image = icon
            } else {
                status.button?.title = title
            }
            status.button?.toolTip = title + " · 动态桌面与观赏窗口"
            let popup = NSMenu(title: title)
            popup.autoenablesItems = false
            popup.delegate = self
            status.menu = popup
            self.status = status
        }
        let accessory = NSTitlebarAccessoryViewController()
        wallpaperButton = NSButton(title: "动态桌面", target: self, action: #selector(toggleDesktop))
        wallpaperButton.isEnabled = false
        #if KEYAKI
        wallpaperButton.toolTip = "将榉树下放在桌面图标下。点击菜单栏树形图标返回窗口。"
        #else
        wallpaperButton.toolTip = "将暮川町放在桌面图标下。点击菜单栏落日图标返回窗口。"
        #endif
        wallpaperButton.bezelStyle = .accessoryBarAction
        wallpaperButton.image = NSImage(systemSymbolName: "macwindow", accessibilityDescription: nil)
        wallpaperButton.imagePosition = .imageLeading
        wallpaperButton.sizeToFit()
        let size = wallpaperButton.frame.size
        accessory.view = NSView(frame: NSRect(x: 0, y: 0, width: size.width + 16, height: size.height + 4))
        wallpaperButton.setFrameOrigin(NSPoint(x: 0, y: 2))
        accessory.view.addSubview(wallpaperButton)
        accessory.layoutAttribute = .right
        gallery.addTitlebarAccessoryViewController(accessory)
    }

    func applicationDockMenu(_ sender: NSApplication) -> NSMenu? {
        let menu = NSMenu()
        menu.autoenablesItems = false
        menuNeedsUpdate(menu)
        return menu
    }
    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        let s = scene.state
        item(menu, onDesktop ? "返回观赏窗口" : "放到动态桌面", #selector(toggleDesktop), enabled: scene.ready)
        item(menu, gallery.styleMask.contains(.fullScreen) ? "退出全屏" : "全屏观赏", #selector(toggleFullscreen))
        if displays.count > 1 {
            let screens = submenu(menu, "在指定屏幕上显示桌面")
            for (i, display) in displays.enumerated() {
                item(
                    screens, display.localizedName, #selector(switchScreen(_:)),
                    marked: onDesktop && targetScreen == id(display), index: i)
            }
        }
        if scene.ready {
            menu.addItem(.separator())
            item(menu, s.playing ? "暂停" : "继续观赏", #selector(togglePlay))
            #if KEYAKI
            item(menu, "看列车", #selector(watchTrain))
            menu.addItem(.separator())
            #endif
            item(menu, "环境音", #selector(toggleSound), marked: s.sound)
            #if KEYAKI
            let volume = submenu(menu, "音量")
            for level in [10, 25, 40, 55, 72, 85, 100] {
                item(volume, "\(level)%", #selector(setVolume(_:)), marked: s.volume == level, index: level)
            }
            #endif
            item(menu, "低功耗模式", #selector(toggleEco), marked: s.eco)
            #if !KEYAKI
            if !onDesktop { item(menu, "隐藏界面", #selector(toggleClean), marked: s.clean) }
            menu.addItem(.separator())
            for (i, title) in s.routes.enumerated() {
                item(
                    menu, "慢游 · " + title, #selector(route(_:)), marked: s.route == i + 1 && !s.pinned,
                    index: i + 1)
            }
            let pins = submenu(menu, "定点观景")
            for (i, title) in s.stops.enumerated() {
                item(pins, title, #selector(pin(_:)), marked: s.pinned && s.preset == i + 1, index: i + 1)
            }
            if s.pinned { item(menu, "回到导览", #selector(unpin)) }
            #endif
        }
        if menu === status?.menu {
            menu.addItem(.separator())
            item(menu, "退出" + title, #selector(quit))
        }
    }
    @objc private func about() { NSApp.orderFrontStandardAboutPanel(nil) }
    @objc private func quit() { NSApp.terminate(nil) }
    @objc private func mini() { if !onDesktop { gallery.miniaturize(nil) } }
    @objc private func close() { if !onDesktop { gallery.performClose(nil) } }
    @objc private func switchScreen(_ action: NSMenuItem) {
        if displays.indices.contains(action.tag) { showDesktop(on: displays[action.tag]) }
    }
    @objc func togglePlay() { scene.apply(["playing": !scene.state.playing]) }
    @objc func toggleSound() { scene.apply(["sound": !scene.state.sound]) }
    @objc func toggleEco() { scene.apply(["eco": !scene.state.eco]) }
    #if KEYAKI
    @objc func watchTrain() { scene.apply(["time": 84, "playing": true]) }
    @objc func setVolume(_ action: NSMenuItem) { scene.apply(["volume": action.tag]) }
    #else
    @objc func toggleClean() { scene.apply(["clean": !scene.state.clean]) }
    @objc func route(_ action: NSMenuItem) { scene.apply(["route": action.tag, "still": 0]) }
    @objc func pin(_ action: NSMenuItem) { scene.apply(["still": action.tag]) }
    @objc func unpin() { scene.apply(["still": 0]) }
    #endif
}
