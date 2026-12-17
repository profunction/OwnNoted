# OwnNoted

[下载日历网页版 v0.3.0](https://github.com/profunction/OwnNoted/releases/download/v0.3.0/OwnNoted-Calendar.zip) · [版本说明](https://github.com/profunction/OwnNoted/releases/tag/v0.3.0)

[下载含日历和 Whisper 的语音版](https://github.com/profunction/OwnNoted/releases/download/v0.3.0/OwnNoted-Voice.zip)

两个版本选一个即可。语音版解压后请保留整个文件夹，用 Chrome 普通窗口打开 **OwnNoted-Voice.html**。请保留旁边的 Whisper.js。点「随手记」下方的「录音转文字」，允许麦克风，讲完点「停止录音」。也可导入音频。首次加载模型需要时间和内存，转写可能出错，请核对后保存。录音和转写在本机处理。

轻量版解压后用 Chrome 普通窗口打开 **OwnNoted.html**。无需安装应用。点月历里的日期查看当天，拖动周历里的安排改期，拉动底边调整时长。3D 时钟使用 Three.js，日历使用 FullCalendar。

以下是示例周历。首次打开的日历为空。

![OwnNoted 示例周历](calendar-preview.png)

数据保存在当前浏览器。升级前请导出备份，再在新版的「备份与恢复」里恢复。闹钟需要保持页面打开、电脑唤醒并允许播放声音。

## 旧版 macOS 应用

[下载 0.2.1 测试版](https://github.com/profunction/OwnNoted/releases/tag/v0.2.1)

旧版 0.2.0 未通过 macOS 资源完整性检查，请改用新版。

适用于 macOS 13 及以上。使用 Apple 自带的 codesign 和 ditto 重新签名、打包，解压后在 macOS 上检查签名、启动应用并检查工作台。

- Apple M 系列芯片请选择 OwnNoted-arm64.zip。
- Intel 处理器请选择 OwnNoted-x64.zip。

请先将旧的 OwnNoted.app 移出下载目录，再解压新版，将应用拖入「应用程序」。不需要删除个人数据。

此测试版采用临时签名，未经 Apple Developer ID 签名或公证。自动化测试不能保证 macOS 会允许浏览器下载的应用首次启动。如果出现「已损坏」警告，请勿绕过安全检查。若仅提示无法验证开发者，请在确认来源可信后参阅 [Apple 打开应用的说明](https://support.apple.com/zh-cn/102445)。

### SHA-256

```
1371efb66578e22a02218d23d3437617c198f04efff401a908beea0313fbe9d1  OwnNoted-arm64.zip
7da324af13ca92a0ed200c408e95de10a4294611cc84c9b6790bf4faa475df34  OwnNoted-x64.zip
```
