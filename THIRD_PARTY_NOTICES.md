# 第三方声明与致谢

《暮川町》的项目许可见 [LICENSE](LICENSE)。以下组件与参考作品保留各自的权利和许可条件。

## 画面灵感

感谢抖音创作者 [plan 的河岸街景作品](https://www.douyin.com/video/7720097718802140459)。本项目参考了黄昏街道、河面倒影和高架列车的画面氛围。建筑、植被、天空、列车、动画和环境音由本项目代码生成。项目未收录参考视频，也未从中提取模型、贴图或声音。原视频的权利仍归其权利人所有。

## Three.js

项目使用 [three 0.169.0](https://www.npmjs.com/package/three/v/0.169.0) 的模块构建及同版本的 `Reflector.js`。单文件网页包含下列许可原文。重新分发这些组件时请保留版权与许可声明。

```text
The MIT License

Copyright © 2010-2024 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## Windows 桌面组件

- 独立桌面程序使用 [Microsoft.Web.WebView2 1.0.4402.50](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4402.50)。Windows 分享包的 `Kurekawa-Windows-x64/` 目录包含 `Microsoft.Web.WebView2.Core.dll`、`Microsoft.Web.WebView2.WinForms.dll` 与 `WebView2Loader.dll`。重新分发这些组件时，请随附同目录下的 `licenses/WebView2-LICENSE.txt` 和 `licenses/WebView2-NOTICE.txt`，保留其原文。该目录还提供 `licenses/Three-LICENSE.txt`。
- [Microsoft.NETFramework.ReferenceAssemblies.net48 1.0.3](https://www.nuget.org/packages/Microsoft.NETFramework.ReferenceAssemblies.net48/1.0.3) 仅供编译使用。Windows 分享包未附带这些引用程序集、.NET Framework 或 [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) 安装程序。
- `Kurekawa-Lively.zip` 是供 [Lively Wallpaper](https://github.com/lively-community/lively) 导入的网页壁纸。包内包含网页、缩略图、配置和说明。Lively Wallpaper 需另行取得。兼容性资料见 [Lively 接入说明](windows/lively/README.md)和 [Windows 桌面挂接说明](windows/native/HostNotes.md)。

## macOS 桌面组件

Mac 应用调用 macOS 提供的 AppKit、WebKit 等系统框架。分享包内的离线网页与应用内嵌网页均包含以上 Three.js 许可。

本项目由社区独立制作。提及第三方平台与组件仅为说明致谢、兼容性和依赖关系。
