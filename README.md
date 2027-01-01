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
- 「想点子」写「做年饼」，直接出一页教程：材料几克、一步一步、几度几分钟、怎样知道做对了、失败怎么救、建议和倒排的日期。花生饼、杏仁饼、牛油曲奇、黄梨挞和鸡蛋卷都有；其他事情可以请手机里的 AI 教。分量和温度对照过公开食谱：[花生饼](https://www.wokandskillet.com/chinese-peanut-cookies/)、[杏仁饼](https://www.nyonyacooking.com/recipes/almond-cookies~gECm6PRzY)、[牛油曲奇](https://whattocooktoday.com/jenny-bakery-butter-cookies.html)、[黄梨挞](https://whattocooktoday.com/open-faced-pineapple-tarts.html)、[鸡蛋卷](https://www.sbs.com.au/food/recipe/coconut-love-letters-kuih-kapit/pnokc8lym)。
- 「社交平台」帮您自己发到 TikTok、Instagram、YouTube 和 Facebook：复制文案、到时间提醒、每个平台发好打勾。有一星期的发布表，可以定每天几点发，一按就把可以发的视频排进去；每个平台可以用不同文案，标签和常用回复存一次就能重用；填了播放数，会比较哪个平台和几点发最好。不用密钥，也不用付钱。
- 「自动爆款榜」用 YouTube 官方免费接口找最近最多人看的短视频，可以按每天播放、总播放或「小号爆款」（播放是粉丝的几倍）排。「自动拆解」让 Gemini 看完整条视频，写出痛点、开头、结构、卖点和每个镜头；也可以选手机里的视频文件。两样都用您自己的 Google 免费钥匙，只留在本机。
- 「我的账号」把 TikTok、Instagram、YouTube 和 Facebook 放在一起。YouTube、Instagram（专业账号）和 TikTok（自己的测试应用）可以自动读粉丝和播放；其他账号可以从截图读数字。
- 打开应用先看到这个月的时间表，设置里可以换成别的页。首页先显示今天：安排、目标和要还的账单，可以直接打勾，也可以写一句交给助手。手机首页只放四个自选功能，其余在「全部功能」。
- 在书里点或选任何字就会翻译。英文字给中文意思，中文字给拼音和英文意思，都不用网络；一句或一段由手机或电脑本机翻译，用不了时先列出每个词的意思。中文词的英文意思由 `offline/books/build_chinese.py` 从 ECDICT 反查得出，常用古文字另外写好。
- 助手回答时，写好一句就读一句，不等整段写完。Android 和电脑版都用随应用附带的自然中文女声（[matcha-icefall-zh-en](https://modelscope.cn/models/dengcunqin/matcha_tts_zh_en_20251010)），可以选慢一点、正常或快一点。3:30 会读成「三点半」。Android 构建前先运行 `python3 android/get_voice.py` 下载这个声音；没有它就用手机自己的声音。
- 每一件事都有 25 分钟的番茄钟 🍅：当天目标、工作清单、日程和待办。点一下就开始，倒计时在每一页都看得到，完成后旁边显示今天做了几个番茄。Android 锁屏后也会响铃。
- 完整专注一次可存 15 分钟自由时间。每次兑换扣除 15 分钟，中途重置不退回。独立闹钟可以设置 1 到 25 分钟，不花奖励。
- 使用前点击试听，刷新后重新试听。保持页面开启、设备清醒、声音打开。锁屏、浏览器休眠、断电或云环境停止都可能影响提醒。重要叫醒请使用系统闹钟。
- 在安装了 Python Playwright 和 Chromium 的云开发环境运行 `python3 tests/smoke.py`。测试需要本地模型运行和空闲的 18083 端口，使用加速时间验证计时。

## 0.2 更新

- 在「每轮 +15 分钟 · 设置」中分别设置下轮奖励与单次兑换时长，各 1 到 180 分钟。历史按完成时获得的奖励统计，旧记录按 15 分钟计算。
- Agents 支持多个手动管理的项目。发送文字、截图，或用 `/todo 联系客户` 新建待办。项目分组不提供权限隔离，记录同时出现在全局笔记和白板。AI 查询可以附上当前选择的一篇笔记。未发送的草稿只在当前页面暂存。
- 普通笔记和项目记录每条可附 6 张 JPEG、WebP 或 PNG，支持拖放与粘贴。图片用 Compressor.js 1.2.1 转为最长边 1920 像素的 JPEG 副本，每张压缩后不超过 2 MB。点击可用 medium-zoom 1.1.0 查看。第三方许可在 public/vendor。测试命令为 `python3 tests/agents.py`。

## Mac 桌面版

OwnNoted 0.5.8 桌面版适用于 macOS 13 及以上。Apple Silicon 选择 arm64，Intel 选择 x64。解压后将 OwnNoted.app 拖进「应用程序」。发布包使用 ad hoc 签名，未经 Apple Developer ID 签名和公证，系统的 Gatekeeper 可能阻止启动。

独立版使用 Electron 45.8.1 与本机 SQLite。数据位于用户的 Application Support 目录下 OwnNoted/ownnoted.sqlite。从「首页 → 对话」点「下载 Ollama」，安装并打开 Ollama 后回到 OwnNoted 点「下载本机模型」。默认模型为 `qwen2.5:3b`，也可以通过 `OWNNOTED_OLLAMA_MODEL` 指定已经下载的模型。点「发送」可在同一对话中收到本机回答。点「让 AI 执行」可预览并确认新建笔记、打开笔记和在 Finder 中打开文件夹。

应用内含 sherpa-onnx 2.0.4 和多语言 Whisper Base，用于语音笔记和会议转写。首次录音需授权麦克风。普通语音笔记支持最多 3 分钟，文件不超过 30 MB。会议录音可连续转写，停止后将逐字稿和本机 AI 摘要分别保存为关联笔记。

在 macOS 上使用 Node 24、npm、Python 3.12、Pillow、curl、tar、codesign 和 ditto 构建。脚本在打包前和重新解压后验证签名。验证通过不代表通过 Gatekeeper 或取得 Apple 公证。依次运行 `python3 desktop/build.py arm64` 和 `python3 desktop/build.py x64`。产物在 dist，依赖缓存在 .mac。模型来自 k2-fsa/sherpa-onnx 的 asr-models 发布包。软件许可附于应用 Resources/app/notices。

## v0.3 离线网页版

运行 `python3 offline/build.py` 生成 `dist/OwnNoted.html`。在 Chrome 普通窗口打开，无需启动服务器。FullCalendar 首页支持日、周、月视图。点月历日期进入日视图，点空白时间添加安排，拖动改期，拉动下边缘调整时长。右侧的数字显示专注或休息倒计时。电脑休眠或页面关闭时无法保证响铃。

离线版使用浏览器 IndexedDB。不同浏览器、文件路径及桌面版之间没有自动同步。换版本前请通过「备份与恢复」导出，再到新版本恢复。备份包含图片和正文，请妥善保存。

### 导入 PDF 时间表

在月历点选日期，再在当天的时间表点「导入 PDF」。PDF.js 在本机读取文字。预览里可修改时间、活动和备注，也可取消勾选。确认后保存到当天，安排会同时出现在时间表和当天目标的日程里。

使用可选中文字的 PDF，例如由 Excel、Google 表格或 Word 导出的文件。每行一项，建议使用三栏。

| 时间段 | 活动 | 备注（可留空） |
| --- | --- | --- |
| 09:00–10:00 | 学习英文 | 读第 3 章 |
| 14:00–14:25 | 整理笔记 | 写下三个重点 |

单日表可省略日期。多日表请在每天的表格上方写完整日期，例如 `2026-12-25`。导入时会选出打开当天的安排。扫描件请先做 OCR，保存为可选中文字的 PDF。每个文件最多 30 页、20 MB，一次最多导入 200 条。列格式如有偏差，可在预览中修正。

### 工作、便签和书架

「当天目标」的工作清单按日期单独保存，点「便签」可新增多张便签，给它们命名、换色或拖动。书架另有 830 本可按需从 GITenberg 下载（清单见 `offline/books/more-books.json`；封面来自旧书、Standard Ebooks 选用的公版名画（CC0）和旧书里的画与照片，出处见 `offline/books/covers.json`），应用内收录 162 本公版全文和 8 本近年仍在更新的开放书（微软与 DAIR.AI 的 MIT 教材、GitHub 的 CC BY 4.0《开源指南》，用 `offline/books/build_new_books.py` 更新），可按书名、作者和类别查找，每个职业页都列出相关书籍和免费的现代教材。从书架可继续打开原课程和复习。书籍来自 [Project Gutenberg](https://www.gutenberg.org/) 的 [GITenberg](https://www.gitenberg.org/) 镜像，封面和插图取自这些公版书的旧版本（清单在 `offline/books/covers.json`），阅读器会优先选系统里音质较好的本机声音，也可以自选声音和语速。桌面版另带离线自然语音，中文用 Matcha，英文用 Piper 的 Cori 声音。

阅读器可切换原文、双语对照和译文。《论语》和《道德经》内置 James Legge 的公版英译。其他书在桌面版由本机 Ollama 翻译，在电脑版 Chrome 138 或以上由浏览器内置的本机翻译处理，译过的页面会保存。中文书可用 OpenCC 转成简体。点英文单词可查 [ECDICT](https://github.com/skywind3000/ECDICT) 释义并加入复习卡，选中文字可存为笔记。书籍数据由 `offline/books/build_books.py` 生成。

「全球职业」收录 [ISCO-08](https://ilostat.ilo.org/methods/concepts-and-definitions/classification-occupation/) 的 436 个四位编码分类。收入方式按职业大类说明，职业详情链接欧洲、美国和马来西亚的求职、培训和薪资资料。部分英文工作内容摘自 Gmyrek 等人（2025）*Generative AI and Jobs: A Refined Global Index of Occupational Exposure*，ILO Working Paper 140（DOI 10.54394/HETP0387），移除评分后显示。应用内列有来源和改编声明。 [数据与 CC BY 4.0 许可](https://github.com/pgmyrek/2025_GenAI_scores_ISCO08)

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

当天日程按「时间段、活动、备注」显示。点「新增安排」可在表格下方填写开始和结束时间、活动及备注。保存后会出现在同一天的时间表里。点活动可打开原有的日程编辑器。

「当天目标」在同一页并排显示两本笔记本。左边是目标表，右边是当天日程和横线笔记。窄窗口会改成上下排列。目标可选择类型和起止时间，日程可编辑实际安排。日期切换和「打开时间表」会使用同一天。当天笔记自动保存在笔记库。

「选择模板」可预览富兰克林的早晚回顾、卡尔·纽波特的时间分块或弗朗切斯科·西里洛的番茄工作法示例。应用模板会添加到选中日期，并跳过与已有日程重叠的时段。示例时间可以在日程中修改。

所有页面支持上下滚动。笔记正文和日历先在自己的区域滚动，到边缘时可继续滚动整页。笔记的上下翻页用页脚箭头或拖动页脚，左右翻页也支持横向手势。

### AI 目标建议

从「当天目标」打开「AI 目标建议」，选择日期，可补充可用时间。点「生成本机建议」后，结果直接显示在应用内。「查看提示词和资料」可以检查所选日期的数据范围。单文件 HTML 提供手动预览和复制提示词。

可以检查模型、生成当天建议，并把建议存成笔记。Windows 默认连接本机的 Ollama 和 `qwen2.5:3b`。安装脚本固定使用 Ollama 0.32.15，下载约 1.5 GB，并核对官方校验值。已安装的 Ollama 会直接沿用。在对话或 AI 目标建议点「安装本机 AI」，也可以从 Windows 开始菜单运行 **OwnNoted - Set up local AI**。首次下载需要联网。开发服务器连接由 `start.sh` 启动的 llama.cpp。

### 图文书架

「学习」默认显示当天 5 个不同主题的专业知识点。目前内置 72 个知识点，按本地日期轮换，同一天稳定显示。每天的课程都有四步教程，依次阅读概念、看完整示例、完成练习和记录收获。完成进度和学习笔记保存在工作区。可以把课程安排进所选日期的时间表。课程的项目卡可直接打开工具或教程，部分项目配可导入练习文件。Lightweight Charts 与 Hugging Face Tokenizers.js 支持课内离线操作。

学习页有英文、股票、AI、新闻、理财、找客户、短视频、编程、时间管理、表达沟通、健康习惯和阅读写作 12 节入门课。每个主题都配一个开源项目和一项实践。书架显示项目名称，课程内可打开项目的 GitHub 页面。图片和课程随应用安装，可以离线打开。做完题可以加入复习卡，继续使用 FSRS 排程。股票课用 TradingView Lightweight Charts 绘制示例数据，也可以从课程打开 TradingAI 的 GitHub 项目页。第三方许可证见 public/vendor。

选择「新增图文课」可填写任意主题或为已有主题加课。已有主题会沿用它的开源练习。你也可以填写自己的 GitHub 项目链接。课程可以有封面和一组可选的复习问答。封面可选择图片或直接粘贴截图。课程、封面及复习卡随工作区一起保存或备份。

### 个人数据库

「首页 → 数据库」支持新建空白数据库、项目跟踪数据库，以及从 CSV 新建数据库。每条记录同时是一篇可打开、可编辑的笔记。也可以把已有笔记加入数据库。字段支持文本、数字、日期、复选框、单选和关联其他数据库的记录。

同一批记录可切换表格、看板、日历、图库和列表。看板用单选字段分组，日历用日期字段显示安排。可用关键字和单选选项筛选，并按字段排序。数据库跟随工作区备份，可随时导出 CSV。CSV 读写使用 Papa Parse。 [Papa Parse](https://github.com/mholt/PapaParse)

### 首页与资源库

顶栏「首页」打开总览，侧栏可切换总览、对话、会议和资源库。总览列出当天五课和完成数，可直接打开课程，接下来的日程可点到相应日期。会议会新建可编辑的会议笔记，记录决定、行动、负责人和截止时间。

首页和侧栏采用 Lucide 0.468.0 图标，工作区使用 MiniSearch 7.1.2 本地索引搜索笔记、项目、目标和复习卡。支持标题排序、前缀、英文轻微拼写错误和中文正文子串。两项依赖均随应用和离线 HTML 打包。 [Lucide](https://github.com/lucide-icons/lucide) · [MiniSearch](https://github.com/lucaong/minisearch)

「短视频」可以给每个 TikTok 账号写下内容、观众、目标和每星期几条，并提醒还差多少条。「拆解」把看到的好视频分成痛点、开头、结构、卖点和引导，再参考它写成自己的脚本。「找新商品」从多条文案里列出新兴商品和抱怨，并打开 Google 趋势核对。有离线 AI 就在本机写，没有就把问题复制到网页版 AI，再把回答贴回来。「生成视频」用照片和脚本里的字合成 720×1280 的竖屏视频，在本机完成，没有声音。应用不登录 TikTok，也不会自动发布。

付款页的光边改自 [Magic UI](https://github.com/magicuidesign/magicui)（MIT），短视频页的设计改自 [Tremor Blocks](https://github.com/tremorlabs/tremor-blocks)（MIT），AI 讨论由 [LangGraph.js](https://github.com/langchain-ai/langgraphjs)（MIT）安排。账号和付款怎样连接，看 [supabase/README.md](supabase/README.md)。

点子图里的「自己改」使用 Mind Elixir 6.0.4（MIT）。[Mind Elixir](https://github.com/SSShooter/mind-elixir-core)

资源库包括发现、模板、助手、顾问、技能和连接。12 个模板可按工作、学习和生活筛选。自建助手保存名称与提问草稿，启动后可以继续修改问题。对话会存进同一份工作区，可以直接帮你找模板。

从笔记点「AI 助手」，可总结、解释、翻译、生成复习题或整理会议纪要。结果可以保存成新笔记，复习题可先编辑再加入 FSRS。图文课和每日教程提供「请 AI 辅导这节课」，会把课题和练习放进可编辑的对话草稿。Windows 用 Ollama 处理问题，开发服务器用 llama.cpp。只附上明确选择的笔记。单文件 HTML 可先预览提示词和附带的资料，再复制到 ChatGPT 或 DeepSeek 手动发送。

在对话里点「整理资料」，可以粘贴内容或打开 TXT、Markdown、CSV 文件，每次最多 4,000 字符。选「主题与重点」或「待办清单」生成可编辑的对话草稿，确认后发送。

在 Windows 对话里输入「把刚才的建议存成一篇笔记」或「打开我的周计划」，再点「让 AI 执行」。Ollama 会拟出操作，OwnNoted 显示可编辑的新笔记内容或要打开的目标，点「确认执行」才会生效。可以打开笔记库的文件夹，也可以打开 Windows 桌面、文档、下载，或用系统选择器选其他目录。

### 会议录音与摘要

在「项目」里选好项目，点「开始会议」，桌面版会在该项目新建会议记录并立即录音。逐字稿和摘要也归入同一个项目。

桌面版从「首页 → 会议 → 新建会议记录」打开会议笔记，点「开始会议录音」。录制期间保持 OwnNoted 打开。可以查看其他页面，录音状态和停止按钮会留在页面底部。采集来自麦克风。Sherpa-ONNX 使用应用内置的开源 Whisper 模型持续转写，识别出的文字分段保存为关联逐字稿。

点「结束录音并生成摘要」后，本机 Ollama 从逐字稿整理摘要、决定、待办与待确认问题。生成的摘要是关联笔记。若本机模型还没准备好，可以先打开逐字稿，待模型就绪后回到会议记录重试。「本机 AI」的连接检查可以确认模型是否可用。

齿轮打开可搜索的工作区设置，包含外观、语言、启动页、翻页方向、导入备份和桌面同步等选项。初始启动页为月历，可在常规设置里选「首页」。

### iPad 笔记与时间表

从「时间表」先打开月历，点日期进入当天的时间轴。当天目标里的「打开时间表」直接进入所选日。

「笔记选择」用填好的例子预览版式，选中后建立可编辑的新笔记。康奈尔笔记使用问题、笔记和总结三个区域。课堂笔记、会议、周计划、记账、短视频计划等模板也可从资源库选择。笔记使用 BlockNote，Markdown 文件可以作为文本模板导入。模板参考了 [Cornell Note Taking System](https://lsc.cornell.edu/how-to-study/taking-notes/cornell-note-taking-system/) 和 [Joplin Templates](https://github.com/joplin/plugin-templates) 的工作方式。写作时可以收起笔记列表。
