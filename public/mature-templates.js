// Written for OwnNoted: calm pages for household, money, health, work and family matters.
// [category, line icon, calm tone, picture icon, bright tone, name, layout]
const matureRows = [
  ["personal", "wallet", "navy", "money-bag", "mint", "家庭预算|Household budget|Bajet isi rumah", [
    ["say", "blue", "本月收入：    固定支出：    可以动用：|Income this month:    Fixed costs:    Left to use:|Pendapatan bulan ini:    Kos tetap:    Baki:"],
    ["table", "项目|Item|Perkara;预算|Planned|Dirancang;实际|Actual|Sebenar;差额|Difference|Beza", "房贷 / 房租|Mortgage / rent|Pinjaman rumah / sewa", "水电网络|Utilities and internet|Utiliti dan internet", "伙食|Food|Makanan", "交通|Transport|Pengangkutan", "家人|Family|Keluarga", "储蓄|Savings|Simpanan"],
    ["h", "这个月的大笔支出|Large expenses this month|Perbelanjaan besar bulan ini"], ["list", "", ""],
    ["h", "下个月要调整|To adjust next month|Untuk diubah bulan depan"], ["p"]]],
  ["personal", "landmark", "ink", "bar-chart", "ocean", "贷款和债务|Loans and debts|Pinjaman dan hutang", [
    ["table", "贷款|Loan|Pinjaman;剩余|Balance|Baki;利率|Rate|Kadar;每月还款|Monthly|Bulanan;到期|Ends|Tamat", "房贷|Home|Rumah", "车贷|Car|Kereta", "信用卡|Credit card|Kad kredit", ""],
    ["say", "yellow", "每月还款总额：    占收入的比例：|Total monthly payment:    Share of income:|Jumlah bayaran bulanan:    Peratus pendapatan:"],
    ["h", "先还哪一笔，为什么|Which to clear first, and why|Hutang mana didahulukan, dan sebabnya"], ["p"],
    ["h", "要问银行的事|Questions for the bank|Soalan untuk bank"], ["check", "提前还款有没有罚款|Is there a fee for early repayment|Ada caj bayaran awal atau tidak", "可不可以降低利率|Can the rate be lowered|Boleh kadar dikurangkan", ""]]],
  ["personal", "shield-check", "sage", "clipboard", "sky", "保险和重要文件|Insurance and papers|Insurans dan dokumen", [
    ["say", "gray", "只写文件放在哪里，不要写密码和完整卡号。|Write where things are kept. Do not write passwords or full card numbers.|Tulis tempat simpanan sahaja. Jangan tulis kata laluan atau nombor kad penuh."],
    ["table", "保单|Policy|Polisi;公司|Company|Syarikat;保额|Cover|Perlindungan;到期|Renews|Diperbaharui", "医疗|Medical|Perubatan", "人寿|Life|Hayat", "汽车|Car|Kereta", "房屋|Home|Rumah"],
    ["h", "文件放在哪里|Where papers are kept|Tempat simpan dokumen"], ["table", "文件|Document|Dokumen;地方|Place|Tempat", "身份证 / 护照|Identity card / passport|Kad pengenalan / pasport", "房契和合约|Property papers|Dokumen hartanah", "遗嘱|Will|Wasiat"],
    ["h", "紧急时找谁|Who to call|Siapa dihubungi"], ["list", "", ""]]],
  ["personal", "heart-pulse", "wine", "stethoscope", "rose", "健康检查记录|Health record|Rekod kesihatan", [
    ["say", "red", "过敏：    长期用药：    血型：|Allergies:    Regular medicine:    Blood type:|Alahan:    Ubat tetap:    Jenis darah:"],
    ["table", "日期|Date|Tarikh;血压|Blood pressure|Tekanan darah;血糖|Blood sugar|Gula darah;体重|Weight|Berat;备注|Note|Catatan", "", "", ""],
    ["h", "看诊记录|Doctor visits|Lawatan doktor"], ["table", "日期|Date|Tarikh;医生|Doctor|Doktor;结果|Result|Keputusan;复诊|Next visit|Temujanji", "", ""],
    ["h", "下次要问医生|Ask the doctor next time|Tanya doktor nanti"], ["check", "", ""]]],
  ["work", "briefcase-business", "slate", "laptop", "ocean", "求职进度|Job search|Pencarian kerja", [
    ["say", "blue", "目标职位：    期望薪资：    最快上班：|Target role:    Expected salary:    Can start:|Jawatan sasaran:    Gaji dijangka:    Boleh mula:"],
    ["table", "公司|Company|Syarikat;职位|Role|Jawatan;申请日|Applied|Tarikh mohon;进度|Stage|Peringkat;下一步|Next|Seterusnya", "", "", "", ""],
    ["h", "面试准备|Interview preparation|Persediaan temu duga"], ["check", "了解公司最近在做什么|Learn what the company is doing now|Kaji perkembangan syarikat", "准备三个工作成果和数字|Prepare three results with numbers|Sediakan tiga pencapaian dengan angka", "准备两个要问对方的问题|Prepare two questions to ask|Sediakan dua soalan", "面试后写感谢信|Send a thank-you note|Hantar ucapan terima kasih"]]],
  ["work", "target", "navy", "bullseye", "night", "年度目标|Year plan|Pelan tahunan", [
    ["say", "purple", "今年最重要的一件事：|The one thing that matters most this year:|Satu perkara terpenting tahun ini:"],
    ["table", " ;目标|Goal|Matlamat;怎样算做到|How I will know|Cara mengukur", "事业|Career|Kerjaya", "财务|Money|Kewangan", "健康|Health|Kesihatan", "家庭|Family|Keluarga", "学习|Learning|Pembelajaran"],
    ["table", "季度|Quarter|Suku tahun;重点|Focus|Fokus;回顾|Review|Semakan", "Q1", "Q2", "Q3", "Q4"],
    ["h", "今年不做的事|What I will not do|Perkara yang tidak akan dibuat"], ["list", "", ""]]],
  ["personal", "chart-line", "ink", "bar-chart", "night", "投资记录|Investment log|Rekod pelaburan", [
    ["table", "日期|Date|Tarikh;项目|Holding|Pegangan;买 / 卖|Buy / sell|Beli / jual;金额|Amount|Amaun;理由|Reason|Sebab", "", "", ""],
    ["h", "买之前先回答|Answer before buying|Jawab sebelum membeli"], ["check", "我能用两句话说明它怎样赚钱|I can say in two sentences how it earns|Saya boleh terangkan cara ia menjana wang", "这笔钱五年内用不到|I will not need this money for five years|Saya tidak perlukan wang ini dalam lima tahun", "跌一半我也能接受|I could accept a fall by half|Saya boleh terima jika nilainya jatuh separuh"],
    ["say", "gray", "什么情况下会卖：|I will sell if:|Saya akan jual jika:"],
    ["h", "回头看：当时的理由对吗|Looking back: was the reason right|Imbas kembali: betulkah sebabnya"], ["p"]]],
  ["personal", "users", "clay", "red-heart", "sand", "照顾父母|Caring for parents|Menjaga ibu bapa", [
    ["table", "药物|Medicine|Ubat;份量|Dose|Dos;时间|Time|Masa;剩多少|Left|Baki", "", "", ""],
    ["h", "复诊和约会|Appointments|Temujanji"], ["table", "日期|Date|Tarikh;地点|Place|Tempat;谁陪|Who goes along|Peneman", "", ""],
    ["h", "家人分工|Who does what|Pembahagian tugas"], ["check", "陪看医生|Doctor visits|Temani ke doktor", "买日用品|Shopping|Beli barang", "费用分担|Sharing costs|Kongsi kos", "每天打电话|Daily call|Telefon setiap hari"],
    ["say", "orange", "最近要留意的变化：|Changes to watch:|Perubahan untuk diperhatikan:"]]],
  ["personal", "house", "stone", "house", "sand", "买房和装修|Home and renovation|Rumah dan ubah suai", [
    ["say", "blue", "总预算：    已付：    完工日期：|Total budget:    Paid:    Finish by:|Jumlah bajet:    Dibayar:    Siap pada:"],
    ["table", "工程|Work|Kerja;承包商|Contractor|Kontraktor;报价|Quote|Sebut harga;已付|Paid|Dibayar;状态|Status|Status", "", "", "", ""],
    ["h", "签约前确认|Before signing|Sebelum menandatangani"], ["check", "至少比较三份报价|Compare at least three quotes|Banding sekurang-kurangnya tiga sebut harga", "付款分几期、什么时候付|Payment stages and dates|Peringkat dan tarikh bayaran", "保修多久|Length of warranty|Tempoh jaminan", "超出预算怎么处理|What happens if it costs more|Tindakan jika kos melebihi bajet"],
    ["h", "验收时发现的问题|Problems found at handover|Masalah semasa serahan"], ["list", "", ""]]],
  ["personal", "scale", "slate", "puzzle-piece", "lilac", "重大决定|Big decision|Keputusan besar", [
    ["say", "purple", "要决定的事：    最迟哪天决定：|To decide:    Decide by:|Perlu diputuskan:    Selewat-lewatnya:"],
    ["table", " ;选择一|Option 1|Pilihan 1;选择二|Option 2|Pilihan 2;不改变|No change|Kekal", "好处|Benefits|Kelebihan", "代价|Costs|Kos", "最坏的情况|Worst case|Keadaan terburuk", "能不能反悔|Can it be undone|Boleh diubah semula"],
    ["h", "谁会受到影响|Who is affected|Siapa yang terkesan"], ["p"], ["h", "决定和理由|Decision and reason|Keputusan dan sebab"], ["p"],
    ["say", "gray", "三个月后回来检查：|Check again in three months:|Semak semula selepas tiga bulan:"]]],
  ["work", "handshake", "sage", "handshake", "mint", "客户档案|Client file|Fail pelanggan", [
    ["say", "blue", "客户：    联络人：    决定权在谁：|Client:    Contact:    Who decides:|Pelanggan:    Orang dihubungi:    Pembuat keputusan:"],
    ["table", "日期|Date|Tarikh;谈了什么|Discussed|Perbincangan;承诺|Promised|Janji;下次联络|Next contact|Hubungi semula", "", "", ""],
    ["h", "对方真正在意的|What they care about|Perkara yang dipentingkan"], ["list", "", ""],
    ["h", "报价和付款|Quote and payment|Sebut harga dan bayaran"], ["table", "报价|Quote|Sebut harga;金额|Amount|Amaun;状态|Status|Status", "", ""]]],
  ["personal", "file-text", "stone", "speech-balloon", "sky", "家庭会议|Family meeting|Mesyuarat keluarga", [
    ["say", "yellow", "日期：    参加的人：|Date:    Present:|Tarikh:    Hadir:"],
    ["h", "这次要谈|To discuss|Untuk dibincangkan"], ["list", "钱|Money|Wang", "家务|Housework|Kerja rumah", "孩子和长辈|Children and elders|Anak dan warga emas"],
    ["h", "说好的事|Agreed|Persetujuan"], ["table", "事情|What|Perkara;谁负责|Who|Siapa;什么时候|When|Bila", "", "", ""],
    ["say", "gray", "下次开会：|Next meeting:|Mesyuarat seterusnya:"]]],
];
for (const [category, line, calm, icon, tone, name, layout] of matureRows) {
  noteTemplates.push({
    category, name: templateWords(name), layout, grown: true, cover: { icon, tone }, calm: { icon: `line-${line}`, tone: calm },
    sections: layout.filter(part => part[0] === "h").map(part => [templateWords(part[1]), ["", "", ""]]),
  });
}
