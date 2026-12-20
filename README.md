# OwnNoted

个人工作台。日程、笔记、任务看板、白板和每日回顾共用一份 SQLite 数据。AI 助手通过本机 llama.cpp 调用 Qwen3 0.6B，基于最近编辑的 20 条记录的摘要回答问题。小模型可能答错，不会自动修改任务。

## 启动

在项目根目录使用 Python 3.12、Docker、Bash、curl 和 sha256sum。

```bash
bash setup-ai.sh
bash start.sh
```

安装脚本从 Docker Hub 的 ai/qwen3:0.6B-Q4_K_M 下载模型并校验 SHA-256，使用固定摘要的 llama.cpp 容器镜像。应用监听本机 8080，模型监听本机 18081。只需要非 AI 功能时可单独运行 `python3 server.py`。停止模型用 `docker stop ownnoted-model`。如果迁移目录，需要重新创建对应的模型容器以更新挂载路径。

单用户开发环境，没有账号隔离。不要直接暴露到公网。数据保存在 ownnoted.sqlite，停止服务后可复制备份。测试使用单独的临时数据库。

## 使用

- 随手记第一行是标题。保存笔记后点正文可改为定时任务，选择日期和开始时间。每块 25 分钟，不能重叠。排期后需要手动开始专注。
- 看板按状态分列。白板上拖动卡片顶部移动位置。改正文会更新所有视图。
- 完整专注一次可存 15 分钟自由时间。每次兑换扣除 15 分钟，中途重置不退回。独立闹钟可以设置 1 到 25 分钟，不花奖励。
- 使用前点击试听，刷新后重新试听。保持页面开启、设备清醒、声音打开。锁屏、浏览器休眠、断电或云环境停止都可能影响提醒。重要叫醒请使用系统闹钟。
- 在安装了 Python Playwright 和 Chromium 的云开发环境运行 `python3 tests/smoke.py`。测试需要本地模型运行和空闲的 18083 端口，使用加速时间验证计时。

## 0.2 更新

- 在「每轮 +15 分钟 · 设置」中分别设置下轮奖励与单次兑换时长，各 1 到 180 分钟。历史按完成时获得的奖励统计，旧记录按 15 分钟计算。
- Agents 支持多个手动管理的项目。发送文字、截图，或用 `/todo 联系客户` 新建待办。项目分组不提供权限隔离，记录同时出现在全局笔记和白板。网页 AI 查询会排除有项目归属的记录。未发送的草稿只在当前页面暂存。
- 普通笔记和项目记录每条可附 6 张 JPEG、WebP 或 PNG，支持拖放与粘贴。图片用 Compressor.js 1.2.1 转为最长边 1920 像素的 JPEG 副本，每张压缩后不超过 2 MB。点击可用 medium-zoom 1.1.0 查看。第三方许可在 public/vendor。测试命令为 `python3 tests/agents.py`。

## Mac 桌面版

适用于 macOS 13 及以上。解压与芯片匹配的 zip，将 OwnNoted.app 拖进「应用程序」。这是本地测试版，仅有 ad hoc 签名，未经 Apple Developer ID 签名和公证。macOS 可能阻止启动。

独立版使用 Electron 45.8.1 与本机 SQLite，无须启动 Docker 或 Python。数据位于用户的 Application Support 目录下 OwnNoted/ownnoted.sqlite，不会自动同步到网页。此版本没有聊天模型。通过 sherpa-onnx 2.0.4 和多语言 Whisper Base 在本机转写，首次录音需授权麦克风。停止录音或选择音频后自动转写。单次最长 3 分钟，文件不超过 30 MB，约每 28 秒分段，可能漏字或断句错误。请核对后点击保存或发送。录音原件不会存进数据库。闹钟需要应用保持运行和电脑保持唤醒。

在 macOS 上使用 Node 24、npm、Python 3.12、Pillow、curl、tar、codesign 和 ditto 构建。脚本在打包前和重新解压后验证签名。验证通过不代表通过 Gatekeeper 或取得 Apple 公证。依次运行 `python3 desktop/build.py arm64` 和 `python3 desktop/build.py x64`。产物在 dist，依赖缓存在 .mac。模型来自 k2-fsa/sherpa-onnx 的 asr-models 发布包。软件许可附于应用 Resources/app/notices。

## v0.3 离线网页版

运行 `python3 offline/build.py` 生成 `dist/OwnNoted.html`。在 Chrome 普通窗口打开，无需启动服务器。FullCalendar 首页支持日、周、月视图。点月历日期进入日视图，点空白时间添加安排，拖动改期，拉动下边缘调整时长。右侧的 Three.js 时钟显示本地时间，数字显示专注或休息倒计时。电脑休眠或页面关闭时无法保证响铃。

离线版使用浏览器 IndexedDB。不同浏览器、文件路径及桌面版之间没有自动同步。换版本前请通过「备份与恢复」导出，再到新版本恢复。备份包含图片和正文，请妥善保存。

语音版在上述构建后按 `offline/voice-mac.yml` 下载并校验模型和运行库，执行 `python3 offline/voice_build.py`。保持 `OwnNoted-Voice.html` 和 `Whisper.js` 在同一文件夹。首次转写会加载本地模型，需要较多内存。点击「录音转文字」后允许麦克风，结束时点击「停止录音」。也可以导入不超过 30 MB、时长不超过 3 分钟的音频。核对转写结果后再保存。

测试使用 Playwright 和 Chrome。运行 `python3 offline/test_calendar.py`、`python3 offline/test_agents.py`、`python3 offline/test_smoke.py` 及语音版的 `python3 offline/test_voice.py`。设置 CHROME 指向本地浏览器可执行文件。
