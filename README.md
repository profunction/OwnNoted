# OwnNoted

个人工作台。日程、笔记、任务看板、白板和每日回顾共用一份 SQLite 数据。AI 助手通过本机 llama.cpp 调用 Qwen3 0.6B，根据选择的笔记回答问题。小模型可能答错，不会自动修改任务。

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
- Agents 支持多个手动管理的项目。发送文字、截图，或用 `/todo 联系客户` 新建待办。项目分组不提供权限隔离，记录同时出现在全局笔记和白板。AI 查询可以附上当前选择的一篇笔记。未发送的草稿只在当前页面暂存。
- 普通笔记和项目记录每条可附 6 张 JPEG、WebP 或 PNG，支持拖放与粘贴。图片用 Compressor.js 1.2.1 转为最长边 1920 像素的 JPEG 副本，每张压缩后不超过 2 MB。点击可用 medium-zoom 1.1.0 查看。第三方许可在 public/vendor。测试命令为 `python3 tests/agents.py`。

## Mac 桌面版

适用于 macOS 13 及以上。解压与芯片匹配的 zip，将 OwnNoted.app 拖进「应用程序」。这是本地测试版，仅有 ad hoc 签名，未经 Apple Developer ID 签名和公证。macOS 可能阻止启动。

独立版使用 Electron 45.8.1 与本机 SQLite，无须启动 Docker 或 Python。数据位于用户的 Application Support 目录下 OwnNoted/ownnoted.sqlite，不会自动同步到网页。在「笔记 → AI 助手」使用本机 Ollama。安装 Ollama 后运行 `ollama pull qwen2.5:3b`，并保持 Ollama 运行。也可以通过 `OWNNOTED_OLLAMA_MODEL` 指定已经下载的模型。通过 sherpa-onnx 2.0.4 和多语言 Whisper Base 在本机转写，首次录音需授权麦克风。停止录音或选择音频后自动转写。单次最长 3 分钟，文件不超过 30 MB，约每 28 秒分段，可能漏字或断句错误。请核对后点击保存或发送。录音原件不会存进数据库。闹钟需要应用保持运行和电脑保持唤醒。

在 macOS 上使用 Node 24、npm、Python 3.12、Pillow、curl、tar、codesign 和 ditto 构建。脚本在打包前和重新解压后验证签名。验证通过不代表通过 Gatekeeper 或取得 Apple 公证。依次运行 `python3 desktop/build.py arm64` 和 `python3 desktop/build.py x64`。产物在 dist，依赖缓存在 .mac。模型来自 k2-fsa/sherpa-onnx 的 asr-models 发布包。软件许可附于应用 Resources/app/notices。

## v0.3 离线网页版

运行 `python3 offline/build.py` 生成 `dist/OwnNoted.html`。在 Chrome 普通窗口打开，无需启动服务器。FullCalendar 首页支持日、周、月视图。点月历日期进入日视图，点空白时间添加安排，拖动改期，拉动下边缘调整时长。右侧的 Three.js 时钟显示本地时间，数字显示专注或休息倒计时。电脑休眠或页面关闭时无法保证响铃。

离线版使用浏览器 IndexedDB。不同浏览器、文件路径及桌面版之间没有自动同步。换版本前请通过「备份与恢复」导出，再到新版本恢复。备份包含图片和正文，请妥善保存。

语音版在上述构建后按 `offline/voice-mac.yml` 下载并校验模型和运行库，执行 `python3 offline/voice_build.py`。保持 `OwnNoted-Voice.html` 和 `Whisper.js` 在同一文件夹。首次转写会加载本地模型，需要较多内存。点击「录音转文字」后允许麦克风，结束时点击「停止录音」。也可以导入不超过 30 MB、时长不超过 3 分钟的音频。核对转写结果后再保存。

测试使用 Playwright 和 Chrome。运行 `python3 offline/test_calendar.py`、`python3 offline/test_agents.py`、`python3 offline/test_smoke.py` 及语音版的 `python3 offline/test_voice.py`。设置 CHROME 指向本地浏览器可执行文件。

## v0.4 工作区

- **导航**。时间表、笔记、当天目标、学习、回顾。项目和白板在笔记旁，看板在当天目标旁。现有项目记录沿用原有 ID。
- **笔记**。选择文件夹后点加号可创建子文件夹。「更多 → 整理笔记」可移动笔记、关联项目和双向查看笔记链接。相同标签会提示相关笔记。思维导图以正文和关联笔记为分支。白板支持排放现有记录和手绘。
- **学习**。从笔记制作复习卡，或在学习页手动添加。先自己回答，再翻开答案评分。使用 ts-fsrs 5.4.2 排期，学习页也可以导出 Anki TSV。回顾显示近七天复习次数及记得的比例。
- **数据**。齿轮菜单提供备份、回收站、快速记录和深色模式。「更多 → 历史版本」恢复已保存的标题和正文版本。离线 HTML 将自动备份留在同一浏览器的 IndexedDB，另外可下载 JSON 完整备份。Mac 桌面版将自动副本保存在应用资料目录的 Backups 文件夹。
- **Mac**。Command + Shift + N 唤出快速记录。笔记的「更多」可以打开置顶便签。录音和导入音频由本机 Whisper 转写。
- **跨设备**。两台 Mac 可选择同一个同步盘目录，再点「同步工作区」。首次连接请先在有资料的一台发布，再在空白工作区拉取。两台设备同时改动会提示选择版本。采用同步文件前会自动备份这台 Mac。发布这台 Mac 的版本时，同步文件夹的 Versions 子目录会保留之前发布过的版本。离线 HTML 可用导出和恢复在设备之间搬移资料。

## Windows 桌面版

在 64 位 Windows 上运行安装程序，或完整解压便携 ZIP 后打开其中的 OwnNoted.exe。安装程序为当前用户安装并创建开始菜单快捷方式。两个版本默认都使用 Windows 应用数据目录，卸载应用后笔记仍保存在用户资料中。请通过「备份与回收站」导出和恢复 JSON，以便从 Mac 或 HTML 迁移资料。

使用 Ctrl+K 搜索。OwnNoted 运行时可用 Ctrl+Shift+N 打开快速记录。离线语音转写随安装包提供，录音需要 Windows 麦克风权限。使用 AI 助手时需运行 Ollama for Windows 并下载 `qwen2.5:3b`。在两台电脑上选择同一个共享目录后，可手动同步工作区。

在 Windows 上安装 Python、Pillow、Node.js、npm 和 Inno Setup 6，运行 `python desktop/build_windows.py` 生成便携 ZIP，再用 Inno Setup 编译 `desktop/windows.iss` 生成安装程序。发布流程在 Windows 上实际安装并启动应用，验证保存、桌面便签和离线语音文件转写。安装程序未使用发布者证书签名。

### 当天日记本

「当天目标」为选中的日期显示整页目标表、当天日程和横线笔记。目标可选择类型和起止时间，日程可编辑实际安排。日期切换和「打开时间表」会使用同一天。当天笔记自动保存在笔记库。

「选择模板」可预览富兰克林的早晚回顾、卡尔·纽波特的时间分块或弗朗切斯科·西里洛的番茄工作法示例。应用模板会添加到选中日期，并跳过与已有日程重叠的时段。示例时间可以在日程中修改。

所有页面支持上下滚动。笔记正文和日历先在自己的区域滚动，到边缘时可继续滚动整页。笔记的上下翻页用页脚箭头或拖动页脚，左右翻页也支持横向手势。

### AI 目标建议

从「当天目标」打开「AI 目标建议」，选择日期，可补充可用时间。先展开「查看提示词和资料」，再选择 ChatGPT 或 DeepSeek 并点「复制并打开 AI」。OwnNoted 将提示词写入剪贴板并打开所选服务的网页，你可以在那里粘贴、检查并发送。网页版入口无需安装 Ollama，服务商可能要求登录并限制免费额度。提示词只取这一天的目标、安排和手动输入的条件。

桌面版还可在「本机 AI（可选）」连接已经运行的 Ollama。如果使用本机模型，建议直接显示在这一页。
