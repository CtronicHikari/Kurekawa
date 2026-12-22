import AppKit
import WebKit

private struct SmokeFailure: Error, CustomStringConvertible {
    let description: String
    init(_ text: String) { description = text }
}

extension Kurekawa {
    // 仅测试进程注入。无声测量 Web Audio，总线后增加一个零增益节点，不让测试声音进扬声器。
    // 在画布交付系统合成前取一帧，避免 WebGL 默认交换缓冲区在下一帧被清空。
    static let probe = """
        (() => {
          const play = AudioNode.prototype.connect;
          window.__meter = {samples:0,signal:0, count:0, requested:false};
          const m=window.__meter;
          AudioNode.prototype.connect=function(dest,...args) {
            if(dest===this.context.destination){
              const node=this.context.createAnalyser(), blank=this.context.createGain();
              blank.gain.value=0;
              play.call(this,node);play.call(node,blank);play.call(blank,dest);
              m.analyser=node;return dest;
            }
            return play.call(this,dest,...args)
          };
          // 屏幕帧只计算实际绘制到默认缓冲的 rAF。低功耗丢弃的回调不算一帧。
          const api=WebGL2RenderingContext.prototype;
          const bind=api.bindFramebuffer;
          let screen=true, painted=false;
          api.bindFramebuffer=function(target,fb) {
            if(target!==this.READ_FRAMEBUFFER) screen=fb===null;
            return bind.call(this,target,fb);
          };
          for(const name of ['drawElements','drawArrays']){
            const draw=api[name];
            api[name]=function(...args) {
              if(screen)painted=true;
              return draw.apply(this,args);
            };
          }
          document.addEventListener('visibilitychange',()=>{if(m.timing&&document.hidden)m.timing.hidden++});
          const request=window.requestAnimationFrame.bind(window);
          window.requestAnimationFrame=cb=>request(t=>{
            painted=false;
            cb(t);
            if(!painted)return;
            const a=m.timing;
            if(m.stationary){
              const s=window.kurekawa.state(), anchor=m.stationary;
              const drift=Math.max(...anchor.camera.map((v,i)=>Math.abs(v-s.camera[i])));
              anchor.max=Math.max(drift,anchor.max);
              anchor.frames++;
              if(!s.fixed||!s.pinned||!s.clean||drift!==0)anchor.moved++;
            }
            if(a){
              const sec=window.kurekawa.state().time;
              if(sec+1<a.time)a.wraps++;
              if(a.stamp)a.intervals.push(t-a.stamp);
              a.time=sec;
              a.stamp=t;
            }
            const canvas=document.querySelector('canvas');
            const gl=canvas?.getContext('webgl2');
            if(!gl||gl.isContextLost())return;
            m.count++;
            if(m.requested) {
              m.requested=false;
              const pixels=new Uint8Array(4), grid=[];
              for(let x=1;x<7;x++)for(let y=1;y<5;y++) {
                gl.readPixels(Math.floor(x*canvas.width/7),Math.floor(y*canvas.height/5),
                              1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
                grid.push(pixels[0]*65536+pixels[1]*256+pixels[2]);
              }
              m.colors=new Set(grid).size;
              m.photo=canvas.toDataURL('image/jpeg',.94);
            }
            if(m.analyser){
              const left=new Float32Array(512);m.analyser.getFloatTimeDomainData(left);
              m.samples++;if(left.some(x=>Math.abs(x)>.000001))m.signal++;
            }
          });
        })()
        """

    private func wait(_ expression: String, _ label: String) async throws {
        for _ in 0..<75 {
            if try await scene.view.evaluateJavaScript("!!(" + expression + ")") as? Bool == true { return }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        throw SmokeFailure(label)
    }
    private func read(_ expression: String) async throws -> String {
        guard let text = try await scene.view.evaluateJavaScript("JSON.stringify(" + expression + ")") as? String
        else {
            throw SmokeFailure(expression)
        }
        return text
    }
    private func time() async throws -> Double {
        guard let t = Double(try await read("kurekawa.state().time")) else { throw SmokeFailure("时间无法读取") }
        return t
    }
    private func sample(_ name: String) async throws {
        _ = try await scene.view.evaluateJavaScript("__meter.colors=0;__meter.requested=true")
        try await wait("!__meter.requested && __meter.colors>8", "WebGL 可见帧取色失败")
        let evidence = try await read(
            "[document.visibilityState,__meter.colors,__meter.count,document.querySelector('canvas').width,document.querySelector('canvas').height,kurekawa.state()]"
        )
        print(name, evidence)
        if let arg = CommandLine.arguments.firstIndex(of: "--proof"), arg + 1 < CommandLine.arguments.count {
            let base = URL(fileURLWithPath: CommandLine.arguments[arg + 1], isDirectory: true)
            if let data = try await scene.view.evaluateJavaScript("__meter.photo.split(',')[1]") as? String,
                let image = Data(base64Encoded: data)
            {
                try image.write(to: base.appendingPathComponent(name + ".jpg"), options: .withoutOverwriting)
            } else {
                throw SmokeFailure("无有效导览帧")
            }
        }
        _ = try await scene.view.evaluateJavaScript("__meter.photo=null")
    }

    private func soak() async throws {
        guard soakSeconds > 0 else { return }
        _ = try await scene.view.evaluateJavaScript(
            """
            __meter.timing={start:performance.now(),stamp:0,intervals:[],hidden:0,wraps:0,
                             first:kurekawa.state().time,time:kurekawa.state().time};true
            """)
        for elapsed in stride(from: 0, to: soakSeconds, by: 5) {
            try await Task.sleep(nanoseconds: UInt64(min(soakSeconds - elapsed, 5)) * 1_000_000_000)
            if (elapsed + 5) % 30 == 0 || elapsed + 5 >= soakSeconds {
                print(
                    "桌面运行",
                    try await read(
                        "[Math.round(performance.now()-__meter.timing.start),document.visibilityState,__meter.timing.intervals.length,__meter.timing.time]"
                    ))
            }
        }
        let result = try await read(
            """
            (() => {
              const a=__meter.timing, t=(performance.now()-a.start)/1000, vals=a.intervals.sort((a,b)=>a-b);
              const q=p=>vals[Math.floor(p*(vals.length-1))];
              const info={seconds:t,frames:vals.length+1,fps:(vals.length+1)/t,
                  p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),hidden:a.hidden,from:a.first,
                  to:a.time,wraps:a.wraps,over100:vals.filter(x=>x>100).length};
              const ok=vals.length>t*5 && !a.hidden && (t<220||a.wraps>0);
              __meter.passed=ok;
              __meter.timing=null;
              return info;
            })()
            """)
        print("桌面长测", result)
        try await wait("__meter.passed", "桌面未完成持续可见播放或循环")
        try await sample("长测结束")
    }

    // 只模拟本测试进程的画布丢失。通过浏览器标准扩展触发，核对重载后路线及定点。
    private func verifyRecovery() async throws {
        let old = scene.loadID
        #if KEYAKI
        scene.apply(["eco": true, "time": 92.5, "volume": 40])
        try await wait("kurekawa.state().volume===40 && kurekawa.state().eco", "准备恢复检查失败")
        #else
        scene.apply(["route": 2, "still": 4, "eco": true, "clean": true, "time": 92.5])
        try await wait("kurekawa.state().route===2 && kurekawa.state().preset===4", "准备恢复检查失败")
        #endif
        let ok = try await scene.view.evaluateJavaScript(
            """
            (() => {
              const gl=document.querySelector('canvas').getContext('webgl2');
              const test=gl.getExtension('WEBGL_lose_context');
              if(!test)return false;
              test.loseContext();return true;
            })()
            """)
        guard ok as? Bool == true else { throw SmokeFailure("WebKit 未开放上下文丢失模拟扩展") }
        for _ in 0..<300 {
            if scene.ready && scene.loadID > old { break }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        guard scene.ready && scene.loadID == old + 1 else { throw SmokeFailure("上下文未恢复") }
        #if KEYAKI
        try await wait(
            "kurekawa.state().fixed && kurekawa.state().volume===40 && kurekawa.state().eco && kurekawa.state().time>=92.5",
            "上下文重载后固定机位状态未恢复")
        #else
        try await wait(
            "kurekawa.state().route===2 && kurekawa.state().preset===4 && kurekawa.state().clean && kurekawa.state().eco && kurekawa.state().time>=92.5",
            "上下文重载后状态未恢复")
        #endif
        try await sample("上下文恢复")
    }

    #if KEYAKI
    private func checkTrain(_ menu: NSMenu) async throws {
        guard let train = menu.item(withTitle: "看列车"),
            let volumes = menu.item(withTitle: "音量")?.submenu,
            let volume = volumes.item(withTitle: "25%"),
            train.action == #selector(watchTrain), volume.action == #selector(setVolume(_:)),
            !menu.items.contains(where: { row in ["慢游", "定点", "导览", "隐藏"].contains { row.title.contains($0) } })
        else { throw SmokeFailure("固定版菜单不符") }
        menu.performActionForItem(at: menu.index(of: train))
        try await wait("kurekawa.state().playing && kurekawa.state().time>=84 && kurekawa.state().time<85",
                       "看列车未从第 84 秒开始播放")
        try await sample("看列车")
        volumes.performActionForItem(at: volumes.index(of: volume))
        try await wait("kurekawa.state().volume===25 && !kurekawa.state().sound", "静音预选音量失败")
        try await wait("kurekawa.state().time>=89", "列车未接近")
        try await wait("kurekawa.state().time>=93 && Number.isFinite(kurekawa.state().trainX)", "列车未到桥面")
        let x = try await read("kurekawa.state().trainX")
        try await sample("列车过桥")
        try await wait("kurekawa.state().trainX>\(x)+20", "列车停滞")
    }

    private func checkStationaryLoop() async throws {
        scene.apply(["time": 215.3])
        try await wait("kurekawa.state().time>215 && kurekawa.state().trainX===null", "跨圈前列车位置异常")
        try await sample("跨圈前")
        try await wait("kurekawa.state().time<2 && kurekawa.state().trainX===null", "换圈时列车位置异常")
        try await sample("跨圈后")
        try await wait("__meter.stationary.frames>=25 && __meter.stationary.moved===0", "桌面相机偏移")
        print("桌面逐帧核对相机", try await read("__meter.stationary"))
        _ = try await scene.view.evaluateJavaScript("__meter.stationary=null")
    }
    #endif

    func runSmoke() async {
        do {
            try await wait(
                "kurekawa.state().playing&&!kurekawa.state().sound&&kurekawa.state().time>.2", "首次播放失败")
            try await sample("观赏窗口")
            // 实测页面通向原生全屏的两个入口。此处不让系统切换用户当前空间。
            _ = try await scene.view.evaluateJavaScript(
                """
                document.getElementById('full').click();
                window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF'}))
                """)
            try await Task.sleep(nanoseconds: 200_000_000)
            guard scene.fullscreenRequests == 2 else { throw SmokeFailure("全屏事件未送达") }
            print("原生全屏事件", scene.fullscreenRequests, "次，自检不切换系统空间")
            #if KEYAKI
            try await wait(
                "kurekawa.state().fixed && kurekawa.state().time>=72 && kurekawa.state().time<80 && kurekawa.state().eco && kurekawa.state().camera.length===6",
                "非榉树下的初始状态")
            #else
            guard scene.state.routes.count >= 2, !scene.state.stops.isEmpty else { throw SmokeFailure("路线缺失") }
            #endif
            let menu = NSMenu()
            menuNeedsUpdate(menu)
            guard menu.items.contains(where: { $0.title == "低功耗模式" }) else { throw SmokeFailure("菜单缺失") }
            toggleDesktop()
            try await wait("kurekawa.state().clean&&kurekawa.state().eco&&!kurekawa.state().sound", "桌面选项未生效")
            guard onDesktop, gallery.isVisible == false, wallpaper.isVisible, scene.view.window === wallpaper,
                wallpaper.ignoresMouseEvents, wallpaper.level.rawValue > Int(CGWindowLevelForKey(.desktopWindow)),
                wallpaper.level.rawValue < Int(CGWindowLevelForKey(.desktopIconWindow)),
                !wallpaper.canBecomeKey, wallpaper.collectionBehavior.contains(.canJoinAllSpaces)
            else { throw SmokeFailure("桌面窗口层级不正确") }
            print("桌面层", wallpaper.level.rawValue, "鼠标穿透", wallpaper.ignoresMouseEvents)
            try await sample("桌面")
            #if KEYAKI
            _ = try await scene.view.evaluateJavaScript(
                "__meter.stationary={camera:kurekawa.state().camera,frames:0,max:0,moved:0};true")
            #endif
            toggleEco()
            try await wait("!kurekawa.state().eco", "退出低功耗失败")
            try await Task.sleep(nanoseconds: 200_000_000)
            let size = "[document.querySelector('canvas').width,document.querySelector('canvas').height]"
            let actual = try await read(size)
            toggleEco()
            try await wait("kurekawa.state().eco", "恢复低功耗失败")
            try await Task.sleep(nanoseconds: 200_000_000)
            print("桌面标准和低功耗画布", actual, try await read(size))
            let start = try await time()
            try await wait("kurekawa.state().time > \(start+0.55)", "桌面时间未推进")
            try await soak()
            wallpaper.orderOut(nil)
            try await wait("document.hidden", "未收到遮挡")
            let stop = try await time()
            try await Task.sleep(nanoseconds: 800_000_000)
            let held = try await time()
            guard abs(held - stop) < 0.04 else { throw SmokeFailure("隐藏时仍在推进") }
            wallpaper.orderFrontRegardless()
            try await wait("!document.hidden&&kurekawa.state().time>\(held+0.4)", "桌面未恢复")
            print("隐藏停驻及重显", stop, held, try await time())
            #if KEYAKI
            togglePlay()
            try await wait("!kurekawa.state().playing", "看列车前暂停失败")
            menuNeedsUpdate(menu)
            print("桌面菜单", menu.items.map(\.title))
            try await checkTrain(menu)
            #else
            let action = NSMenuItem()
            action.tag = 2
            route(action)
            try await wait("kurekawa.state().route===2 && !kurekawa.state().pinned", "路线切换失败")
            action.tag = 1
            pin(action)
            try await wait("kurekawa.state().pinned", "定点观景失败")
            let pinTime = try await time()
            try await wait("kurekawa.state().time > \(pinTime+0.5) && kurekawa.state().pinned", "定点时环境未推进")
            try await sample("彼岸定点")
            let total = scene.state.stops.count
            guard total >= 4 else { throw SmokeFailure("第二路线未列出四个观赏点") }
            for j in 2...total {
                action.tag = j
                pin(action)
                try await wait("kurekawa.state().preset === \(j) && kurekawa.state().pinned", "定点 \(j) 未切换")
            }
            print("第二路线逐站切换", total, "处")
            scene.apply(["time": 92.85, "still": 4])
            try await wait("kurekawa.state().preset===4 && kurekawa.state().time>=93", "未到彼岸桥头")
            try await sample("彼岸过桥")
            unpin()
            try await wait("!kurekawa.state().pinned", "未返回导览")
            #endif
            toggleSound()
            try await wait("kurekawa.state().sound && __meter.signal>=2", "无可测音频")
            toggleSound()
            try await wait("!kurekawa.state().sound", "未关闭声音")
            print("手动启声后静音，非零信号采样数", try await read("__meter.signal"))
            workspaceEvent(Notification(name: NSWorkspace.willSleepNotification))
            workspaceEvent(Notification(name: NSWorkspace.screensDidSleepNotification))
            try await wait("!kurekawa.state().playing", "休眠时未停止")
            workspaceEvent(Notification(name: NSWorkspace.didWakeNotification))
            try await wait("!kurekawa.state().playing", "提前唤醒")
            workspaceEvent(Notification(name: NSWorkspace.screensDidWakeNotification))
            try await wait("kurekawa.state().playing", "屏幕恢复时未继续")
            togglePlay()
            try await wait("!kurekawa.state().playing", "手动暂停失败")
            workspaceEvent(Notification(name: NSWorkspace.screensDidSleepNotification))
            workspaceEvent(Notification(name: NSWorkspace.screensDidWakeNotification))
            try await Task.sleep(nanoseconds: 300_000_000)
            try await wait("!kurekawa.state().playing", "唤醒覆盖了手动暂停")
            togglePlay()
            try await wait("kurekawa.state().playing", "恢复失败")
            print("模拟屏幕、系统休眠和唤醒通知，遵循用户暂停状态")
            #if KEYAKI
            try await wait("kurekawa.state().time>=99", "列车驶离超时")
            try await wait("kurekawa.state().trainX===null", "列车未退出场景")
            try await sample("驶远")
            try await checkStationaryLoop()
            toggleDesktop()
            try await wait(
                "kurekawa.state().clean && !kurekawa.state().sound && kurekawa.state().eco && kurekawa.state().fixed && kurekawa.state().volume===25",
                "固定版返回窗口状态不符")
            guard !onDesktop, !wallpaper.isVisible, scene.view.window === gallery else {
                throw SmokeFailure("固定版还原窗口失败")
            }
            try await sample("回到窗口")
            #else
            toggleDesktop()
            try await wait(
                "!kurekawa.state().clean && !kurekawa.state().sound && !kurekawa.state().eco", "窗口偏好未恢复")
            guard !onDesktop, !wallpaper.isVisible, scene.view.window === gallery else {
                throw SmokeFailure("还原窗口失败")
            }
            scene.apply(["route": 1, "still": 0, "time": 215.65])
            try await wait("kurekawa.state().time>215 && kurekawa.state().route===1", "定位失败")
            try await wait("kurekawa.state().time<2", "未跨圈")
            try await sample("跨圈")
            #endif
            if CommandLine.arguments.contains("--recover") { try await verifyRecovery() }
            smokeComplete = true
            print(gallery.title, "原生应用静音自检通过", separator: "　")
            NSApp.terminate(nil)
        } catch { fail(String(describing: error)) }
    }
}
