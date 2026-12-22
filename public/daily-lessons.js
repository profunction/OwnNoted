// Every row has a title, a concept, and a practice task in zh-CN, English, and Malay.
// Keep each topic's rows in order so previous dates keep their lesson IDs.
const dailyLessonTopics = {
  "english-coffee": [
    [
      ["用闭环确认工作指令", "Close the loop on instructions", "Sahkan arahan kerja"],
      ["复述交付物、截止时间和待确认点，让双方知道收到的是同一份要求。", "Restate the deliverable, deadline, and open question to confirm a shared understanding.", "Nyatakan semula hasil, tarikh akhir dan soalan terbuka untuk menyemak kefahaman."],
      ["同事说「周四给我报价」。用英文确认是报价草稿还是正式版，并给出具体时间。", "A colleague says “Send the quote on Thursday.” Confirm the version and time in English.", "Rakan meminta sebut harga pada Khamis. Sahkan versi dan waktunya dalam bahasa Inggeris."]
    ],
    [
      ["用一句话汇报阻碍", "Report a blocker clearly", "Laporkan halangan"],
      ["用「现状 → 影响 → 请求」组织更新。具体请求比单说「进度有问题」更容易被处理。", "Structure an update as status, impact, and request. A specific request gives the reader something to act on.", "Susun kemas kini mengikut status, kesan dan permintaan. Beri tindakan yang jelas."],
      ["写三句英文说明测试数据没到、会推迟发布，以及你需要谁几点前发来。", "Write three sentences about missing test data, the release impact, and who can send it by when.", "Tulis tiga ayat tentang data ujian yang belum tiba, kesan dan siapa perlu menghantarnya sebelum bila."]
    ],
    [
      ["对承诺加上可核对条件", "Make conditional commitments", "Beri komitmen bersyarat"],
      ["用 if 或 provided that 写清承诺依赖什么，避免把估计被听成硬承诺。", "Use if or provided that to state the dependency behind a commitment.", "Gunakan if atau provided that untuk menyatakan syarat komitmen."],
      ["用 provided that 写一句承诺，条件是周二中午前收到反馈，交付是周五出初稿。", "Use provided that to promise a Friday draft if feedback arrives by Tuesday noon.", "Gunakan provided that untuk menjanjikan draf Jumaat jika maklum balas tiba sebelum tengah hari Selasa."]
    ],
    [
      ["把会议请求写成可回复的问题", "Write answerable meeting requests", "Tulis permintaan mesyuarat yang mudah dijawab"],
      ["主题写出需要的决定，正文给两段可选时间和时区。对方可以直接确认其中一项。", "Name the decision in the subject and give two time slots with a time zone.", "Nyatakan keputusan pada tajuk dan beri dua pilihan masa berserta zon waktu."],
      ["给海外同事写一封 40 词内的邀请，注明 MYT 并说明要确认哪一个版本。", "Write a 40-word invitation with MYT and the version the meeting needs to confirm.", "Tulis jemputan 40 perkataan yang menyatakan MYT dan versi untuk disahkan."]
    ],
    [
      ["区分早于和截至日期", "Distinguish before and by", "Bezakan before dan by"],
      ["Before Friday 排除周五。By Friday 通常包含周五，到具体交付还要注明钟点和时区。", "Before Friday excludes Friday. By Friday generally includes it, so add a precise time and zone.", "Before Friday tidak termasuk Jumaat. By Friday biasanya termasuk Jumaat, jadi nyatakan waktu dan zon."],
      ["把 ASAP 改成一条可执行的英文截止说明，包含日期、钟点和 MYT。", "Replace ASAP with an English deadline that states the date, time, and MYT.", "Gantikan ASAP dengan tarikh akhir dalam bahasa Inggeris yang menyatakan tarikh, waktu dan MYT."]
    ],
    [
      ["简报数字时带上基准", "Give numbers a baseline", "Sertakan garis dasar bagi angka"],
      ["From 和 to 表示起点及终点，by 表示变化量。比率也要区分 percent 与 percentage points。", "From and to name endpoints, while by names the change. Distinguish percent from percentage points.", "From dan to menunjukkan titik mula dan akhir. By menunjukkan perubahan. Bezakan peratus dan mata peratus."],
      ["用英文描述通过率从 80% 到 85%。分别说出增加的百分点和相对增长率。", "Describe a pass rate rising from 80% to 85% in points and in relative percent.", "Huraikan kadar lulus dari 80% ke 85% dalam mata peratus dan peratus relatif."]
    ],
  ],
  "stocks-candles": [
    [
      ["成交量与价格要分开读", "Read volume and price separately", "Baca volum dan harga secara berasingan"],
      ["价格讲成交在哪发生，成交量讲交易有多少。高成交量可以伴随上涨或下跌，无法单独判断方向。", "Price shows where trades occurred and volume shows how much traded. High volume does not determine direction.", "Harga menunjukkan paras dagangan, manakala volum menunjukkan jumlah. Volum tinggi tidak menentukan arah."],
      ["找两根振幅差不多但成交量不同的 K 线，写下你能观察到的结论与尚不能确定的结论。", "Compare two candles with similar ranges and different volumes. List what you can and cannot infer.", "Bandingkan dua lilin dengan julat serupa dan volum berbeza. Catat inferens yang boleh dibuat."]
    ],
    [
      ["点差是交易成本的一部分", "Read the bid–ask spread", "Baca beza bida dan tawar"],
      ["点差等于最佳卖价减最佳买价。以中间价为基准转成基点，可以比较不同价格的标的。", "Subtract the best bid from the best ask. Divide by the midpoint and convert to basis points to compare instruments.", "Tolak bida terbaik daripada tawar terbaik. Bahagi dengan harga pertengahan dan tukar kepada mata asas."],
      ["虚拟买价 99.90、卖价 100.10。算出点差金额与基点，并注明还没有计入手续费。", "For a hypothetical 99.90 bid and 100.10 ask, calculate the spread in cash and basis points.", "Untuk bida 99.90 dan tawar 100.10, kira beza dalam wang dan mata asas."]
    ],
    [
      ["用复权价比较跨分红收益", "Account for distributions", "Ambil kira agihan"],
      ["分红和拆股会使原始价格跳变。跨事件算收益时，应核对所用价格序列的调整方式。", "Dividends and splits can create jumps in raw prices. Check how the series was adjusted before comparing returns.", "Dividen dan pecahan saham boleh mengubah harga mentah dengan mendadak. Semak pelarasan sebelum membandingkan pulangan."],
      ["虚拟股价从 100 变成 98，同时派息 2。分别写出价格变动与含息总变动。", "A hypothetical price falls from 100 to 98 and pays a 2 dividend. Compute the price and total changes.", "Harga contoh turun daripada 100 ke 98 dengan dividen 2. Kira perubahan harga dan perubahan jumlah."]
    ],
    [
      ["识别最大回撤的计算窗口", "Calculate maximum drawdown", "Kira susut nilai maksimum"],
      ["每个时点与此前最高值相比，计算从高点跌了多少。最大回撤取整个窗口里最大的峰谷跌幅。", "Measure each value against the highest value so far. Maximum drawdown is the largest peak-to-trough percentage in the window.", "Bandingkan setiap nilai dengan puncak sebelumnya. Susut maksimum ialah kejatuhan peratus terbesar dalam tempoh."],
      ["用净值 100、120、90、110 算最大回撤，标出起点和终点。", "Find the peak, trough, and drawdown for the sequence 100, 120, 90, 110.", "Cari puncak, dasar dan susut bagi siri 100, 120, 90, 110."]
    ],
    [
      ["先看周期再看指标", "Check the chart interval", "Semak sela carta"],
      ["20 根 K 线均线的时间跨度取决于图表周期。日线与 5 分钟线的同名指标覆盖不同窗口。", "A 20-bar average spans different periods on daily and five-minute charts. Verify the interval before comparing them.", "Purata 20 bar meliputi tempoh berbeza pada carta harian dan lima minit. Semak sela dahulu."],
      ["对比 20 根日线和 20 根五分钟线各覆盖多久，并说明收市后是否仍有 bar。", "Compare the time covered by 20 daily and 20 five-minute bars. Note what happens outside session hours.", "Bandingkan tempoh bagi 20 bar harian dan 20 bar lima minit. Catat apa berlaku di luar waktu dagangan."]
    ],
    [
      ["回测要留出样本外窗口", "Separate out-of-sample testing", "Asingkan ujian luar sampel"],
      ["先按时间分开调参区间与评估区间。用测试区间反复改策略会让它变成训练资料。", "Split tuning and evaluation periods chronologically. Repeated tuning against the test period turns it into training data.", "Asingkan tempoh penalaan dan penilaian mengikut masa. Penalaan berulang menjadikan data ujian sebagai data latihan."],
      ["把连续三年拆为研究、验证和保留测试三个区间，写下每段可做的事。", "Split three years into research, validation, and held-out test windows. Specify what each window permits.", "Bahagikan tiga tahun kepada kajian, pengesahan dan ujian simpanan. Nyatakan fungsi setiap tempoh."]
    ],
  ],
  "ai-tokens": [
    [
      ["量化上下文预算", "Budget a context window", "Rancang tetingkap konteks"],
      ["系统提示、历史、资料和输出通常共用模型的上下文预算。预留输出后，再计算可用的输入空间。", "Instructions, history, documents, and output usually share one context budget. Reserve output before calculating input room.", "Arahan, sejarah, dokumen dan output lazimnya berkongsi bajet konteks. Tempah ruang output dahulu."],
      ["假设总预算 8,000 Token，已有 1,500，预留输出 1,000，算还能放多少资料。", "With 8,000 total tokens, 1,500 already used, and 1,000 reserved for output, calculate the remaining room.", "Dengan 8,000 token, 1,500 digunakan dan 1,000 ditempah untuk output, kira ruang baki."]
    ],
    [
      ["为模型输出做结构校验", "Validate model output structure", "Sahkan struktur output model"],
      ["用 Schema 检查字段和类型。内容仍要检查，例如截止日期是否来自原文。", "Use a schema for fields and types. Validate the content separately, such as whether a deadline appears in the source.", "Gunakan skema untuk medan dan jenis. Sahkan kandungan seperti tarikh akhir terhadap sumber."],
      ["设计一份任务提取 JSON，列出三个字段和两条自动校验规则。", "Design a task-extraction JSON with three fields and two validation rules.", "Reka JSON pengekstrakan tugas dengan tiga medan dan dua peraturan pengesahan."]
    ],
    [
      ["将检索与回答分开评估", "Evaluate retrieval and answers separately", "Nilai carian dan jawapan berasingan"],
      ["资料未被检索到，与资料找对但回答写错，是两种不同故障。分别记录，有助于定位该改哪里。", "Missing evidence and a wrong answer despite good evidence are distinct failures. Track them separately.", "Bukti yang tidak ditemui dan jawapan salah walaupun bukti tepat ialah kegagalan berbeza. Rekod secara berasingan."],
      ["为找政策条文的任务写两个测试指标，一个检查找到了哪段，一个检查答案是否引用准确。", "Create one metric for retrieved passages and one for answer citation accuracy on a policy lookup task.", "Cipta satu ukuran bagi petikan yang dicari dan satu bagi ketepatan rujukan jawapan dasar."]
    ],
    [
      ["比较模型时固定测试集合", "Keep a fixed evaluation set", "Kekalkan set penilaian tetap"],
      ["固定输入、评分规则和运行设置。除了平均分，还应记录最常漏掉哪一类案例。", "Hold inputs, scoring rules, and run settings fixed. Track recurring failure categories alongside the average.", "Kekalkan input, kaedah skor dan tetapan. Catat kategori yang sering gagal bersama purata."],
      ["列五条用于比较两个摘要模型的代表性样例，包含空内容和相互矛盾的来源。", "List five cases for comparing summarizers, including empty content and conflicting sources.", "Senaraikan lima kes perbandingan ringkasan termasuk kandungan kosong dan sumber bercanggah."]
    ],
    [
      ["区分分词数量和字符数量", "Distinguish tokens from characters", "Bezakan token daripada aksara"],
      ["切分由词表和规则决定。同样长度的文本可能因语言、符号或词形而产生不同 Token 数。", "Vocabulary and rules decide the split. Equal-length texts can yield different token counts across languages and symbols.", "Kosa kata dan peraturan menentukan pecahan. Teks sama panjang boleh menghasilkan bilangan token berbeza."],
      ["用同一分词器比较「预算」与 budget，再比较 budget 与 budget!。记录所用词表。", "Compare 预算 with budget, then budget with budget! using one tokenizer. Record its vocabulary.", "Bandingkan 预算 dengan budget, kemudian budget dengan budget! menggunakan pemproses yang sama."]
    ],
    [
      ["用拒答条件降低编造", "Specify when the model should abstain", "Tetapkan syarat menahan jawapan"],
      ["要求标出依据和缺失信息，允许在证据不足时返回明确的未知结果。把这类案例纳入评估。", "Require evidence and missing information, and allow an explicit unknown when support is insufficient. Include such cases in tests.", "Minta bukti dan maklumat yang hilang. Benarkan jawapan tidak diketahui apabila bukti lemah dan uji keadaan itu."],
      ["写一个从会议记录抽取负责人和日期的指令，指定没有日期时输出 null。", "Draft an extraction instruction for meeting owners and deadlines. Return null for an absent date.", "Tulis arahan mengekstrak penanggungjawab dan tarikh. Gunakan null apabila tarikh tiada."]
    ],
  ],
  "news-facts": [
    [
      ["区分事件和报道的时间", "Separate event and publication dates", "Bezakan tarikh peristiwa dan laporan"],
      ["发布日期只说明何时刊登。复查报道是否用旧数据描述新事件，以及是否有后续更正。", "The publication date only says when the story appeared. Check event dates, data periods, and later corrections.", "Tarikh penerbitan hanya menunjukkan masa laporan disiarkan. Semak tarikh peristiwa, tempoh data dan pembetulan."],
      ["选一则报道，记下发生、发布和更新三个时间，缺的时间标为未知。", "For one story, record event, publication, and update dates. Mark missing dates unknown.", "Untuk satu berita, catat tarikh peristiwa, penerbitan dan kemas kini. Tandakan yang tidak diketahui."]
    ],
    [
      ["找出新闻数字的分母", "Check the denominator", "Semak penyebut angka berita"],
      ["百分比要同时知道分母和时间窗口。小基数变动看起来可能很大。", "A percentage needs a denominator and a period. Changes on a tiny baseline can look large.", "Peratusan memerlukan penyebut dan tempoh. Perubahan daripada asas kecil boleh nampak besar."],
      ["把「投诉翻倍」改成带分母的句子，原始数据是每月 2 件变 4 件。", "Rewrite 'complaints doubled' with the baseline and monthly window for a change from two to four.", "Tulis semula 'aduan berganda' dengan asas dan tempoh bulanan apabila berubah daripada dua kepada empat."]
    ],
    [
      ["追溯原始来源", "Trace claims to their source", "Jejak dakwaan ke sumber asal"],
      ["多篇转发可能源自一份通稿。先找原始公告或数据，再判断其他报道是否提供了独立证据。", "Multiple stories may reuse one release. Find the original and check whether other reports add independent evidence.", "Beberapa laporan mungkin menyalin satu kenyataan. Cari sumber asal dan semak bukti bebas."],
      ["选两篇报道追到最初来源，画一条引用链并标出是否独立。", "Trace two articles to their primary sources. Map the citation chain and mark independence.", "Jejak dua artikel ke sumber utama. Petakan rantai rujukan dan tandakan kebebasan sumber."]
    ],
    [
      ["将相关性与因果分开", "Separate correlation and causation", "Bezakan korelasi dan sebab akibat"],
      ["两件事一起变化不够证明谁导致谁。寻找第三个变量、时序证据或对照设计。", "Two things moving together do not establish cause. Look for confounders, timing evidence, and comparison groups.", "Dua perkara berubah bersama tidak membuktikan sebab. Cari pemboleh ubah lain, urutan masa dan kumpulan perbandingan."],
      ["找一个写着「导致」的标题，写下它使用的证据和一种替代解释。", "Find a headline that says 'caused'. List the evidence and one alternative explanation.", "Cari tajuk yang menyebut 'menyebabkan'. Catat bukti dan satu penjelasan alternatif."]
    ],
    [
      ["辨别名义值和实际值", "Distinguish nominal and real values", "Bezakan nilai nominal dan sebenar"],
      ["跨时间比较金额时，名义值保留原币金额，实际值按物价调整，以反映购买力变化。", "Nominal values keep the original amount. Real values adjust for price levels to compare purchasing power.", "Nilai nominal menggunakan amaun asal. Nilai sebenar melaras paras harga bagi membandingkan kuasa beli."],
      ["收入增长 4%，价格增长 5%。判断购买力方向，再列出应核查的数据范围。", "With income up 4% and prices up 5%, infer the purchasing-power direction and list data to check.", "Jika pendapatan naik 4% dan harga 5%, tentukan arah kuasa beli dan senaraikan data untuk disemak."]
    ],
    [
      ["把事实核查写成证据表", "Make a claim–evidence table", "Bina jadual dakwaan dan bukti"],
      ["每条可验证主张用一行，分别记录来源、证据与状态。把推论与原文引用区分开。", "Use one row per verifiable claim, with source, evidence, and status. Distinguish inference from quotations.", "Gunakan satu baris bagi setiap dakwaan dengan sumber, bukti dan status. Bezakan inferens dan petikan."],
      ["在一篇文章摘三项主张，分别标为已核实、资料不足或存在冲突。", "Extract three claims and mark each verified, unconfirmed, or conflicting.", "Ambil tiga dakwaan dan tandakan sebagai disahkan, belum disahkan atau bercanggah."]
    ],
  ],
  "money-budget": [
    [
      ["用现金流表看付款时点", "Time payments with a cash-flow plan", "Rancang masa bayaran melalui aliran tunai"],
      ["期内总收入高于支出，仍可能在发薪前出现缺口。按日期记录入账和扣款。", "Income can exceed expenses over a month while cash runs short before payday. Record inflows and outflows by date.", "Pendapatan bulanan boleh melebihi belanja walaupun tunai kurang sebelum hari gaji. Rekod mengikut tarikh."],
      ["起始余额 RM300，周一扣 RM450，周五进 RM1,000。算最低余额及缺口。", "Start at RM300, pay RM450 on Monday, and receive RM1,000 Friday. Find the low balance and gap.", "Mula RM300, bayar RM450 Isnin dan terima RM1,000 Jumaat. Kira baki terendah dan kekurangan."]
    ],
    [
      ["用分摊准备非月度支出", "Set aside for irregular bills", "Asingkan wang bagi bil tidak tetap"],
      ["把已知的一次性支出除以到期前可存的月份，放入独立预算类别。", "Divide a known future bill by the months left to save. Give it a separate budget category.", "Bahagikan bil akan datang dengan baki bulan menyimpan. Berikan kategori bajet khusus."],
      ["六个月后需付 RM900，已留 RM150。算每月需再留多少。", "A RM900 bill is due in six months and RM150 is set aside. Find the monthly contribution.", "Bil RM900 tiba dalam enam bulan dan RM150 sudah disimpan. Kira caruman bulanan."]
    ],
    [
      ["用总成本比较分期", "Compare installments by total cost", "Bandingkan ansuran dengan kos keseluruhan"],
      ["把首付、期数、手续费和最后一笔尾款加起来。月付金额只说明现金流压力的一部分。", "Add down payment, installments, fees, and any final payment. The monthly amount alone shows only part of the cost.", "Jumlahkan pendahuluan, ansuran, fi dan bayaran akhir. Amaun bulanan hanya menunjukkan sebahagian kos."],
      ["比较 RM1,200 一次付款与 12 期各 RM105 加 RM30 手续费，算实际相差多少。", "Compare RM1,200 upfront with twelve RM105 payments and a RM30 fee. Calculate the difference.", "Bandingkan RM1,200 sekaligus dengan 12 bayaran RM105 dan fi RM30. Kira bezanya."]
    ],
    [
      ["分开统计转账和实际消费", "Separate transfers from spending", "Asingkan pindahan daripada perbelanjaan"],
      ["账户之间转账只改变资金位置。信用卡还款也应与刷卡消费配对，避免重复记账。", "A transfer moves money between accounts. Pair credit-card payments with the underlying purchases to avoid double counting.", "Pindahan mengalihkan wang antara akaun. Padankan bayaran kad kredit dengan pembelian agar tidak dikira dua kali."],
      ["把储蓄转账、刷卡买餐、还信用卡三条流水分类，指出哪条改变实际餐饮支出。", "Classify a savings transfer, meal purchase, and card repayment. Identify the actual meal expense.", "Kelaskan pindahan simpanan, belian makanan dan bayaran kad. Kenal pasti belanja makanan sebenar."]
    ],
    [
      ["用预算偏差找下一步", "Turn budget variance into action", "Tukar varians bajet kepada tindakan"],
      ["用实际值减预算值后再看原因。一次性费用和持续性超支需要不同调整。", "Subtract budget from actual, then identify the cause. One-off costs and recurring overruns call for different adjustments.", "Tolak bajet daripada jumlah sebenar, kemudian kenal pasti sebab. Kos sekali dan lebihan berulang memerlukan tindakan berbeza."],
      ["给三个预算类别算偏差，只选一项写下一周能验证的调整。", "Calculate variance for three categories. Pick one adjustment you can verify next week.", "Kira varians bagi tiga kategori. Pilih satu pelarasan yang boleh disemak minggu depan."]
    ],
    [
      ["用净值核对财务快照", "Reconcile a net-worth snapshot", "Semak kedudukan nilai bersih"],
      ["在同一天用资产减负债。保留估价日期和币种，区分储蓄贡献与资产价格变动。", "Subtract liabilities from assets on the same date. Track currency and valuation date, and separate contributions from price changes.", "Tolak liabiliti daripada aset pada tarikh yang sama. Rekod mata wang dan tarikh penilaian, serta asingkan caruman daripada perubahan harga."],
      ["为虚拟的两项资产和两项负债列同日快照，算净值，再模拟一笔内部转账。", "Create a same-day sheet with two fictional assets and liabilities. Calculate net worth and simulate an internal transfer.", "Bina rekod dengan dua aset dan liabiliti rekaan pada tarikh yang sama. Kira nilai bersih dan simulasi pindahan dalaman."]
    ],
  ],
};

Object.assign(dailyLessonTopics, {
  "clients-message": [
    [["用资格条件筛选潜在客户","Qualify a lead","Layakkan prospek"],["用需求、时间、决策权限核对是否值得跟进，标出未知项。","Check need, timing, and decision authority. Mark unknowns.","Semak keperluan, masa dan kuasa membuat keputusan. Tandakan yang tidak diketahui."],["给一个虚拟客户打三项标记，并写一句能核实未知项的问题。","Mark three criteria for a fictional lead and write a question to resolve one unknown.","Tandakan tiga kriteria bagi prospek rekaan dan tulis satu soalan untuk menyemak perkara belum jelas."]],
    [["按下一步管理销售阶段","Manage stages by next action","Urus peringkat melalui tindakan seterusnya"],["阶段变化应有可观察的证据，例如预约已接受。每条记录要有下一步和日期。","Require observable evidence for stage changes, such as an accepted appointment. Record a dated next action.","Perlukan bukti bagi perubahan peringkat, seperti janji temu diterima. Catat tindakan dan tarikhnya."],["为「已发信息」「已回覆」「已约见」分别写出升级条件。","Define advancement conditions for contacted, replied, and meeting booked.","Tetapkan syarat naik peringkat bagi dihubungi, dibalas dan janji temu."]],
    [["用回复率检查触达效果","Measure response rates","Ukur kadar balasan"],["回复率的分母可用已送达人数。同一个顾讯多次发送，计量时需要去重。","Use delivered recipients as the denominator and deduplicate follow-ups.","Gunakan penerima yang berjaya menerima mesej sebagai penyebut dan nyahganda susulan."],["50 人送达、8 人回复、其中 2 人回复两次。算按人统计的回复率。","Find recipient response rate with 50 delivered and eight unique replies, two of whom replied twice.","Kira kadar balasan bagi 50 penerima dan lapan pembalas unik, dua membalas dua kali."]],
    [["写一封带证据的跟进","Follow up with evidence","Susuli dengan bukti"],["跟进包含前次联系的上下文、一项新价值和一个容易回应的请求。","Give the last contact's context, one new piece of value, and a simple request.","Berikan konteks hubungan lalu, satu nilai baharu dan permintaan yang mudah dijawab."],["给虚拟客户写一封两句的跟进信，把请求缩成一个可回答的问题。","Write a two-sentence follow-up with one answerable question.","Tulis susulan dua ayat dengan satu soalan yang mudah dijawab."]],
    [["区分联系人与公司记录","Separate people and accounts","Asingkan orang daripada akaun"],["多名联系人可归到同一公司。把业务上下文放公司记录，个人角色放联系人记录。","Multiple contacts can belong to one account. Keep company context and individual roles separate.","Beberapa kenalan boleh berada dalam satu akaun. Asingkan konteks syarikat dan peranan individu."],["给虚拟公司录入两个人，标出使用者和决策者，并各写一个下一步。","For a fictional company, record a user and a decision maker with different next actions.","Bagi syarikat rekaan, catat pengguna dan pembuat keputusan dengan tindakan berbeza."]],
    [["用退出条件管理长期沉默","Define when to pause follow-ups","Tetapkan bila perlu berhenti sementara"],["提前设定停止跟进和恢复跟进的依据，把沉默线索从近期预测里移出去。","Define when to pause and reopen a lead. Remove silent leads from near-term forecasts.","Tetapkan bila prospek perlu dihenti dan dibuka semula. Keluarkan prospek senyap daripada ramalan terdekat."],["给三条虚拟线索分别设继续、搁置或关闭，并写明依据。","Set three fictional leads to continue, pause, or close and explain each choice.","Tetapkan tiga prospek rekaan untuk diteruskan, ditangguhkan atau ditutup berserta sebab."]],
  ],
  "video-opening": [
    [["用跳剪去掉多余停顿","Edit pauses with jump cuts","Sunting jeda dengan potongan lompat"],["跳剪能提速，也可能使画面突然跳动。用 B-roll 或换景别遮盖明显跳帧。","Jump cuts tighten pacing but may look abrupt. Cover distracting jumps with B-roll or a different shot size.","Potongan lompat mempercepat rentak. Tutup lompatan yang ketara dengan B-roll atau saiz syot berbeza."],["剪掉一段口播的两个空拍，用一段 B-roll 覆盖最突兀的一刀。","Remove two pauses from a voice clip and cover the roughest cut with B-roll.","Potong dua jeda narasi dan tutup potongan paling ketara dengan B-roll."]],
    [["给竖屏字幕留安全区","Keep captions in the safe area","Letak sari kata dalam kawasan selamat"],["不同平台的按钮会盖住边缘。把文本保持在画面内侧，并用手机尺寸检查。","Platform controls cover the edges. Keep text away from them and inspect at phone size.","Butang platform menutupi tepi. Letakkan teks jauh dari tepi dan semak pada saiz telefon."],["做一段 9:16 练习，把同一句字幕放在两个高度，比较哪处更易读。","On a 9:16 clip, compare two caption heights for phone readability.","Pada klip 9:16, bandingkan dua kedudukan sari kata untuk kebolehbacaan telefon."]],
    [["区分峰值与响度","Distinguish peaks and loudness","Bezakan puncak dan kelantangan"],["峰值看瞬间信号，响度描述听感平均。调音时同时检查突发爆音和整体听感。","Peaks are instantaneous while loudness describes overall perception. Check for both clipping and balanced volume.","Puncak ialah isyarat seketika. Kelantangan ialah persepsi keseluruhan. Semak kliping dan imbangan."],["比较两段旁白，保留不削波且听起来较均衡的设置。","Compare two voiceovers and choose a balanced level without clipping.","Bandingkan dua narasi dan pilih aras seimbang tanpa kliping."]],
    [["让第一帧和标题兑现同一承诺","Align the first frame and title","Selaraskan bingkai pertama dan tajuk"],["标题承诺一个成果时，第一帧应尽快让观众看到有关线索。","When the title promises a result, give the viewer visual evidence of it immediately.","Jika tajuk menjanjikan hasil, tunjukkan petunjuk visual dengan segera."],["给同一个主题设计两个第一帧，让同伴只看第一帧猜内容。","Design two opening frames and have someone guess the topic from each.","Reka dua bingkai pembukaan dan minta seseorang meneka topiknya."]],
    [["导出时匹配素材帧率","Match export and source frame rates","Padankan kadar bingkai eksport"],["帧率不匹配可能产生重复或丢失的帧。先确定主素材与上传平台的要求。","Mismatched frame rates can duplicate or drop frames. Check the main footage and delivery requirements.","Kadar bingkai yang berbeza boleh menduplikasi atau menggugurkan bingkai. Semak rakaman utama dan keperluan penghantaran."],["检查一段素材的分辨率和帧率，再写一个合理的导出预设。","Inspect a clip's resolution and frame rate, then choose a compatible export preset.","Semak resolusi dan kadar bingkai klip, kemudian pilih pratetap eksport sesuai."]],
    [["用三个镜头建立动作连续性","Show continuity in three shots","Tunjukkan kesinambungan dengan tiga syot"],["广角交代场景，中景交代动作，近景展示关键细节。切点尽量落在动作进行中。","A wide shot establishes place, a medium shot shows action, and a close-up reveals detail. Cut during movement.","Syot luas menunjukkan tempat, syot sederhana aksi dan syot dekat butiran. Potong ketika gerakan berlaku."],["拍一段倒水，分别规划广、中、近三个镜头和两个切换点。","Plan three shot sizes and two cuts for a short clip of pouring water.","Rancang tiga saiz syot dan dua potongan bagi klip menuang air."]],
  ],
  "coding-branches": [
    [["为阈值写边界测试","Test threshold boundaries","Uji sempadan ambang"],["用刚低于、等于、刚高于阈值的输入检查比较符。","Check comparison operators with values just below, at, and above the threshold.","Uji operator perbandingan dengan nilai di bawah, tepat pada dan di atas ambang."],["最低金额 50，测试 49.99、50 和 50.01，写出预期返回值。","Test 49.99, 50, and 50.01 for a minimum of 50. State the expected values.","Uji 49.99, 50 dan 50.01 bagi minimum 50. Nyatakan nilai jangkaan."]],
    [["用早返回保护主路径","Use guard clauses","Gunakan klausa pengawal"],["先检查缺少输入等不能继续的情况，让后续主路径保持平坦。","Return early on missing input so the ordinary path stays flat.","Pulang awal bagi input tiada supaya laluan biasa kekal ringkas."],["把处理空数组的嵌套条件改成早返回，并为原行为写两条测试。","Refactor an empty-array check to return early and write two behavior tests.","Ubah semakan tatasusunan kosong supaya pulang awal dan tulis dua ujian tingkah laku."]],
    [["明确空值和有效零值","Distinguish missing values from zero","Bezakan nilai hilang dan sifar"],["JS 的默认值规则要区分 null、undefined 和 0。用 ?? 保留有效的 0。","Distinguish null and undefined from zero. Use ?? to keep a valid zero.","Bezakan null dan undefined daripada sifar. Gunakan ?? untuk mengekalkan sifar sah."],["比较对 0、null 和 undefined 用 || 25 与 ?? 25 的结果。","Compare || 25 and ?? 25 for zero, null, and undefined.","Bandingkan || 25 dan ?? 25 bagi sifar, null dan undefined."]],
    [["用纯函数简化计算测试","Use pure functions for calculations","Gunakan fungsi tulen bagi pengiraan"],["相同输入产生相同输出且没有外部状态修改时，可以直接用输入输出写测试。","With deterministic outputs and no external mutation, write tests directly against inputs and results.","Dengan output tetap dan tiada mutasi luar, uji input dan hasil secara langsung."],["把折扣计算和界面更新拆成两个函数，为折扣函数写一个例子。","Split discount calculation from UI updates. Give one test for the calculation.","Asingkan kiraan diskaun daripada kemas kini UI. Beri satu ujian kiraan."]],
    [["区分异步等待和错误处理","Handle asynchronous failures","Kendalikan kegagalan tak segerak"],["await 负责等待 Promise，try/catch 负责捕捉被拒绝的结果。界面要有加载、成功和失败状态。","Await pauses for a promise and try/catch handles rejection. Show loading, success, and failure states.","Await menunggu promise, manakala try/catch menangani penolakan. Paparkan status memuat, berjaya dan gagal."],["画一个请求失败后允许重试的状态图，标出按钮何时恢复可用。","Sketch request states with a retry and mark when the button is enabled again.","Lakar keadaan permintaan dengan cuba semula dan tandakan bila butang diaktifkan."]],
    [["用去重键保证操作幂等","Make repeated actions idempotent","Pastikan tindakan ulangan idempoten"],["重试同一个操作时，用稳定的业务键识别已处理请求，避免重复新增记录。","Use a stable business key to recognize a repeated request and prevent duplicate records.","Gunakan kunci urus niaga tetap untuk mengenal permintaan berulang dan mengelakkan rekod pendua."],["设计一次保存因网络超时而重试的例子，写出如何确认只留下一个记录。","Describe a retried save after a timeout and how to check that only one record exists.","Huraikan simpanan yang dicuba semula selepas tamat masa dan cara mengesahkan hanya satu rekod wujud."]],
  ],
  "time-next-action": [
    [["把深度工作放到可保护的时段","Protect a deep-work block","Lindungi blok kerja mendalam"],["先排需要持续注意力的任务，再给沟通与琐事集中安排时间。","Schedule attention-heavy work first, then group communication and small tasks.","Jadualkan kerja yang memerlukan fokus dahulu, kemudian kumpulkan komunikasi dan tugasan kecil."],["在明天安排一段无会议时间并写出成果，给消息另留一段时间。","Block a meeting-free slot tomorrow with a concrete outcome and set a separate messaging slot.","Tempah masa tanpa mesyuarat esok dengan hasil jelas dan masa lain untuk mesej."]],
    [["留缓冲时间给不可预测任务","Budget a time buffer","Peruntukkan masa penampan"],["把会被打断的工作放在有余裕的时间段。用过去的完成记录估算缓冲。","Leave slack around interruptible work. Estimate buffer time from previous observations.","Sediakan ruang sekitar kerja yang mudah terganggu. Anggar penampan daripada rekod lalu."],["把连续三件事重排，在最不确定的一件之后留 15 分钟。","Reschedule three tasks with a 15-minute buffer after the most uncertain one.","Jadualkan semula tiga tugas dengan penampan 15 minit selepas tugas paling tidak pasti."]],
    [["限制同时进行的任务数","Limit work in progress","Hadkan kerja serentak"],["正在做的任务太多会增加切换和等待。设一个数量限制，先完结一项再开始下一项。","Cap simultaneous work to reduce switching and waiting. Finish one item before pulling another.","Hadkan kerja serentak untuk mengurangkan pertukaran dan masa menunggu. Siapkan satu sebelum mengambil yang lain."],["设 WIP 上限为二，从五项任务中选两项进行，其余留在待办。","With a WIP limit of two, select two of five tasks and leave the rest queued.","Dengan had WIP dua, pilih dua daripada lima tugas dan biarkan yang lain dalam giliran."]],
    [["用估计和实际时间校准","Calibrate estimates with actuals","Kalibrasi anggaran dengan tempoh sebenar"],["按任务类型记录估计与实际。用多次观察的中位数更新下一次的时间块。","Track estimated and actual durations by task type. Use several observations to recalibrate future blocks.","Rekod anggaran dan tempoh sebenar mengikut jenis tugas. Gunakan beberapa pemerhatian untuk menjadualkan semula."],["三次实际用时 24、40、50 分钟。计算中位数，给下次预订一个时段。","For durations of 24, 40, and 50 minutes, find the median and schedule the next block.","Bagi tempoh 24, 40 dan 50 minit, cari median dan jadualkan blok seterusnya."]],
    [["用完成定义减少返工","Define done before starting","Takrif siap sebelum bermula"],["可检查的交付标准让一轮专注有明确终点。","A checkable acceptance criterion sets an end point for a focus session.","Kriteria penerimaan yang boleh disemak memberi titik tamat bagi sesi fokus."],["把「写报告」改为一轮能验收的标准，写明页数、内容和保存位置。","Turn ‘write the report’ into one checkable outcome with length, content, and destination.","Tukar ‘tulis laporan’ kepada hasil boleh disemak dengan panjang, kandungan dan lokasi."]],
    [["区分日程承诺与候选任务","Separate fixed commitments and options","Bezakan komitmen tetap dan pilihan"],["截止、会议等硬约束先落到日历。候选任务在确认容量后再进时间块。","Put fixed deadlines and meetings on the calendar first. Schedule optional work after checking capacity.","Masukkan tarikh akhir dan mesyuarat tetap dahulu. Jadualkan tugas pilihan selepas menyemak kapasiti."],["先排明天两个固定事项，再选一个候选任务并注明推迟条件。","Place two fixed commitments, then add one optional task with a postponement rule.","Letak dua komitmen tetap, kemudian tambah satu tugas pilihan dengan syarat tunda."]],
  ],
  "communication-paraphrase": [
    [["用 SBI 说反馈","Give feedback with SBI","Beri maklum balas dengan SBI"],["先描述情境，再说可观察的行为与它的影响。给对方补充上下文的机会。","Describe the situation, observable behavior, and impact. Leave room for the other person's context.","Terangkan situasi, tingkah laku yang boleh dilihat dan kesannya. Beri ruang untuk konteks pihak lain."],["把「你不负责」改成一段针对交付遗漏的 SBI 反馈。","Rewrite ‘you are careless’ as SBI feedback about a missed deliverable.","Tukar ‘anda cuai’ kepada maklum balas SBI tentang hasil kerja yang tertinggal."]],
    [["先给结论再给事实","Lead with the conclusion","Mulakan dengan kesimpulan"],["短汇报用结论、依据和所需决定三部分。原则上越重要的事实越靠前。","Use conclusion, evidence, and decision needed. Put important facts first.","Gunakan kesimpulan, bukti dan keputusan diperlukan. Utamakan fakta penting."],["录 20 秒简报，先说建议推迟还是继续，然后给一个理由和请求。","Record a 20-second briefing: proceed or delay, one reason, and one request.","Rakam taklimat 20 saat: teruskan atau tunda, satu sebab dan satu permintaan."]],
    [["把争论转换成选择条件","Define decision criteria","Tetapkan kriteria keputusan"],["先约定判断标准，再比较方案。这样可把个人偏好和可检验的要求分开。","Agree on criteria before comparing options. Separate preferences from testable requirements.","Persetujui kriteria dahulu. Asingkan pilihan peribadi daripada keperluan yang boleh diuji."],["为两个候选工具给三个比较维度，标出一个强制条件。","Give two tools three comparison criteria, including one non-negotiable condition.","Beri dua alat tiga kriteria perbandingan termasuk satu syarat wajib."]],
    [["用复述核对范围","Paraphrase the scope","Nyatakan semula skop"],["复述的重点是范围、标准和时间。用一句确认问题收尾。","Restate scope, criteria, and timing. End with a confirmation question.","Nyatakan semula skop, kriteria dan masa. Akhiri dengan soalan pengesahan."],["把「下周完善一下」复述成明确的交付与截止，保留一个待确认问题。","Turn ‘improve it next week’ into a deliverable and deadline with one open question.","Tukar ‘baik pulih minggu depan’ kepada hasil dan tarikh akhir dengan satu soalan pengesahan."]],
    [["用镜像提问澄清模糊词","Clarify vague language","Jelaskan bahasa kabur"],["重复对方的关键词，再询问能观察到的标准，例如「快」具体是多少分钟。","Repeat the key term, then request an observable standard, such as a number of minutes for 'fast'.","Ulang kata utama dan minta ukuran yang boleh dilihat, seperti bilangan minit bagi ‘cepat’."],["为「更清晰」和「成本低」分别写一个可核对的澄清问题。","Write one measurable clarification each for ‘clearer’ and ‘low cost’.","Tulis satu soalan yang boleh diukur bagi ‘lebih jelas’ dan ‘kos rendah’."]],
    [["让会议纪要有负责人","Assign owners in meeting notes","Tetapkan pemilik dalam nota mesyuarat"],["对每个决定记录依据和后续动作。每项动作只指定一位负责人和一个截止时间。","Record the reason and next action for each decision. Give each action one owner and deadline.","Rekod sebab dan tindakan susulan setiap keputusan. Beri setiap tindakan satu pemilik dan tarikh akhir."],["把一段会议口头讨论整理成两条可执行的动作。","Turn a short meeting discussion into two actionable follow-ups.","Tukar perbincangan mesyuarat ringkas kepada dua tindakan susulan."]],
  ],
  "habits-cue": [
    [["把习惯定义成可观察行为","Define an observable habit","Takrif tabiat yang boleh diperhatikan"],["用动作加触发条件描述习惯，具体到可以在当天确认完成。","Specify the action and cue so it can be checked on the same day.","Nyatakan tindakan dan isyarat supaya boleh disemak pada hari yang sama."],["把「少坐一点」改成午餐后能打勾的一项小行动。","Turn ‘sit less’ into one small action you can check off after lunch.","Tukar ‘kurang duduk’ kepada tindakan kecil yang boleh ditanda selepas makan tengah hari."]],
    [["用最小版本留续航","Define a minimum version","Takrif versi minimum"],["为特别忙的日子准备一个更小的版本，仍可用同一个触发点开始。","Define a shorter version for busy days using the same cue.","Takrif versi lebih pendek untuk hari sibuk dengan isyarat yang sama."],["给一个日常习惯写正常和最小两个版本，共用一个提示。","Write normal and minimum versions of a habit with one cue.","Tulis versi biasa dan minimum bagi tabiat dengan satu isyarat."]],
    [["用环境改变行动阻力","Reduce friction in the environment","Kurangkan halangan persekitaran"],["把想做的事放到容易看到和拿到的地方，在行动时少做一个决定。","Make the desired action visible and easy to start. Remove one decision at the moment of action.","Jadikan tindakan diingini kelihatan dan mudah dimulakan. Buang satu keputusan ketika hendak bertindak."],["选择一个小习惯，提前摆好工具，记下少掉的一个步骤。","Set out a tool for one habit and note the step it removes.","Sediakan alat bagi satu tabiat dan catat langkah yang dihapuskan."]],
    [["把偶尔中断和趋势分开看","Track trends beyond streaks","Pantau trend selain rentetan"],["连续记录与周完成比例衡量不同维度。单天遗漏可以记录原因，下一次重新开始。","A streak and a weekly completion rate measure different things. Record the missed day and reset at the next cue.","Rentetan dan kadar mingguan mengukur perkara berbeza. Catat hari yang terlepas dan mula pada isyarat seterusnya."],["计算一周做了五天的完成率，并写一个下周的重启提示。","Calculate the weekly rate for five completed days and write a restart cue.","Kira kadar mingguan bagi lima hari siap dan tulis isyarat untuk bermula semula."]],
    [["识别触发条件失效","Notice when a cue fails","Kenali apabila isyarat gagal"],["先确定是没遇到触发点、动作太大，还是环境临时改变。针对原因调一处。","Find whether the cue was absent, the action too large, or the environment changed. Adjust one factor.","Kenal pasti sama ada isyarat tiada, tindakan terlalu besar atau persekitaran berubah. Laras satu faktor."],["给三次遗漏各写一个可能原因，只选择一处改动测试一周。","List a reason for each of three misses and test one change for a week.","Senaraikan sebab bagi tiga kali terlepas dan uji satu perubahan selama seminggu."]],
    [["把复盘做成一次小实验","Review a habit as a small experiment","Semak tabiat sebagai eksperimen kecil"],["先写要改善的指标，每次只调一个变量，约定复查日期。","Choose a metric, change one variable, and set a review date.","Pilih ukuran, ubah satu pemboleh ubah dan tetapkan tarikh semakan."],["为一个常忘记的例行事项设一个新提示，并计划一周后如何比较结果。","Set a new cue for a forgotten routine and plan a one-week comparison.","Tetapkan isyarat baharu bagi rutin yang sering terlupa dan rancang perbandingan seminggu."]],
  ],
  "writing-summary": [
    [["用主张、证据、影响三段写摘要","Summarize claim, evidence, and impact","Ringkaskan dakwaan, bukti dan kesan"],["摘要保留关键主张、支撑证据及对读者的影响，省掉重复背景。","Keep the key claim, its evidence, and the reader's implications. Drop repeated background.","Kekalkan dakwaan utama, bukti dan kesan kepada pembaca. Buang latar yang berulang."],["选一段材料，各写一句主张、证据和影响。","Write one sentence each for claim, evidence, and impact.","Tulis satu ayat bagi dakwaan, bukti dan kesan."]],
    [["区分转述和直接引文","Separate paraphrase from quotation","Bezakan olahan dan petikan"],["直接引用保留原字句并标来源。转述用自己的句子，同时保留原意和限定条件。","Quote exact wording and cite the source. Paraphrase in your own words while preserving meaning and qualifiers.","Petik kata asal dengan sumber. Olah dengan kata sendiri sambil mengekalkan maksud dan syarat."],["从同一段材料写一条直接引文，再写一条明确标出处的转述。","Write one exact quote and one sourced paraphrase from a passage.","Tulis satu petikan tepat dan satu olahan bersumber daripada satu petikan."]],
    [["把长文拆成问题索引","Index long text by question","Indekskan teks panjang mengikut soalan"],["用读者会问的问题做小标题，把答案放在对应段落。","Use reader questions as headings and put each answer under its question.","Gunakan soalan pembaca sebagai tajuk dan letak setiap jawapan di bawah soalan tersebut."],["用三条问题为一篇文章写索引，每条下边只写一句答案。","Outline an article with three questions and one sentence per answer.","Rangka artikel dengan tiga soalan dan satu ayat bagi setiap jawapan."]],
    [["用逆向提纲修订","Revise with a reverse outline","Semak dengan rangka songsang"],["写完后给每段加一句功能说明。重复段落可以合并，位置不合适的段落可以重排。","After drafting, label each paragraph's purpose. Merge repeated sections and reorder misplaced ones.","Selepas menulis, labelkan fungsi setiap perenggan. Gabungkan ulangan dan susun semula yang tersasar."],["给三段旧文字各标一个用途，再删掉或重排至少一段。","Label the purpose of three old paragraphs and cut or reorder at least one.","Labelkan tujuan tiga perenggan lama dan buang atau susun semula sekurang-kurangnya satu."]],
    [["把文档修订写成决策记录","Record the reasoning behind edits","Rekod alasan di sebalik suntingan"],["重要变更要保留日期、决定以及依据，便于回看时理解当初的约束。","Keep the date, decision, and reasoning for major changes so the original constraints are clear later.","Simpan tarikh, keputusan dan alasan bagi perubahan penting agar kekangannya dapat difahami kemudian."],["为一次标题变更写三行记录，分别说明日期、决策和理由。","Write three lines for a title change: date, decision, and reason.","Tulis tiga baris bagi perubahan tajuk: tarikh, keputusan dan sebab."]],
    [["用信息层级写一页简报","Structure a one-page briefing","Susun taklimat satu halaman"],["标题给出可执行结论，正文先放最相关数字，再写限制和下一步。","Put an actionable takeaway in the title. Follow with key numbers, limitations, and next actions.","Letak kesimpulan boleh tindakan dalam tajuk. Susuli dengan angka penting, batasan dan langkah seterusnya."],["把一篇资料压缩成一页大纲，保留一个数字、一项限制和一项下一步。","Reduce a source to a one-page outline with one number, one limitation, and one next action.","Padatkan sumber kepada rangka satu halaman dengan satu angka, batasan dan tindakan seterusnya."]],
  ],
});

const dailyLessonDeck = Array.from({ length: 6 }, (_, index) =>
  Object.keys(dailyLessonTopics).map(topicId => {
    const [title, explanation, practice] = dailyLessonTopics[topicId][index];
    return {
      id: `daily-${topicId}-${index + 1}`, topicId, title, explanation, practice,
      example: dailyLessonExamples[topicId][index],
    };
  })
).flat();

function lessonsForDate(date) {
  const dayNumber = Math.floor(Date.parse(date + "T00:00:00Z") / 86400000);
  const size = dailyLessonDeck.length;
  const start = ((dayNumber * 5) % size + size) % size;
  return Array.from({ length: 5 }, (_, offset) => dailyLessonDeck[(start + offset) % size]);
}
