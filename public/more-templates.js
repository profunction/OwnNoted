// Decision record follows MADR (MIT or CC0-1.0, github.com/adr/madr).
// Incident review follows dastergon/postmortem-templates (CC0-1.0).
const templateRows = [
  ["work", "决策记录|Decision record|Rekod keputusan", [
    "背景和问题|Context and problem|Konteks dan masalah", "旧系统每周停机两次，要不要更换？|The old system stops twice a week. Should we replace it?|Sistem lama terhenti dua kali seminggu. Perlukah diganti?",
    "考虑因素|Decision drivers|Faktor keputusan", "预算、上线时间、员工是否会用|Budget, launch date, ease of use for staff|Bajet, tarikh mula, kemudahan untuk staf",
    "可选方案|Considered options|Pilihan", "A 修补 · B 换新 · C 暂时不动|A repair · B replace · C leave for now|A baiki · B ganti · C kekalkan dahulu",
    "决定和理由|Outcome and reason|Keputusan dan sebab", "选 B，两年总成本最低。|Choose B. It costs least over two years.|Pilih B. Kos dua tahun paling rendah.",
    "好处与代价|Consequences|Kesan", "停机减少，但需要两天培训。|Less downtime, but two days of training.|Kurang gangguan, tetapi perlu latihan dua hari."]],
  ["work", "事故复盘|Incident review|Semakan insiden", [
    "发生了什么|Summary and impact|Ringkasan dan kesan", "网站停了 40 分钟，12 张订单受影响。|The site was down for 40 minutes, affecting 12 orders.|Laman terhenti 40 minit dan menjejaskan 12 pesanan.",
    "根本原因|Root causes|Punca", "证书到期，没有提醒。|A certificate expired without a reminder.|Sijil tamat tempoh tanpa peringatan.",
    "怎样发现和解决|Detection and resolution|Pengesanan dan penyelesaian", "客户来电后更新证书。|Renewed after a customer called.|Diperbaharui selepas pelanggan menelefon.",
    "做得好和做得不好|What went well and wrong|Apa yang baik dan kurang baik", "回复很快，但监控没有报警。|Fast replies, but no alert.|Balasan pantas, tetapi tiada amaran."],
    "改进行动|Action|Tindakan;负责人|Owner|Pemilik;截止|Due|Tarikh akhir", "设置到期提醒|Add expiry reminder|Tambah peringatan;我|Me|Saya;周五|Friday|Jumaat"],
  ["work", "项目进展周报|Project status report|Laporan status projek", [
    "本周完成|Done this week|Siap minggu ini", "首页设计已确认。|Home page design approved.|Reka bentuk laman utama diluluskan.",
    "下周计划|Next week|Minggu depan", "开始做付款页面。|Start the payment page.|Mula halaman pembayaran.",
    "风险和需要的帮助|Risks and help needed|Risiko dan bantuan", "还在等客户提供产品照片。|Waiting for product photos from the client.|Menunggu foto produk daripada pelanggan."]],
  ["work", "项目启动单|Project kickoff|Permulaan projek", [
    "为什么做|Why|Sebab", "客户每天花两小时手动录单。|The client spends two hours a day entering orders.|Pelanggan mengambil dua jam sehari memasukkan pesanan.",
    "做什么，不做什么|In and out of scope|Dalam dan luar skop", "做订单录入，不做会计。|Order entry, no accounting.|Kemasukan pesanan, tanpa perakaunan.",
    "怎样算成功|Success measure|Ukuran kejayaan", "录单时间降到 20 分钟。|Order entry takes 20 minutes.|Kemasukan pesanan mengambil 20 minit."],
    "里程碑|Milestone|Pencapaian;负责人|Owner|Pemilik;日期|Date|Tarikh", "第一版试用|First trial|Percubaan pertama;我|Me|Saya;月底|Month end|Hujung bulan"],
  ["work", "一对一谈话|One-on-one|Perbincangan bersemuka", [
    "近况|How things are going|Perkembangan", "最近哪件事最顺，哪件事最卡？|What went best, and what is stuck?|Apa yang lancar dan apa yang tersekat?",
    "反馈|Feedback|Maklum balas", "报告写得清楚，可以早一天发。|Clear report. Send it a day earlier.|Laporan jelas. Hantar sehari lebih awal.",
    "约定的下一步|Agreed next step|Langkah dipersetujui", "下周一起看新流程。|Review the new process together next week.|Semak proses baharu bersama minggu depan."]],
  ["work", "客户跟进|Client follow-up|Susulan pelanggan", [
    "客户需要|What the client needs|Keperluan pelanggan", "想把预约放到网上。|Wants online bookings.|Mahu tempahan dalam talian.",
    "顾虑|Concerns|Kebimbangan", "担心员工不会用。|Worried staff cannot use it.|Bimbang staf tidak tahu guna."],
    "日期|Date|Tarikh;联系内容|Contact|Hubungan;下一步|Next step|Langkah seterusnya", "周一|Monday|Isnin;发报价|Sent quote|Hantar sebut harga;周四致电|Call Thursday|Telefon Khamis"],
  ["work", "标准操作流程|Standard procedure|Prosedur standard", [
    "什么时候用|When to use|Bila digunakan", "每天关店前。|Before closing each day.|Sebelum tutup setiap hari.",
    "步骤|Steps|Langkah", "1 点算现金 · 2 核对记录 · 3 锁柜|1 count cash · 2 check records · 3 lock up|1 kira tunai · 2 semak rekod · 3 kunci",
    "出错时怎么办|If something goes wrong|Jika berlaku masalah", "金额不符先拍照，再通知主管。|Photograph any mismatch, then tell the manager.|Ambil gambar jika berbeza, kemudian maklumkan pengurus."]],
  ["work", "目标与关键结果|Objectives and key results|Objektif dan hasil utama", [
    "目标|Objective|Objektif", "让新客户更快开始使用。|Help new clients start sooner.|Bantu pelanggan baharu bermula lebih cepat."],
    "关键结果|Key result|Hasil utama;起点|Start|Mula;目标值|Target|Sasaran;现在|Now|Kini", "首次使用天数|Days to first use|Hari ke penggunaan pertama;10;3;7"],
  ["work", "面试记录|Interview notes|Nota temu duga", [
    "职位和重点|Role and focus|Jawatan dan fokus", "客服，重点看沟通。|Customer support, focus on communication.|Khidmat pelanggan, fokus komunikasi.",
    "具体例子|Concrete examples|Contoh khusus", "请对方讲一次处理投诉的经过。|Ask about one complaint they handled.|Tanya tentang satu aduan yang dikendalikan.",
    "结论|Conclusion|Kesimpulan", "进入第二轮，确认上班时间。|Second round. Confirm working hours.|Pusingan kedua. Sahkan waktu kerja."]],
  ["study", "错题本|Mistake log|Log kesilapan", [
    "为什么错|Why I got it wrong|Sebab silap", "把条件看漏了。|I missed a condition.|Saya terlepas satu syarat.",
    "下次怎么做|What to do next time|Cara seterusnya", "先圈出题目里的数字。|Circle the numbers first.|Bulatkan nombor dahulu."],
    "题目|Question|Soalan;我的答案|My answer|Jawapan saya;正确答案|Correct answer|Jawapan betul", "7 × 8;54;56"],
  ["study", "考试复习计划|Exam revision plan|Pelan ulang kaji", [
    "考试日期和范围|Date and coverage|Tarikh dan skop", "6 月 10 日，第 1 到第 6 章。|10 June, chapters 1 to 6.|10 Jun, bab 1 hingga 6."],
    "章节|Chapter|Bab;熟悉程度|Confidence|Keyakinan;复习日|Review day|Hari ulang kaji", "第 1 章|Chapter 1|Bab 1;一半|Half|Separuh;周二|Tuesday|Selasa"],
  ["study", "费曼学习法|Explain it simply|Terangkan dengan mudah", [
    "用简单的话解释|Explain in plain words|Terang dengan ayat mudah", "利息是借钱的价钱。|Interest is the price of borrowing.|Faedah ialah harga pinjaman.",
    "哪里讲不清楚|Where I got stuck|Di mana saya tersekat", "复利为什么越滚越快？|Why does compound interest speed up?|Mengapa faedah kompaun semakin laju?",
    "重新解释一次|Explain again|Terangkan semula", "利息也开始产生利息。|The interest starts earning interest.|Faedah turut menjana faedah."]],
  ["study", "读书笔记|Book notes|Nota buku", [
    "这本书讲什么|What it is about|Tentang buku", "用一两句话写下来。|Write one or two sentences.|Tulis satu atau dua ayat.",
    "喜欢的句子|Favourite passages|Petikan kegemaran", "记下页码，方便回去找。|Note the page number.|Catat nombor halaman.",
    "我要用在哪里|How I will use it|Cara saya menggunakannya", "这周试一个做法。|Try one idea this week.|Cuba satu idea minggu ini."]],
  ["personal", "每日日记|Daily journal|Jurnal harian", [
    "今天发生的事|What happened|Apa yang berlaku", "和老朋友吃饭。|Dinner with an old friend.|Makan malam dengan kawan lama.",
    "感谢的三件事|Three good things|Tiga perkara baik", "天气好 · 准时下班 · 好好睡觉|Good weather · left on time · slept well|Cuaca baik · balik tepat masa · tidur lena",
    "明天最重要的事|Most important tomorrow|Paling penting esok", "交报告。|Submit the report.|Hantar laporan."]],
  ["personal", "旅行计划|Travel plan|Pelan perjalanan", [
    "要带的东西|Packing list|Senarai barang", "护照 · 充电器 · 药品|Passport · charger · medicine|Pasport · pengecas · ubat",
    "预订资料|Bookings|Tempahan", "航班、酒店和确认号码。|Flights, hotel and confirmation numbers.|Penerbangan, hotel dan nombor pengesahan."],
    "日期|Date|Tarikh;行程|Plan|Rancangan;预算|Budget|Bajet", "第一天|Day 1|Hari 1;老街散步|Walk the old town|Jalan di pekan lama;RM 80"],
  ["personal", "食谱|Recipe|Resipi", [
    "材料|Ingredients|Bahan", "鸡蛋 2 个，番茄 3 个|2 eggs, 3 tomatoes|2 telur, 3 tomato",
    "步骤|Steps|Langkah", "先炒蛋，再炒番茄，最后混合。|Fry the eggs, then the tomatoes, then combine.|Goreng telur, kemudian tomato, kemudian campurkan.",
    "下次调整|Next time|Lain kali", "少放一点糖。|Use less sugar.|Kurangkan gula."]],
  ["personal", "习惯追踪|Habit tracker|Penjejak tabiat", [
    "为什么想养成|Why it matters|Mengapa penting", "想早上更有精神。|More energy in the morning.|Lebih bertenaga pada waktu pagi."],
    "习惯|Habit|Tabiat;一|Mon|Isn;二|Tue|Sel;三|Wed|Rab;四|Thu|Kha;五|Fri|Jum;六|Sat|Sab;日|Sun|Aha", "散步|Walk|Berjalan;✓;✓;;✓;;;"],
  ["personal", "每月回顾|Monthly review|Semakan bulanan", [
    "这个月的成果|Wins|Kejayaan", "读完两本书。|Finished two books.|Habis dua buku.",
    "没做到的和原因|What slipped and why|Apa yang tertinggal", "运动停了，因为加班。|Exercise stopped because of overtime.|Senaman terhenti kerana kerja lebih masa.",
    "下个月只做三件事|Three things for next month|Tiga perkara bulan depan", "先写最重要的一件。|Start with the most important.|Mulakan dengan yang paling penting."]],
  ["work", "问 AI 之前|Before asking AI|Sebelum bertanya AI", [
    "高度：真正要的结果|Height: the result you really want|Tinggi: hasil sebenar", "不只是「改这句话」，而是「让差评变少」。写下目标、它能看的资料，和怎样算做好。|Not \"fix this sentence\" but \"get fewer bad reviews\". Write the goal, the material it may use and how to tell it worked.|Bukan \"betulkan ayat ini\" tetapi \"kurangkan ulasan buruk\". Tulis matlamat, bahan yang boleh digunakan dan cara menilai hasilnya.",
    "深度：专家会怎么做|Depth: how an expert would work|Mendalam: cara pakar bekerja", "先问：最好的专家会看哪些数据，按什么步骤做？再请它照着做。|First ask which numbers the best expert would check and in what order. Then ask it to work that way.|Mula-mula tanya data yang disemak oleh pakar terbaik dan langkahnya. Kemudian minta ia bekerja begitu.",
    "广度：换一条路|Breadth: another way|Luas: cara lain", "把「写报告」换成「让忙的人 30 分钟看懂」。别的行业会怎么解决？|Change \"write a report\" to \"help a busy person understand it in 30 minutes\". How would another trade solve this?|Tukar \"tulis laporan\" kepada \"bantu orang sibuk faham dalam 30 minit\". Bagaimana bidang lain menyelesaikannya?",
    "检查答案|Check the answer|Semak jawapan", "数字和引用要自己核对。它没做到什么？|Check the numbers and quotations yourself. What did it leave out?|Semak sendiri angka dan petikan. Apa yang tertinggal?"]],
];
const templateWords = value => { const parts = value.split("|"); return parts.length === 3 ? parts : [value, value, value]; };
for (const [category, name, sections, header, sample] of templateRows) {
  const pairs = [];
  for (let index = 0; index < sections.length; index += 2) pairs.push([templateWords(sections[index]), templateWords(sections[index + 1])]);
  noteTemplates.push({
    category, name: templateWords(name), sections: pairs,
    ...(header && { table: [header, sample].map(row => row.split(";").map(templateWords)) }),
  });
}
