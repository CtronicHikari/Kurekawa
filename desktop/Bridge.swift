import AppKit
import WebKit

struct ViewState: Decodable {
    var route = 1, preset: Int? = nil
    var routes: [String] = [], stops: [String] = []
    var playing = true, sound = false, eco = false, pinned = false, clean = false
    var time = 0.0
    #if KEYAKI
    var volume = 72, fixed = true
    #endif
    var bookmark: [String: Any] {
        #if KEYAKI
        return ["playing": playing, "sound": sound, "eco": eco, "time": time, "volume": volume]
        #else
        var patch: [String: Any] = [
            "route": route, "playing": playing, "sound": sound,
            "eco": eco, "clean": clean, "time": time,
        ]
        if pinned, let preset, preset > 0 { patch["still"] = preset }
        return patch
        #endif
    }
}

@MainActor final class Bridge: NSObject, WKNavigationDelegate, WKScriptMessageHandler, WKDownloadDelegate {
    typealias Patch = [String: Any]
    var onReady: (() -> Void)?
    var onFailure: ((String) -> Void)?
    let view: WKWebView
    private(set) var state = ViewState()
    private(set) var ready = false
    private let file: URL
    private let testing: Bool
    private(set) var fullscreenRequests = 0
    private(set) var loadID = 0
    private var recovering = false
    private var restore: Patch = [:]

    // 只接收随包只读网页的通知。F 与网页右上角全屏按钮共用系统窗口动画。
    private static let script = """
        (() => {
          const post = value => window.webkit.messageHandlers.shore.postMessage(value);
          function fullscreen(e) { e.preventDefault(); e.stopImmediatePropagation(); post('fullscreen') }
          addEventListener('click', e => { if(e.target.closest?.('#full'))fullscreen(e) },true);
          addEventListener('keydown',e => {
            if(e.code==='KeyF'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey)fullscreen(e)
          },true);
          addEventListener('webglcontextlost', () => {
            if(window.kurekawa?.state)post(JSON.stringify(window.kurekawa.state()));
            post('lost');
          }, true);
          addEventListener('error',e => {
            if (e.message) post('error '+e.message.slice(0,160))
          });
          addEventListener('DOMContentLoaded',() => {
            let seen=false;
            const observe = () => {
              if (!document.hidden && !document.body.classList.contains('ready')) return;
              if (!window.kurekawa?.state || !window.kurekawa?.apply) {
                if (!seen) post('error 缺少桌面控制接口，请使用对应版本的单文件重新打包。');
                seen=true;
                return;
              }
              post(JSON.stringify(window.kurekawa.state()));
              if (!seen) {seen=true;post('ready')}
            };
            const changed = new MutationObserver(observe);
            changed.observe(document.body,{attributes:true,attributeFilter:['class']});
            for(const el of document.querySelectorAll('#mute,#play,#still'))
              changed.observe(el,{attributes:true,attributeFilter:['aria-label','aria-pressed']});
            for(const event of ['click','keyup','change','visibilitychange'])
              document.addEventListener(event,()=>setTimeout(observe,0));
            setInterval(observe,15000);
            observe();
          });
        })()
        """

    init(file: URL, testing: Bool) {
        self.file = file
        self.testing = testing
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.mediaTypesRequiringUserActionForPlayback = []
        if testing {
            config.userContentController.addUserScript(
                WKUserScript(
                    source: Kurekawa.probe,
                    injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        config.preferences.inactiveSchedulingPolicy = .throttle
        config.userContentController.addUserScript(
            WKUserScript(
                source: Self.script,
                injectionTime: .atDocumentStart, forMainFrameOnly: true))
        view = WKWebView(frame: .zero, configuration: config)
        super.init()
        config.userContentController.add(self, name: "shore")
        view.underPageBackgroundColor = NSColor(calibratedRed: 0.12, green: 0.11, blue: 0.20, alpha: 1)
        view.navigationDelegate = self
        view.autoresizingMask = [.width, .height]
        view.allowsBackForwardNavigationGestures = false
    }

    func load() {
        ready = false
        loadID += 1
        let token = loadID
        // HTML 已内嵌着色器、场景和合成器，读取权限仅覆盖该文件。
        view.loadFileURL(file, allowingReadAccessTo: file)
        if testing {
            DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in
                guard let self, !self.ready else { return }
                self.view.evaluateJavaScript(
                    "JSON.stringify([document.title,document.readyState,document.visibilityState,document.body?.className,!!window.kurekawa,window.__meter?.count])"
                ) { res, err in print("导览初始化", res ?? "无结果", err?.localizedDescription ?? "") }
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 45) { [weak self] in
            guard let self, token == self.loadID, !self.ready else { return }
            self.onFailure?("画面初始化超时。请确认这台 Mac 支持 WebGL 2，再试一次。")
        }
    }

    func apply(_ changes: Patch, completion: (() -> Void)? = nil) {
        guard ready else {
            restore.merge(changes) { _, value in value }
            return
        }
        view.callAsyncJavaScript(
            """
            const api = window.kurekawa;
            api.apply(patch);
            return JSON.stringify(api.state());
            """, arguments: ["patch": changes], in: nil, in: .page
        ) { [weak self] result in
            guard let self else { return }
            switch result {
            case .success(let value):
                if let text = value as? String { self.update(text) }
                completion?()
            case .failure(let error): self.onFailure?(error.localizedDescription)
            }
        }
    }

    private func update(_ value: String) {
        do { state = try JSONDecoder().decode(ViewState.self, from: Data(value.utf8)) } catch {
            onFailure?("导览状态无法读取。\(error)")
        }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let msg = message.body as? String else { return }
        switch msg {
        case "ready":
            ready = true
            let patch = restore
            restore = [:]
            if patch.isEmpty { onReady?() } else { apply(patch, completion: onReady) }
        case "fullscreen":
            if testing { fullscreenRequests += 1 } else { view.window?.toggleFullScreen(nil) }
        case "lost": recover()
        default:
            if msg.hasPrefix("{") { update(msg) }
            if msg.hasPrefix("error ") { onFailure?(String(msg.dropFirst(6))) }
        }
    }

    private func recover() {
        if recovering {
            onFailure?("画面进程连续停止。可尝试低功耗模式。")
            return
        }
        recovering = true
        restore = state.bookmark
        load()
        DispatchQueue.main.asyncAfter(deadline: .now() + 60) { [weak self] in self?.recovering = false }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { recover() }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation nav: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { onFailure?(error.localizedDescription) }
    }
    func webView(
        _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        let href = action.request.url
        if action.shouldPerformDownload && href?.scheme == "blob" {
            decisionHandler(.download)
        } else if href?.standardizedFileURL == file.standardizedFileURL {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
        }
    }
    func webView(
        _ webView: WKWebView, navigationAction: WKNavigationAction,
        didBecome download: WKDownload
    ) { download.delegate = self }
    func download(
        _ download: WKDownload, decideDestinationUsing response: URLResponse,
        suggestedFilename: String, completionHandler: @escaping (URL?) -> Void
    ) {
        guard let host = view.window else {
            completionHandler(nil)
            return
        }
        let save = NSSavePanel()
        save.nameFieldStringValue = suggestedFilename
        save.allowedContentTypes = [.jpeg]
        save.beginSheetModal(for: host) { result in completionHandler(result == .OK ? save.url : nil) }
    }
}
