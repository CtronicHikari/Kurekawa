# 暮川町 · 榉树下

## 本地预览

使用 Node.js 22 或更新版本，在项目根目录执行。

```sh
npm ci
npm run build
npm start
```

用支持 WebGL 2 的浏览器访问[树下的固定机位](http://127.0.0.1:4176/wallpaper/)或[河岸导览](http://127.0.0.1:4176/)。关闭服务后可直接双击 `dist/Kurekawa.html` 和 `dist/tour.html`。构建时包含 Three.js 及其许可，打开页面无需下载远程资源。

固定版中按 T 看列车、M 开关声音、E 切换低功耗、F 全屏、空格暂停或继续。默认静音。起始时间为场景第 72 秒，桥心过车在第 93 秒。每播放 216 秒有一班车经过。相机和听音位置固定在河边，改变窗口尺寸时按画幅适配。树叶与水波沿连续的时钟运行。

## 桌面应用

在完成网页构建后，选择平台。打包工具只写入全新输出目录或文件，再次构建时请更换目录名。

### macOS

安装 Xcode 命令行工具后运行 `desktop/build.sh --keyaki dist/mac`。分享包为 `dist/mac/暮川町-榉树下-Mac分享包.zip`。产物使用本机架构和本地临时签名。完整的构建和自检步骤见 [Mac 宿主说明](../desktop/README.md)。

### Windows

若只使用 Lively，按 [Lively 说明](../windows/lively/README.md)单独生成导入包。以下命令将 Lively 导入包和 x64 程序合在一个 ZIP 中。

请先按 [独立程序的构建说明](../windows/native/HostNotes.md)准备 Python 3.9+、.NET SDK 和两份 NuGet 包。示例将 `net48.nupkg` 和 `webview2.nupkg` 放在项目内的 `deps` 文件夹。Windows 上的 Python 命令可能是 `python` 或 `py -3`。

```sh
python3 windows/native/build.py deps dist/Kurekawa.html dist/windows
python3 windows/lively/build.py dist/Kurekawa.html dist/windows/Kurekawa-Lively.zip
python3 windows/share.py dist/windows dist/share
```

分享包为 `dist/share/暮川町-榉树下-Windows分享包.zip`。其中含可直接拖入 Lively 的 ZIP、独立应用和使用说明。用 `node windows/check.mjs dist/windows/Kurekawa-Windows-x64/Kurekawa.html dist/check` 在独立 Chromium 进程中模拟 WebView2 消息。该测试只检查页面与消息，桌面图层和鼠标操作仍需 Windows 实机验证。

## 录制影片

取景要用桌面 Chrome、WebGL 2 和本机回环端口。可通过环境变量 `CHROME` 指定 Chrome 可执行文件。编码需要带有 libx264 和 AAC 支持的 FFmpeg，以及 ffprobe。下列命令从项目根目录执行。每组图像要占用数 GB 临时空间，建议先拍少量画面检查。

| 取景类型 | 命令 |
| --- | --- |
| 榉树下，过桥前中后 | `node tools/film.mjs wall frames/wall 72 93 105` |
| 竖片每两秒一张 | `node tools/film.mjs probe frames/probe` |
| 导览，指定场景时间 | `node tools/film.mjs photos frames/tour 0 93 215.9` |

生成 216 秒横屏壁纸。以下两行分别为取景和编码，取景完成后再开始编码。

```sh
node tools/film.mjs loop frames/loop
node tools/screen.mjs frames/loop
```

生成 48 秒竖片。2160×3840 取景后下采样为 1080×1920。

```sh
node tools/film.mjs one frames/one
node tools/screen.mjs frames/one
```

两支影片默认写入 `dist/`。编码命令接受可选的第二个参数作为输出目录。若中断，使用同一取景命令和目录可以续拍。调整取景脚本、相机或画质参数后请改用新的帧目录，时间表和页面摘要只能覆盖原始网页与采样时间的差异。

在清理取景帧前检查接缝和成片，取样图也应指定尚未使用的文件名。

```sh
node tools/keyaki-seam.mjs frames/loop dist/seam.json
node tools/audit.mjs dist/暮川町-榉树下-循环壁纸.mp4 --sheet dist/loop.jpg
node tools/audit.mjs dist/暮川町-把晚霞听完-长镜版.mp4 --sheet dist/portrait.jpg
```

固定版河面始终在画面内，导出时将两组同向移动的水波混合，保留同一幅倒影。视频第 144 秒是场景时钟经过零点的时刻。每 480 帧重载一次取景页，并在保存前预先绘制 36 帧，让时间抗锯齿的历史稳定下来。接缝工具使用编码前的 JPEG，比对起点、场景零点和分批处的帧差。成片检查另外覆盖时间戳、黑帧、声音和首尾连续性。
