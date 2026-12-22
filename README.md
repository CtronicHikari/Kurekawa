# 暮川町 · Kurekawa

**[在线预览](https://ctronichikari.github.io/Kurekawa/)　·　[沿河慢游](https://ctronichikari.github.io/Kurekawa/tour.html)　·　[下载动态壁纸](https://github.com/CtronicHikari/Kurekawa/releases/latest)**

在榉树下，等一班穿过晚霞的电车。打开实景后约 21 秒，第一班车经过桥心。此后每播放 3 分 36 秒就有一班。戴上耳机，点「开启声音」，可以听见车轮从左岸靠近、过桥、驶远。

[![暮川町河岸的晚霞，列车驶过高架桥，灯光映在水面](docs/cover.jpg)](https://ctronichikari.github.io/Kurekawa/)

## 把晚霞听完

- [榉树下 · 固定镜头](https://ctronichikari.github.io/Kurekawa/wallpaper.html)　树叶、河面和灯光随时间变化。默认静音，开启低功耗。
- [暮色导览 · 舒缓运镜](https://ctronichikari.github.io/Kurekawa/tour.html)　沿河穿过小镇，可在喜欢的地方停留。
- [竖屏短片 · 48 秒](https://github.com/CtronicHikari/Kurekawa/releases/download/v21.0.0/Kurekawa-Short.mp4)　1080 × 1920，含立体声。约 135 MB。

## 下载与使用

| 选择 | 操作 |
| --- | --- |
| [Windows 10 / 11 · x64 分享包](https://github.com/CtronicHikari/Kurekawa/releases/download/v21.0.0/Kurekawa-Windows.zip) | 解压外层 ZIP，打开子目录中的 Kurekawa.exe，按 F8。双击托盘的落日图标回到窗口。包内也有 Lively 导入包。 |
| [Lively Wallpaper 单独导入包](https://github.com/CtronicHikari/Kurekawa/releases/download/v21.0.0/Kurekawa-Lively.zip) | 已安装 [Lively](https://github.com/lively-community/lively/releases/latest) 的用户可将此 ZIP 原样拖入壁纸库。 |
| [Apple 芯片 Mac · macOS 14+](https://github.com/CtronicHikari/Kurekawa/releases/download/v21.0.0/Kurekawa-macOS.zip) | 解压，打开「榉树下」，按 ⌘D。菜单栏的树形图标可切换声音和返回窗口。 |
| [循环视频壁纸 · MP4](https://github.com/CtronicHikari/Kurekawa/releases/download/v21.0.0/Kurekawa-Wallpaper.mp4) | 1920 × 1080，30 帧/秒，含环境声，约 440 MB。可导入支持视频的壁纸软件。 |

Windows 独立版依赖 .NET Framework 4.8 和 [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。独立版未签名，两种 Windows 方案均待实机验证。Mac 应用为本地签名，未经 Apple 公证。若系统阻止运行，请保留安全防护，可用浏览器打开包内的 Kurekawa.html。发布文件可用 [SHA-256 清单](https://github.com/CtronicHikari/Kurekawa/releases/download/v21.0.0/SHA256SUMS.txt)核对。

## 本地开发

使用 Node.js 22 或更新版本。运行全套测试还需要 Python 3。实景需要支持 WebGL 2 的浏览器。

```sh
git clone https://github.com/CtronicHikari/Kurekawa.git
cd Kurekawa
npm ci
npm run build
npm test
npm start
```

- 本机调试可打开 [固定机位](http://127.0.0.1:4176/wallpaper/) 或 [自动导览](http://127.0.0.1:4176/)。
- 离线版可双击 `dist/Kurekawa.html` 和 `dist/tour.html`。固定机位下，T 看列车，M 开关环境声，E 切换低功耗，F 全屏，空格暂停或继续。
- [桌面打包、影片取景与编码](wallpaper/README.md)　·　[Mac 宿主](desktop/README.md)　·　[Windows 宿主](windows/native/HostNotes.md)　·　[Lively 接入](windows/lively/README.md)

## 画面与声音

小镇由 Three.js 和自定义着色器绘制。建筑、树木、列车和街道用代码搭建。水面会映出桥上驶过的车窗。Web Audio 根据列车与听音位置的关系合成车轮声与河岸环境声。场景中没有行人、对白或配乐。

| 想了解 | 从这里读起 |
| --- | --- |
| 固定取景、街道时钟和列车 | [frame.js](wallpaper/frame.js) · [player.js](wallpaper/player.js) · [pace.js](src/pace.js) · [rail.js](src/rail.js) |
| 天光、波纹、树影 | [sky.js](src/sky.js) · [water.js](src/water.js) · [grove.js](src/grove.js) |
| 列车声音、左右声场 | [railvoice.js](src/railvoice.js) · [sound.js](src/sound.js) |
| 48 秒长镜与循环接缝 | [film.mjs](wallpaper/film.mjs) · [export.mjs](wallpaper/export.mjs) |

主页由 GitHub Pages 从 `main` 的 `docs/` 发布。场景改动后，运行 `npm run build`，把 `dist/Kurekawa.html` 和 `dist/tour.html` 分别同步为 `docs/wallpaper.html` 与 `docs/tour.html`，再检查预览。

## 许可与致谢

项目原创代码采用 [MIT 许可](LICENSE)。感谢抖音作者 [plan 的作品](https://www.douyin.com/video/7720097718802140459)带来的画面灵感。Three.js、微软组件和参考作品的权利与声明见[第三方说明](THIRD_PARTY_NOTICES.md)。
