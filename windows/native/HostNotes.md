# Windows 桌面挂接与恢复

`DesktopHost.cs` 只处理自己的壁纸窗体。请从创建该窗体的 UI 线程调用，先完成 WebView2 初始化，采用 PerMonitorV2 的无边框窗口，并传入所选屏幕的完整 `Screen.Bounds`。成功挂接会显示窗口。失败或退出挂接后由外层恢复观赏界面并重新显示，Explorer 异常重启时可能需要重建窗体。

## 两种桌面布局

核对了 [Lively 的桌面层级代码，固定提交 bbffe03](https://github.com/lively-community/lively/blob/bbffe033a85e5b4b6f65e127bd01efef72ffa703/src/Lively/Lively/Core/WinDesktopCore.cs#L147-L245) 和[维护者对 Windows 11 新布局的说明](https://github.com/lively-community/lively/issues/2074)，按观察到的层级选择挂接方式。Explorer 的 0x052C 消息和窗口层级均属私有实现，系统更新可能改变。消息设置一秒超时，实际以取得的窗口结构为准。

- 经典布局中，查找带有图标视图的顶层宿主，选择它下方的顶层 WorkerW 作父窗口。
- 新布局中，Progman 带有 WS_EX_NOREDIRECTIONBITMAP，图标视图和 WorkerW 同属它。将本程序的分层子窗口插入两者之间，复查顺序后才显示。层级异常时取消挂接，不重排系统背景窗口。
- 检查窗口所属进程和屏幕范围。使用 [MapWindowPoints](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-mapwindowpoints) 映射整个矩形，正确区分零偏移和调用失败。按 [SetParent 文档](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setparent) 分别处理父窗口与顶层、子窗口样式。通过[分层窗口的透明命中规则](https://learn.microsoft.com/en-us/windows/win32/winmsg/window-features#layered-windows)让鼠标操作穿过壁纸。没有调用系统壁纸设置，也不结束其他进程。

## 验证边界

- 在 macOS 上用 Roslyn 和 .NET Framework 4.8 引用程序集对宿主类独立编译，开启警告视为错误，编译通过。
- 另在临时目录用 .NET 10 调用同一份宿主源代码，将 P/Invoke 绑定至本地模拟函数。27 个用例通过，覆盖两类布局、负坐标副屏、零偏移、显示器越界、缺少宿主、进程不匹配、层级错误、窗口挂接失败、后台消失与二次解绑。模拟不能验证系统实际合成、WebView2 显示与输入行为。
- 真机仍需分别在 Windows 10 和 Windows 11 新布局下确认图标可点、框选和桌面右键正常、Win+D 后可见，检查上下左右放置的副屏和不同 DPI 混用，切回窗口、注销前退出、资源管理器重建后原壁纸保持不变。

## 开发者离线构建

在已执行 `npm ci` 和 `npm run build` 的项目根目录中操作。构建机使用 Python 3.9+ 和 .NET SDK 10.0.103。先将以下两份 NuGet 原包置于同一目录，保持包内字节不变。可以在联网机器上用 `dotnet nuget verify --all` 另行核对签名。

| 保存文件名 | 对应的 NuGet 原包 |
| --- | --- |
| `net48.nupkg` | [Microsoft.NETFramework.ReferenceAssemblies.net48 1.0.3](https://www.nuget.org/packages/Microsoft.NETFramework.ReferenceAssemblies.net48/1.0.3) |
| `webview2.nupkg` | [Microsoft.Web.WebView2 1.0.4402.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4402.50) |

在项目根目录运行，第三个参数为尚未创建的目录。

```sh
python3 windows/native/build.py 依赖目录 dist/Kurekawa.html dist/windows
```

脚本按 `build.py` 中的 SHA-256 核验这两份包。只读取名单中的引用程序集、运行库和许可文件，调用本机 SDK 附带的 Roslyn 编译器，不联机还原依赖。生成的页面摘要写入 `Bundle.PageHash`，`Bridge.js` 作为同名资源嵌入 EXE。256 像素原始 PNG 包入 ICO 作为应用图标。重新发布网页后请重新编译宿主，让页面摘要同步更新。

可直接分享 `dist/windows/Kurekawa-Windows-x64.zip`。相邻的 `Kurekawa-Windows-x64` 文件夹供逐项核验。压缩包内仅有桌面应用、固定机位网页、三个运行库文件、说明与三个许可文件。终端仍需要 Windows 自身的 .NET Framework 4.8 和 WebView2 运行时。相同输入和工具链下，脚本固定编译器选项、ZIP 文件名顺序、属性和时间戳。使用不同版本编译器、压缩库或行尾转换可能改变校验值。
