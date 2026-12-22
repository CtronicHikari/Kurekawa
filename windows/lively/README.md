# 暮川町 · 榉树下 · Lively 兼容包

用户操作见 [README.txt](README.txt)。此包只含定点页面、原有实拍图、Lively 元数据和说明。使用本机安装的 Lively Wallpaper 承载，页面不连接外部服务。环境音走浏览器内的程序合成。

## 构建与复测

在仓库根目录运行以下命令。导入包应指定尚未存在的文件名。

```sh
npm ci
npm run build
python3 windows/lively/build.py dist/Kurekawa.html dist/Kurekawa-Lively.zip
node --test tests/lively.test.js
```

- 可在输出文件名后附加一张同机位 JPEG 的路径。默认 [thumbnail.jpg](thumbnail.jpg) 取自第 21 版定点场景 93 秒处，来自 1440×810 的 Chrome 画面。首次加载、图形设备中断或缺少 WebGL 2 时显示该静态图。
- 入口沿用定点页原有模块，额外插入桌面样式与 [bridge.js](bridge.js)。宿主可在页面载入前分发属性。按低功耗、暂停和音量的最新设置初始化。Lively 的暂停、用户的暂停、页面隐藏以及图形设备丢失中任一条件成立时暂停时钟，只在全部解除后播放。
- 程序云图只在场景创建时预先绘制。在开发自检中，强制丢失图形上下文后只重绘帧会失去云层和部分倒影。现在收到恢复通知后重新载入本地页面。会话存储可用时单次恢复原时刻和设置，宿主还原的选项优先。若反复丢失设备，可能仅显示静态图。请检查渲染环境后重新打开。
- 为排查宿主和网页的差异，可把 ZIP 解到新目录，浏览器打开 index.html，控制台调用 `livelyPropertyListener('eco', false)`、`livelyPropertyListener('paused', true)`、`livelyPropertyListener('volume', 24)` 和 `livelyWallpaperPlaybackChanged('{"IsPaused":false}')`。用 `kurekawa.state()` 核对固定镜头、音量、播放和时间。普通浏览器可能要求交互后才允许音频。网页模拟不能确认 Windows 实际导入和桌面层级。

## 官方格式资料

- 导入时把 ZIP 拖入壁纸库。[Lively 导入说明](https://github.com/lively-community/lively/wiki/Lively-Wallpaper-File)与[项目维护者对 ZIP 根目录的说明](https://github.com/lively-community/lively/issues/2891)
- 入口使用 Type 1 及相对路径。核对了[项目维护者的网页壁纸示例](https://github.com/rocksdanister/depthmap-wallpaper/blob/main/LivelyInfo.json)、[元数据定义](https://github.com/lively-community/lively/blob/core-separation/src/Lively/Lively.Models/LivelyInfoModel.cs)及[导入代码](https://github.com/lively-community/lively/blob/core-separation/src/Lively/Lively.Common/Factories/WallpaperLibraryFactory.cs)。
- 按 [Lively 自定义 API](https://github.com/lively-community/lively/wiki/Web-Guide-IV-%3A-Interaction) 使用 checkbox 和 slider 控件，按[暂停通知](https://github.com/lively-community/lively/wiki/Web-Guide-V-%3A-System-Data)设置 `--pause-event true`。无需系统声音采集权限。
- 元数据 AppVersion 参考[稳定版 2.2.1.0](https://github.com/lively-community/lively/releases/tag/v2.2.1.0)，并非最低运行版本实测。建议从[最新版发布页](https://github.com/lively-community/lively/releases/latest)或 Microsoft Store 安装，选择 [Edge WebView2 播放器](https://github.com/lively-community/lively/wiki/Web-Player)。
