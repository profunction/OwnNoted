// "I want to sell New Year cookies" becomes a page of ideas for that, not an empty form. It works offline from the lists below.
// The questions follow well-known free methods: who, what and why, SCAMPER, and planning backwards from the day it must be ready.
// Texts are Chinese|English|Malay. {x} is the thing the person wrote.
const ideaGoods = [
  { test: /年饼|年餅|新年.{0,4}(?:饼|cookie|零食|小吃)|(?:cny|new year|raya|festive).{0,8}(?:cookie|biscuit|snack)|kuih raya|biskut raya|cookies?|曲奇|饼干|biskut/i, food: true,
    who: ["公司送客户和员工|Companies, for clients and staff|Syarikat, untuk pelanggan dan staf;体面、能开单、一次买很多|Looks good, invoice, many at once|Nampak kemas, invois, banyak sekali gus;直接问认识的老板和人事部|Ask bosses and HR you know|Tanya bos dan HR yang dikenali",
      "没时间做的家庭|Families with no time to bake|Keluarga yang tiada masa;像家里做的味道、新鲜|Homemade taste, fresh|Rasa buatan rumah, segar;邻居、家长和 WhatsApp 群|Neighbours, parents, WhatsApp groups|Jiran, ibu bapa, kumpulan WhatsApp",
      "拜年要带伴手礼的人|Visitors who bring a gift|Tetamu yang membawa hadiah;漂亮、好提、价钱刚好|Pretty, easy to carry, fair price|Cantik, mudah dibawa, harga sesuai;短视频、市集、办公室试吃|Short videos, bazaars, office tasting|Video pendek, bazar, rasa di pejabat"],
    items: ["黄梨挞|Pineapple tarts|Tart nanas", "花生饼|Peanut cookies|Biskut kacang", "蜂窝饼|Honeycomb cookies (kuih loyang)|Kuih loyang", "鸡蛋卷|Love letters (kuih kapit)|Kuih kapit", "杏仁饼|Almond cookies|Biskut badam", "迷你虾米卷|Mini prawn rolls|Popia udang mini", "牛油曲奇|Butter cookies|Biskut mentega", "少糖版，给长辈|Less-sugar version for elders|Versi kurang gula untuk warga emas"],
    twists: ["「四款小罐」：选不了就全都要|\"Four small jars\" for people who cannot choose|\"Empat balang kecil\" untuk yang sukar memilih", "罐子贴上客人的姓或公司名字|Put the family or company name on the jar|Letak nama keluarga atau syarikat pada balang", "附一张祝福卡，客人说内容你来写|Add a greeting card with the customer's words|Sertakan kad ucapan dengan kata-kata pelanggan", "把一种传统口味换个新味道，例如咸蛋、抹茶、斑兰|Give one classic a new taste: salted egg, matcha, pandan|Beri rasa baharu: telur masin, matcha, pandan", "先卖一小包试吃，满意再买大罐|Sell a small tasting pack before the big jar|Jual pek rasa kecil sebelum balang besar"] },
  { test: /月饼|mooncake|kuih bulan/i, food: true,
    items: ["传统莲蓉蛋黄|Lotus paste with yolk|Pes teratai dengan kuning telur", "冰皮小月饼|Mini snow-skin|Mini kulit salji", "少糖版|Less sugar|Kurang gula", "咸口味，例如五仁或肉松|Savoury, such as mixed nuts or floss|Rasa masin, seperti kacang campur", "一口大小的混合盒|Bite-size mixed box|Kotak campuran saiz kecil", "小朋友动手做的材料包|A make-it-yourself kit for children|Kit buat sendiri untuk kanak-kanak"] },
  { test: /粽|rice dumpling|zongzi|bak chang/i, food: true,
    items: ["传统咸肉粽|Classic savoury pork|Klasik berperisa", "娘惹粽|Nyonya dumpling|Bak chang nyonya", "碱水粽配椰糖|Alkaline dumpling with palm sugar|Kicang dengan gula melaka", "素粽|Vegetarian|Vegetarian", "迷你粽，一口一个|Mini, one bite each|Mini, sekali suap", "冷冻包装，可以寄|Frozen pack that can be sent|Pek beku yang boleh dihantar"] },
  { test: /奶茶|咖啡|饮料|饮品|果汁|茶|coffee|\btea\b|drinks?|juice|kopi|minuman/i, food: true,
    items: ["一款招牌，名字要好记|One signature drink with a memorable name|Satu minuman istimewa dengan nama mudah diingat", "大瓶装，给办公室分享|A big bottle for the office|Botol besar untuk pejabat", "少糖或无糖|Less or no sugar|Kurang atau tanpa gula", "本地口味，例如椰糖、斑兰|Local tastes such as palm sugar and pandan|Rasa tempatan seperti gula melaka dan pandan", "热天和下雨天各一款|One for hot days, one for rain|Satu untuk hari panas, satu untuk hujan", "早餐配套：饮料加小吃|Breakfast set: a drink and a snack|Set sarapan: minuman dan snek"] },
  { test: /吃|食物|美食|蛋糕|面包|便当|饭|面$|小吃|零食|辣椒酱|甜品|food|cakes?|bread|meal|lunch|snacks?|dessert|sambal|makanan|kek|roti|nasi/i, food: true,
    items: ["一款最拿手的，先只卖它|Your best one first, and only that|Satu yang terbaik dahulu", "一人份小包装|A small pack for one|Pek kecil untuk seorang", "家庭分享装|A family pack|Pek keluarga", "健康版：少油、少糖或素食|Healthier: less oil, less sugar or vegetarian|Lebih sihat: kurang minyak, kurang gula atau vegetarian", "冷冻或耐放，可以寄|Frozen or long-lasting, can be sent|Beku atau tahan lama, boleh dihantar", "每周限定口味|A special taste each week|Rasa istimewa setiap minggu"] },
  { test: /衣|裤|裙|鞋|包包|饰品|首饰|clothes|clothing|fashion|shirts?|dress|shoes?|bags?|jewel|baju|pakaian|tudung|kasut/i,
    items: ["一套配好，不用想怎么穿|A full outfit, ready to wear|Satu set lengkap, sedia dipakai", "上班和周末都能穿的基本款|Basics for work and weekends|Asas untuk kerja dan hujung minggu", "节日或婚礼穿的|For festivals and weddings|Untuk perayaan dan majlis", "难买的尺码：很小或很大|Hard-to-find sizes, very small or large|Saiz sukar dicari", "一家人同款|Matching sets for the family|Set sedondon keluarga", "小配件，凑免邮|Small extras to reach free delivery|Aksesori kecil untuk penghantaran percuma"] },
  { test: /护肤|化妆|美妆|口红|唇|香水|精油|肥皂|skin ?care|make-?up|lipstick|perfume|soap|cosmetic|kosmetik|sabun|minyak wangi/i, skin: true,
    items: ["旅行小样组合|A travel sample set|Set sampel perjalanan", "只解决一个问题的配套，例如出油或干燥|A set for one problem, such as oily or dry skin|Set untuk satu masalah, seperti kulit berminyak", "新手三件套|A three-piece starter set|Set permulaan tiga barang", "送礼盒|A gift box|Kotak hadiah", "男生也能用的|One that men can use too|Yang lelaki juga boleh guna", "补充装，省钱又少垃圾|Refills that save money and waste|Isi semula, jimat dan kurang sisa"] },
  { test: /手工|手作|蜡烛|花束|卖花|贺卡|礼盒|礼篮|handmade|crafts?|candles?|flowers?|bouquet|hampers?|gifts?|kraf|bunga|hadiah/i,
    items: ["可以刻名字或写日期的|With a name or a date on it|Dengan nama atau tarikh", "按节日换主题|A new theme for each festival|Tema baharu setiap perayaan", "材料包，让客人自己做|A kit to make at home|Kit untuk dibuat sendiri", "一起做的小班|A small class to make it together|Kelas kecil membuat bersama", "公司小礼物，一次几十份|Company gifts by the dozen|Hadiah syarikat secara pukal", "小尺寸入门款|A small first-buy size|Saiz kecil untuk pembeli pertama"] },
  { test: /二手|旧货|旧书|used|second.?hand|pre-?loved|terpakai/i,
    items: ["照片清楚、写明瑕疵的单品|Single items with clear photos and honest flaws|Barang tunggal dengan gambar jelas", "同类打包，一次清完|Bundles of the same kind|Pakej barang sejenis", "清洗、修好后再卖|Cleaned and repaired first|Dibersihkan dan dibaiki dahulu", "学生要的：课本、桌子、电器|For students: books, desks, appliances|Untuk pelajar: buku, meja, alat elektrik", "帮别人卖，抽一部分|Sell for others and keep a share|Jual untuk orang lain dan ambil sebahagian", "以旧换旧|Swap one for another|Tukar barang"] },
  { test: /电子书|模板|课程|网课|软件|设计图|e-?books?|templates?|courses?|software|app\b|digital|kursus|templat/i, digital: true,
    items: ["免费小样，让人先试|A free sample to try first|Sampel percuma", "一份能马上用的成品|One finished piece that works at once|Satu hasil siap guna", "配上教学视频的版本|A version with a how-to video|Versi dengan video panduan", "帮客人改成适合他的|Adapted for the customer|Disesuaikan untuk pelanggan", "一整套，比单买便宜|A full set, cheaper than one by one|Set penuh, lebih murah", "每月更新的会员|A membership with monthly updates|Keahlian dengan kemas kini bulanan"] },
  { test: /服务|补习|清洁|搬家|摄影|维修|剪发|美甲|按摩|设计|翻译|services?|tuition|tutor|cleaning|photograph|repairs?|haircut|nails?|massage|translation|servis|perkhidmatan|tuisyen/i, service: true,
    items: ["第一次体验价，时间短、只做一样|A short first visit at a trial price|Lawatan pertama harga percubaan", "一次做完的标准配套，价钱写清楚|A standard package with a clear price|Pakej standard dengan harga jelas", "每月固定来，价钱好一点|A monthly plan at a better price|Pelan bulanan harga lebih baik", "急件或周末，加价|Urgent or weekend work, at a higher price|Kerja segera atau hujung minggu, harga lebih", "上门，客人不用出门|You go to the customer|Anda datang ke rumah pelanggan", "两个人一起，第二位便宜|Bring a friend, the second pays less|Bawa kawan, orang kedua lebih murah"] },
];
const ideaAnyGoods = {
  who: ["自己要用的人|People who use it themselves|Orang yang guna sendiri;方便、可靠、价钱清楚|Easy, reliable, clear price|Mudah, boleh dipercayai, harga jelas;朋友介绍、短视频、搜索|Friends, short videos, search|Kawan, video pendek, carian",
    "买来送人的人|People who buy it as a gift|Orang yang beli sebagai hadiah;好看、准时、可以写名字|Looks good, on time, can carry a name|Cantik, tepat masa, boleh letak nama;节日前两个月开始宣传|Start two months before a festival|Mula dua bulan sebelum perayaan",
    "公司或团体|Companies and groups|Syarikat dan kumpulan;能开单、一次买很多|Invoice, many at once|Invois, banyak sekali gus;直接发报价给认识的人|Send a quote to people you know|Hantar sebut harga kepada kenalan"],
  items: ["最简单、最便宜的入门款|The simplest and cheapest one|Yang paling ringkas dan murah", "卖得最好的主打款|The main one you want to be known for|Yang utama", "配套：两三样一起买|A set of two or three together|Set dua atau tiga barang", "高级版：更好的材料或包装|A better version: material or packaging|Versi lebih baik: bahan atau bungkusan", "可以写名字或选颜色的|With a name or a choice of colour|Dengan nama atau pilihan warna", "限量或节日款|A limited or festival version|Edisi terhad atau perayaan"],
  twists: ["比别人快：今天买，明天到|Faster: buy today, get it tomorrow|Lebih cepat: beli hari ini, sampai esok", "比别人安心：不满意可以换|Safer: they can exchange it|Lebih yakin: boleh ditukar", "比别人专一：只做一种人的|Narrower: for one kind of person only|Lebih khusus: untuk satu jenis orang", "说出你的故事：为什么是你来做|Tell your story: why you are the one to do it|Ceritakan kisah anda", "买的人可以介绍朋友，两边都有好处|A buyer brings a friend and both gain|Pembeli bawa kawan, kedua-duanya untung"],
};

// The next day it must be ready for, when the words name a festival with a known date.
function ideaSeason(text, today = iso(new Date())) {
  const lunar = (month, day) => year => lunarToKey(year, month, day), sun = tail => year => `${year}-${tail}`;
  const found = [[/年饼|年餅|新年|农历年|春节|\bcny\b|chinese new year|lunar new year|tahun baru cina/i, "农历新年|Chinese New Year|Tahun Baharu Cina", lunar(1, 1)],
    [/粽|端午|dragon boat|dumpling festival/i, "端午节|Dragon Boat Festival|Pesta Perahu Naga", lunar(5, 5)],
    [/月饼|中秋|mooncake|mid-?autumn/i, "中秋节|Mid-Autumn Festival|Pesta Kuih Bulan", lunar(8, 15)],
    [/圣诞|christmas|\bxmas\b|krismas/i, "圣诞节|Christmas|Krismas", sun("12-25")],
    [/情人节|valentine/i, "情人节|Valentine's Day|Hari Kekasih", sun("02-14")]].find(([words]) => words.test(text));
  if (!found) return null;
  const year = Number(today.slice(0, 4));
  // With less than a week left, the next one is the one to plan for.
  const date = [year - 1, year, year + 1, year + 2].map(found[2]).find(key => ideaDays(today, key) >= 7);
  return { name: found[1], date, days: ideaDays(today, date) };
}
const ideaDays = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
const ideaDate = (from, days) => new Date(Date.parse(from) + days * 86400000).toISOString().slice(0, 10);

const IDEA_SELL = /卖|售|开.{0,6}(?:店|档)|摆摊|做.{0,8}(?:生意|代购)|创业|\b(?:sell(?:ing)?|business|shop|stall|jual|menjual|niaga|berniaga|kedai)\b/i;
const ideaKinds = [
  ["sell", IDEA_SELL],
  ["event", /派对|生日|婚礼|聚会|聚餐|活动|满月|年会|团建|\b(?:party|birthday|wedding|event|gathering|dinner|majlis|parti|kenduri)\b/i],
  ["trip", /旅行|旅游|自由行|去.{1,8}玩|露营|\b(?:trip|travel|holiday|vacation|camping|melancong|bercuti)\b/i],
  ["content", /视频|短片|频道|内容|直播|tiktok|小红书|youtube|\b(?:videos?|channel|podcast|content|blog|kandungan)\b/i],
  ["learn", /学(?!校)|考试|考取|练习|\b(?:learn|study|exam|practi[cs]e|belajar|peperiksaan)\b/i],
];
function readIdea(text) {
  const words = text.replace(/[|;\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  const language = /\p{Script=Han}/u.test(words) ? 0 : /\b(?:saya|nak|mahu|ingin|jual|untuk|belajar|bercuti|majlis)\b/i.test(words) ? 2 : appLanguage === "ms" ? 2 : 1;
  const kind = ideaKinds.find(([, test]) => test.test(words))?.[0] || "other";
  let topic = words.replace(/[。.!！?？]+$/, "")
    .replace(/^(?:(?:请|帮我|帮忙)?(?:用)?(?:脑力激荡|头脑风暴|想(?:一?些)?点子|brainstorm(?: ideas)?(?: for| about| on)?)(?:一下)?[\s:：,，]*)/i, "")
    .replace(/^(?:我们?|咱们)?(?:正在|现在)?(?:要|想要|想|打算|准备|计划)*(?=.)/, "")
    .replace(/^(?:i(?:'m| am| would|'d)?|we|saya)\s+(?:(?:want|plan|like|going|need|hope|planning|nak|mahu|ingin)\s*(?:to\s+)?)+/i, "").trim();
  if (kind === "sell") topic = topic.replace(/^(?:在.{1,10}?)?(?:卖|售卖|出售)(?=.)/, "").replace(/^(?:sell(?:ing)?|jual|menjual)\s+(?:some\s+|my\s+)?/i, "").trim();
  return { words, topic: (topic || words).slice(0, 60), kind, language };
}

function ideaLayout(idea, more = [], today = iso(new Date())) {
  const { words, topic, kind } = idea, goods = ideaGoods.find(entry => entry.test.test(topic)) || ideaGoods.find(entry => entry.test.test(words)) || {};
  const season = ideaSeason(words, today), pick = name => goods[name] || ideaAnyGoods[name];
  // Steps are spread over the time that is left, at most eight weeks.
  const span = Math.min(season?.days ?? 28, 56), start = season ? Math.max(0, season.days - 56) : 0;
  const steps = list => ["check", ...list.map(([part, text]) => {
    const day = ideaDate(today, start + Math.max(1, Math.round(span * part)));
    return text.split("|").map(entry => `${day} · ${entry}`).join("|");
  })];
  const extra = more.length ? [["h", "AI 多想的点子|More ideas from the AI|Idea tambahan AI"], ["check", ...more.map(line => line.replace(/[|;]/g, " "))]] : [];
  const seasonLine = season ? [["say", "yellow", season.name.split("|").map((name, index) => [
    `${name}是 ${season.date}，还有 ${season.days} 天。日期已经从那天倒着排好。`, `${name} is on ${season.date}, ${season.days} days away. The steps below count back from that day.`,
    `${name} jatuh pada ${season.date}, ${season.days} hari lagi. Langkah di bawah dikira ke belakang dari hari itu.`][index]).join("|")]] : [];
  const guide = howToFor(idea);
  if (guide) return [...seasonLine, ...howToLayout(guide, idea, season, today), ...extra];
  const wild = ["h", "大胆一点想|Think bolder|Fikir lebih berani"];
  if (kind === "sell") return [
    ["say", "blue", "一句话说清楚：我卖{x}，给        ，因为        。|In one sentence: I sell {x} to        , because        .|Dalam satu ayat: Saya jual {x} kepada        , kerana        ."],
    ...seasonLine,
    ["h", "卖给谁|Who will buy|Siapa pembeli"], ["table", "对象|Buyer|Pembeli;他们在意什么|What matters to them|Apa yang penting;怎么找到他们|Where to find them|Di mana mencari", ...pick("who")],
    ["h", "可以卖什么（喜欢的打勾）|What to sell (tick what you like)|Apa untuk dijual (tandakan pilihan)"], ["check", ...pick("items")],
    ["h", "跟别人不一样的地方|What makes yours different|Apa yang membezakan"], ["check", ...pick("twists")], ...extra,
    ["h", "价钱|Price|Harga"],
    ["table", "品项|Item|Barang;成本|Cost|Kos;包装和运费|Packing, delivery|Bungkusan, hantar;售价|Price|Harga;每份赚|Profit each|Untung seunit", "", "", ""],
    ["say", "gray", "算法：全部成本 ÷（1 − 想赚的比例）。例如成本 12，想赚 40%，就是 12 ÷ 0.6 = 20。记得把自己的时间也算进去。|How: total cost ÷ (1 − the share you want to keep). A cost of 12 and a 40% share is 12 ÷ 0.6 = 20. Count your own time too.|Cara: jumlah kos ÷ (1 − bahagian untung). Kos 12 dan untung 40% ialah 12 ÷ 0.6 = 20. Kira masa anda juga."],
    ["h", "在哪里卖|Where to sell|Di mana menjual"], ["check", "WhatsApp 状态和群组，先从认识的人开始|WhatsApp status and groups, people you know first|Status dan kumpulan WhatsApp, kenalan dahulu", "TikTok Shop 或 Shopee|TikTok Shop or Shopee|TikTok Shop atau Shopee", "Instagram、Facebook 或小红书|Instagram, Facebook or Xiaohongshu|Instagram, Facebook atau Xiaohongshu",
      goods.service || goods.digital ? "跟相关的店合作，互相介绍客人|Work with a related shop and send each other customers|Bekerjasama dengan kedai berkaitan" : "周末市集或办公室摆一天|A weekend bazaar or a day at an office|Bazar hujung minggu atau sehari di pejabat", "请老客人帮你介绍|Ask buyers to pass it on|Minta pembeli sebarkan"],
    ["h", "宣传的内容|What to post|Apa untuk dikongsi"], ["check", "从头到尾做一次{x}，拍 20 秒|Making {x} from start to finish, in 20 seconds|Membuat {x} dari mula hingga siap, 20 saat", "第一个客人的真实反应|The honest reaction of a first customer|Reaksi jujur pelanggan pertama", "为什么我要做这个|Why I do this|Mengapa saya buat ini", "三个选择，让大家投票|Three choices and a vote|Tiga pilihan dan undian", "还剩多少、什么时候截单|How many are left and when orders close|Berapa lagi dan bila pesanan ditutup"],
    ["h", "先查清楚|Check first|Semak dahulu"], ["check",
      ...(goods.food ? ["在家做食物来卖，当地要什么准证或课程|The permits or courses your area asks for when selling home-made food|Permit atau kursus untuk menjual makanan buatan rumah", "写上材料、过敏原和保存日期|List the ingredients, allergens and best-before date|Senaraikan bahan, alergen dan tarikh luput", "试放几天，看会不会变味、寄了会不会碎|Keep it for some days and post one to yourself: does it stay fresh and whole?|Simpan beberapa hari dan hantar satu kepada diri: kekal segar dan elok?"] : []),
      ...(goods.skin ? ["产品有没有登记，批号和日期清不清楚|Is the product registered, with a clear batch and date?|Adakah produk berdaftar, dengan kumpulan dan tarikh jelas?", "不说能治病，也不保证效果|Do not claim a cure or promise results|Jangan dakwa boleh merawat atau menjamin hasil"] : []),
      "要不要登记生意和报税|Whether to register the business and report tax|Perlu daftar perniagaan dan lapor cukai?", "先收订金还是全款，取消怎么办|Deposit or full payment, and what happens on a cancellation|Deposit atau bayaran penuh, dan jika batal", "看三个同行：卖多少钱、客人抱怨什么|Look at three others: their price, and what buyers complain about|Lihat tiga pesaing: harga dan rungutan pembeli"],
    ["h", "时间表|Schedule|Jadual"], steps(goods.service || goods.digital ? [
      [0.05, "选一样先做，写下内容和价钱|Choose one offer and write down what it includes and costs|Pilih satu tawaran, tulis isi dan harga"], [0.15, "找三个人试，听真话|Let three people try it and listen|Minta tiga orang cuba dan dengar"], [0.3, "拍照片，写介绍|Take pictures and write the description|Ambil gambar dan tulis penerangan"], [0.4, "开始接第一批|Take the first orders|Terima pesanan pertama"], [0.7, "问客人哪里可以更好|Ask customers what could be better|Tanya apa yang boleh diperbaiki"], [1, "算赚了多少，决定要不要继续|Count the profit and decide what is next|Kira untung dan tentukan langkah seterusnya"],
    ] : [
      [0.05, "选两三样先做|Choose two or three to start with|Pilih dua atau tiga dahulu"], [0.15, "做样品，找五个人试，听真话|Make samples, let five people try them and listen|Buat sampel, minta lima orang cuba"], [0.25, "算好成本，定价钱，买包装|Work out the cost, set prices, buy packaging|Kira kos, tetapkan harga, beli bungkusan"], [0.35, "拍照片，开始接预订|Take pictures and open pre-orders|Ambil gambar dan buka prapesanan"], [0.7, "截单，买齐材料|Close orders and buy everything needed|Tutup pesanan dan beli bahan"], [0.8, "开始做和包装|Make and pack|Buat dan bungkus"], [0.92, "送完全部订单|Deliver every order|Hantar semua pesanan"], [1, "算赚了多少，记下明年要改的|Count the profit and note what to change next time|Kira untung dan catat apa perlu diubah"]]),
    wild, ["list", "如果只能卖一样，会是哪一样？|If you could sell only one thing, which one?|Jika hanya boleh jual satu, yang mana?", "如果价钱要贵一倍，要加什么才值得？|If it cost twice as much, what would make it worth it?|Jika harga dua kali ganda, apa yang menjadikannya berbaloi?", "可以跟谁的东西放在一起卖？|Whose product would go well with it?|Produk siapa yang sesuai digandingkan?", "最麻烦的一步可以省掉吗？|Can the most tiresome step be dropped?|Bolehkah langkah paling leceh dibuang?"],
    ["say", "green", "今天只做一件事：把{x}告诉三个人，问他们愿意付多少钱。|One thing today: tell three people about {x} and ask what they would pay.|Satu perkara hari ini: beritahu tiga orang tentang {x} dan tanya berapa mereka sanggup bayar."],
  ];
  const [purpose, sections] = {
    event: ["大家离开时，会记得        。|When people leave, they will remember        .|Apabila tetamu pulang, mereka akan ingat        .", [
      ["h", "点子（喜欢的打勾）|Ideas (tick what you like)|Idea (tandakan pilihan)"], ["check", "一个主题颜色，衣服和布置都跟着它|One colour for clothes and decorations|Satu warna tema untuk pakaian dan hiasan", "每个人带一道菜或一首歌|Everyone brings a dish or a song|Setiap orang bawa satu hidangan atau lagu", "照片墙：每人带一张旧照片|A photo wall: everyone brings an old picture|Dinding gambar: setiap orang bawa gambar lama", "十分钟的小游戏，老人小孩都能玩|A ten-minute game for all ages|Permainan sepuluh minit untuk semua umur", "写一张卡，一年后再寄回|Write a card that is sent back in a year|Tulis kad yang dihantar semula setahun kemudian", "室外早餐，代替晚餐|Breakfast outdoors instead of dinner|Sarapan di luar dan bukan makan malam"],
      ["h", "先决定|Decide first|Tentukan dahulu"], ["table", "项目|Item|Perkara;选择一|Option 1|Pilihan 1;选择二|Option 2|Pilihan 2;预算|Budget|Bajet", "日期和时间|Date and time|Tarikh dan masa", "地点|Place|Tempat", "人数|Guests|Tetamu", "食物|Food|Makanan"],
      ["h", "时间表|Schedule|Jadual"], steps([[0.05, "定日期、人数和预算|Set the date, guests and budget|Tetapkan tarikh, tetamu dan bajet"], [0.15, "订地点，发邀请|Book the place and invite people|Tempah tempat dan jemput"], [0.5, "订食物，问有没有不能吃的|Order food and ask about allergies|Tempah makanan dan tanya alahan"], [0.8, "确认人数，分配谁做什么|Confirm numbers and share the work|Sahkan bilangan dan bahagikan tugas"], [1, "当天提早两小时到|Arrive two hours early on the day|Tiba dua jam awal"]]),
      wild, ["list", "如果预算减半，留下什么？|With half the budget, what stays?|Dengan separuh bajet, apa yang kekal?", "下雨或有人迟到，怎么办？|What if it rains or people are late?|Bagaimana jika hujan atau lewat?"]]],
    trip: ["这次最想要的是        （休息、吃、看风景、陪家人）。|What we want most is        (rest, food, views, family time).|Yang paling dimahukan ialah        (rehat, makan, pemandangan, keluarga).", [
      ["h", "点子（喜欢的打勾）|Ideas (tick what you like)|Idea (tandakan pilihan)"], ["check", "早上逛菜市场，吃当地人的早餐|A morning market and a local breakfast|Pasar pagi dan sarapan tempatan", "一天不排行程，走到哪里算哪里|One day with no plan|Satu hari tanpa rancangan", "找一个看日落的地方|A place to watch the sunset|Tempat melihat matahari terbenam", "上一堂当地的课：煮菜、手工|A local class: cooking or craft|Kelas tempatan: memasak atau kraf", "坐一段火车或船|A train or boat ride|Naik kereta api atau bot", "每人选一个地方，其他人不能反对|Everyone picks one place and nobody may object|Setiap orang pilih satu tempat"],
      ["h", "每天的安排|Day by day|Hari demi hari"], ["table", "天|Day|Hari;早上|Morning|Pagi;下午|Afternoon|Petang;晚上|Evening|Malam", "1", "2", "3"],
      ["h", "时间表|Schedule|Jadual"], steps([[0.05, "定日期、人数和预算|Set dates, people and budget|Tetapkan tarikh, orang dan bajet"], [0.1, "查护照期限和签证|Check passports and visas|Semak pasport dan visa"], [0.2, "订交通和住宿|Book transport and a place to stay|Tempah pengangkutan dan penginapan"], [0.7, "买保险，换钱|Get insurance and change money|Beli insurans dan tukar wang"], [0.95, "收行李，把文件存到手机|Pack and save the documents on the phone|Kemas dan simpan dokumen di telefon"]]),
      wild, ["list", "如果只带一个背包去？|What if you took only one backpack?|Bagaimana jika bawa satu beg sahaja?", "如果只能去三个地方，是哪三个？|If you could see only three places, which?|Jika hanya tiga tempat, yang mana?"]]],
    content: ["我做给        看，他们看完会        。|I make this for        , and afterwards they will        .|Saya buat untuk        , dan selepas itu mereka akan        .", [
      ["h", "题目点子（喜欢的打勾）|Topics (tick what you like)|Topik (tandakan pilihan)"], ["check", "新手最常犯的三个错|Three mistakes beginners make|Tiga kesilapan pemula", "我花了多少钱，值不值得|What I spent and whether it was worth it|Berapa saya belanja dan berbaloi atau tidak", "以前和现在的对比|Before and after|Sebelum dan selepas", "一天的真实过程，不剪掉失败|A real day, with the failures left in|Sehari sebenar, termasuk kegagalan", "回答一条观众的留言|Answer one comment|Jawab satu komen", "便宜和贵的，放在一起试|Cheap against expensive|Murah lawan mahal", "很多人相信、其实不对的事|Something many believe that is wrong|Perkara salah yang ramai percaya"],
      ["h", "第一句话|The first line|Ayat pertama"], ["list", "「你是不是也……」|\"Do you also …\"|\"Adakah anda juga …\"", "「先别买，看完再说」|\"Do not buy it before you watch this\"|\"Jangan beli sebelum tonton ini\"", ""],
      ["h", "先拍这几条|Film these first|Rakam ini dahulu"], ["table", "题目|Topic|Topik;第一句|First line|Ayat pertama;画面|Pictures|Gambar;什么时候发|Post on|Siar pada", "", "", "", ""],
      ["h", "时间表|Schedule|Jadual"], steps([[0.05, "选三个题目|Choose three topics|Pilih tiga topik"], [0.15, "一次拍完三条|Film all three at once|Rakam ketiga-tiga sekali gus"], [0.3, "发第一条|Post the first|Siarkan yang pertama"], [0.6, "看哪条留下最多人，再做类似的|See which kept people watching and make more like it|Lihat yang paling ditonton dan buat lagi"], [1, "检查：哪一种不要再做|Review: what to stop making|Semak: apa yang perlu dihentikan"]]),
      wild, ["list", "如果不能露脸，怎么拍？|How would you film it without showing a face?|Bagaimana jika tanpa muka?", "如果只有十五秒，留哪一段？|If you had fifteen seconds, which part stays?|Jika hanya lima belas saat, bahagian mana kekal?"]]],
    learn: ["学会以后，我可以        。|When I can do this, I will        .|Apabila saya boleh, saya akan        .", [
      ["h", "点子（喜欢的打勾）|Ideas (tick what you like)|Idea (tandakan pilihan)"], ["check", "每天固定十五分钟，跟着一个旧习惯|Fifteen minutes a day, right after an old habit|Lima belas minit sehari, selepas tabiat lama", "教给别人听，讲不出来就是还没懂|Teach it to somebody: what you cannot say you do not know yet|Ajar orang lain", "先做一个小作品，再补理论|Make something small first, theory later|Buat sesuatu kecil dahulu", "找一个一起学的人|Find somebody to learn with|Cari rakan belajar", "把错的写成复习卡|Turn mistakes into review cards|Jadikan kesilapan kad ulang kaji", "每周录一次，听自己的进步|Record yourself each week|Rakam diri setiap minggu"],
      ["h", "分成小块|Break it down|Pecahkan"], ["table", "要学什么|Topic|Topik;现在会多少|Now|Sekarang;怎么练|How to practise|Cara berlatih;怎么算学会|Done when|Siap apabila", "", "", ""],
      ["h", "时间表|Schedule|Jadual"], steps([[0.05, "选一本书或一个课程，不要多|Choose one book or course, not more|Pilih satu buku atau kursus"], [0.25, "做完第一个小作品|Finish the first small piece|Siapkan hasil kecil pertama"], [0.5, "测验自己，补弱的|Test yourself and work on the weak parts|Uji diri dan baiki kelemahan"], [1, "给别人看，决定下一步|Show somebody and decide what is next|Tunjuk kepada orang lain"]]),
      wild, ["list", "如果只有一个星期，先学什么？|With one week only, what comes first?|Jika hanya seminggu, apa dahulu?", "哪一部分其实可以不学？|Which part could you skip?|Bahagian mana boleh dilangkau?"]]],
    other: ["我真正想要的结果是        。|What I really want is        .|Apa yang saya benar-benar mahu ialah        .", [
      ["h", howToWords.steps], ["check", "1. 写下做完的样子：用一句话写，别人看了也知道算不算完成|1. Describe the end: one line that lets anybody see whether it is done|1. Tulis hasil akhir: satu ayat yang jelas", "2. 看两个做过的人：各记下一个好方法和一个错误|2. Look at two people who have done it: note one good way and one mistake of each|2. Lihat dua orang yang pernah buat: catat satu cara baik dan satu kesilapan",
        "3. 列出要用的东西：先用手上有的，缺的先借，最后才买|3. List what you need: use what is there, borrow next, buy last|3. Senaraikan keperluan: guna yang ada, pinjam, akhir sekali beli", "4. 分成小步：每一步 25 分钟内做得完，按番茄钟开始|4. Split it: every step fits into 25 minutes, so start the tomato timer|4. Pecahkan: setiap langkah dalam 25 minit", "5. 先做最小的一份：只做十分之一，看行不行|5. Make the smallest version: a tenth of it, to see if it works|5. Buat versi paling kecil: sepersepuluh dahulu", "6. 只改一样，再做一次：这样才知道是什么有用|6. Change one thing and repeat: only then do you know what helped|6. Ubah satu perkara dan ulang", "7. 做完整份：拍照，记下用了多久、花了多少|7. Do all of it: take a picture and note the time and the cost|7. Siapkan semua: ambil gambar, catat masa dan kos"],
      ["h", howToWords.fixes], ["table", "问题|Problem|Masalah;原因|Why|Sebab;怎么救|What to do|Penyelesaian", "一直没有开始|It never starts|Tidak bermula;第一步太大|First step too big|Langkah terlalu besar;只做 5 分钟，做完可以停|Do 5 minutes, then you may stop|Buat 5 minit sahaja", "做到一半卡住|Stuck half way|Tersekat;不知道下一步|Next step unclear|Langkah tidak jelas;把卡住的地方写成一句话，去问做过的人|Write the problem in one line and ask somebody who has done it|Tulis masalah dan tanya orang", "做得不满意|Not good enough|Tidak memuaskan;一次改太多|Too many changes|Terlalu banyak perubahan;回到上一次能用的，只改一样|Go back to what worked and change one thing|Kembali dan ubah satu perkara"],
      ["h", howToWords.tips], ["list", "定一个日期，告诉一个会问你进度的人|Set a date and tell somebody who will ask about it|Tetapkan tarikh dan beritahu seseorang", "先求做完，再求做好|Finish first, improve later|Siapkan dahulu, baiki kemudian", "先定最多花多少钱和时间，超过就停下来想|Set a limit for money and time, and stop to think when you reach it|Tetapkan had wang dan masa", "想要更详细的，按上面的「教我做」|For more detail, press \"Teach me\" above|Untuk butiran lanjut, tekan \"Ajar saya\""],
      ["h", "时间表|Schedule|Jadual"], steps([[0.05, "做第 1 到 3 步|Do steps 1 to 3|Buat langkah 1 hingga 3"], [0.1, "先做最小的一份|Make the smallest version|Buat versi paling kecil"], [0.3, "改一样，再做一次|Change one thing and repeat|Ubah satu perkara dan ulang"], [0.5, "做完整份|Do all of it|Siapkan semua"]])]],
  }[kind];
  return [["say", "blue", purpose], ...seasonLine, ...sections, ...extra, ["say", "green", "今天只做一件事：        |One thing today:        |Satu perkara hari ini:        "]];
}
// The page is written in the language of the sentence, whatever language the buttons have.
function ideaNote(text, more = [], today) {
  const idea = readIdea(text), topic = idea.topic.replace(/\$/g, "$$$$");
  const say = value => { const parts = String(value).split("|"); return (parts[parts.length === 3 ? idea.language : 0]).replaceAll("{x}", topic); };
  const layout = ideaLayout(idea, more, today).map(([kind, ...rest]) => [kind, ...rest.map(value => value.split(";").map(say).join(";"))]);
  const title = `${idea.topic} · ${say(howToFor(idea) ? howToWords.steps : "脑力激荡|Brainstorm|Sumbang saran")}`;
  const blocks = [{ type: "heading", props: { level: 1 }, content: title }, ...layoutBlocks(layout)];
  return { title, blocks, kind: idea.kind };
}

// The same page as one picture: the parts follow each other like a flow chart, and the ideas branch off to the right.
// Once something in a list is ticked, only the ticked ideas of that list are drawn.
const ideaMapName = "OwnNoted idea map";
function ideaBranches(blocks) {
  const words = content => blockText([{ type: "paragraph", content }]).join(" ").trim(), branches = [];
  for (const block of blocks) {
    if (block.type === "heading" && block.props?.level !== 1) { branches.push({ name: words(block.content), leaves: [] }); continue; }
    const branch = branches.at(-1);
    if (!branch) continue;
    if (/ListItem$/.test(block.type)) branch.leaves.push({ text: words(block.content), done: block.props?.checked });
    else if (block.type === "table") branch.leaves.push(...(block.content?.rows || []).slice(1).map(row => ({ text: words(row.cells[0]?.content ?? row.cells[0] ?? "") })));
  }
  return branches.map(({ name, leaves }) => {
    const all = leaves.filter(leaf => leaf.text), picked = all.filter(leaf => leaf.done), dated = all.length && all.every(leaf => /^(?:\d{4}-\d\d-\d\d · |\d+\. )/.test(leaf.text));
    const chosen = picked.length && !dated ? picked : all;
    return { name, leaves: chosen.map(leaf => leaf.text.replace(/^\d{4}-(\d\d-\d\d · )/, "$1").replace(/^(\d+\. [^：:]{1,30})[：:]\s?.+$/, "$1")) };
  }).filter(branch => branch.name && branch.leaves.length).slice(0, 8);
}
// White words are readable on all of these.
const ideaMapColors = ["#2f4a73", "#7d6230", "#3a6672", "#5b6579", "#6a5470", "#7a4d42", "#46654f", "#3b4354"], ideaNavy = "#1b2740", ideaGold = "#b8924a";
// Puts the pictures under the title, in place of older ones.
function withIdeaMaps(pictures, blocks) {
  if (!pictures.length) return null;
  const rest = blocks.filter(block => block.type !== "image" || block.props?.name !== ideaMapName);
  return [rest[0], ...pictures.map(url => ({ type: "image", props: { url, name: ideaMapName } })), ...rest.slice(1)];
}

// Every idea can grow a chart of its own, and so can the ideas in that chart, without an end. Three sets of questions take turns,
// so that the next chart asks something else.
const ideaGoodsLens = [
  ["换个样子|Another version|Versi lain", "小一号，一口一个|Smaller, one bite each|Lebih kecil, sekali suap", "换一种口味或颜色|Another taste or colour|Rasa atau warna lain", "少糖、少油或给小孩的版本|Lighter, or for children|Lebih ringan, atau untuk kanak-kanak", "节日限定|For the festival only|Edisi perayaan"],
  ["要准备什么|What it needs|Keperluan", "材料清单和哪里买最便宜|The materials and where they cost least|Bahan dan tempat paling murah", "工具：先借，不要先买|Tools: borrow before buying|Alat: pinjam dahulu", "做一份要多久，一天能做几份|Time for one, and how many in a day|Masa untuk satu, dan berapa sehari"],
  ["怎么包装|Packaging|Bungkusan", "看得见里面的盒子|A box that shows what is inside|Kotak yang nampak isinya", "寄出去不会坏的内层|An inner layer that survives the post|Lapisan dalam yang tahan hantar", "贴名字和日期|A label with name and date|Label nama dan tarikh"],
  ["怎么定价|Pricing|Harga", "单买、三份、送礼装三种价钱|Three prices: one, three, gift set|Tiga harga: satu, tiga, set hadiah", "跟两家同行比一比|Compare with two others|Bandingkan dengan dua pesaing", "早订有什么好处|What early orders get|Kelebihan tempahan awal"],
  ["怎么让人想买|Why buy it|Mengapa beli", "拍切开或打开的那一刻|Film the moment it is cut or opened|Rakam saat ia dibuka", "说一个跟它有关的家里故事|Tell a family story about it|Ceritakan kisah keluarga tentangnya", "让第一个客人写一句话|Ask the first buyer for one line|Minta satu ayat daripada pembeli pertama"],
];
const ideaLenses = [[
  ["怎么做|How|Bagaimana", "最简单的做法是什么？|What is the simplest way?|Apa cara paling mudah?", "分成三个小步骤|Split it into three small steps|Pecahkan kepada tiga langkah", "看别人怎么做，记下一个好方法|See how others do it and note one good way|Lihat cara orang lain, catat satu"],
  ["要准备什么|What it needs|Keperluan", "手上已经有什么？|What is there already?|Apa yang sudah ada?", "还缺什么，可以借吗？|What is missing, and can it be borrowed?|Apa yang kurang, boleh dipinjam?", "要花多少钱和时间？|How much money and time?|Berapa wang dan masa?"],
  ["谁可以帮忙|Who can help|Siapa boleh bantu", "问一个做过的人|Ask somebody who has done it|Tanya orang yang pernah buat", "找一个人一起做|Find a partner for it|Cari seorang rakan", "哪一部分可以请人做？|Which part could be paid for?|Bahagian mana boleh diupah?"],
  ["第一步|First step|Langkah pertama", "今天十分钟可以做的事|Something for ten minutes today|Sesuatu untuk sepuluh minit hari ini", "定一个日期|Set a date|Tetapkan tarikh", "告诉一个朋友，请对方问你进度|Tell a friend who will ask about it|Beritahu rakan yang akan bertanya"],
], [
  ["换掉|Replace|Ganti", "换一种材料、工具或地方|Another material, tool or place|Bahan, alat atau tempat lain", "换一种人来用|Another kind of user|Pengguna yang lain", "换一个时间做|Another time of day or year|Masa yang lain"],
  ["合起来|Combine|Gabung", "跟另一个点子合成一个|Join it with another idea|Gabung dengan idea lain", "跟别人的东西配成一套|Make a set with somebody else's|Jadikan set dengan produk orang lain", "一次做，用在三个地方|Do it once, use it three times|Buat sekali, guna tiga kali"],
  ["减掉|Take away|Buang", "去掉最麻烦的一步|Drop the most tiresome step|Buang langkah paling leceh", "只留最重要的一样|Keep only the most important part|Simpan yang paling penting sahaja", "少一半的钱怎么做？|How with half the money?|Bagaimana dengan separuh wang?"],
  ["反过来|Turn around|Terbalikkan", "让客人或对方自己来做|Let the other side do it|Biar pihak lain buat", "从最后一步开始想|Start from the last step|Mula dari langkah terakhir", "别人都这样做，我偏不|Everyone does it this way: do not|Semua buat begini: jangan"],
], [
  ["为什么|Why|Mengapa", "真正想解决的是什么？|What is it really meant to solve?|Apa yang sebenarnya mahu diselesaikan?", "不做会怎样？|What happens without it?|Apa jadi jika tidak dibuat?", "谁最在意这件事？|Who cares about it most?|Siapa paling peduli?"],
  ["会遇到什么问题|What could go wrong|Apa boleh jadi salah", "最容易卡住的地方|Where it is likely to get stuck|Tempat mudah tersekat", "出错时的备用做法|A second plan|Rancangan kedua", "可以提早查清楚的事|What can be checked early|Apa boleh disemak awal"],
  ["怎么小小地试|A small test|Ujian kecil", "三天内可以试的版本|A version to try within three days|Versi untuk dicuba dalam tiga hari", "只给五个人试|With five people only|Dengan lima orang sahaja", "看哪个数字才算成功？|Which number means it works?|Nombor mana tanda berjaya?"],
  ["成功以后|Once it works|Selepas berjaya", "怎么做大一倍？|How to double it?|Bagaimana gandakan?", "可以教别人吗？|Can it be taught?|Boleh diajar?", "下一个跟它有关的点子|The next idea that follows from it|Idea seterusnya"],
]];
const ideaTongue = text => readIdea(text || "").language;
function growIdea(path, branch) {
  const language = ideaTongue(path[0]), goods = path.length === 2 && goodsBranch(branch);
  const lens = goods ? ideaGoodsLens : ideaLenses[Math.max(0, path.length - 2) % ideaLenses.length];
  return lens.map(row => { const [name, ...leaves] = row.map(text => text.split("|")[language]); return { name, leaves }; });
}
const ideaKey = path => path.slice(1).join("\n") || "\n";
const plainIdea = text => text.replace(/^\d\d-\d\d · /, "");
// The first chart is read from the note itself, so it always matches it. The later ones are kept in the note as "ideas".
function ideaCharts(item, path) {
  const root = ideaBranches(item.richBlocks || []), grown = item.ideas || {};
  return path.map((title, index) => {
    const key = ideaKey(path.slice(0, index + 1)), own = index > 0 || !root.length;
    return { title: plainIdea(title), key, own, branches: own ? grown[key] || [] : root };
  });
}
const ideaRoot = item => (item.title || tr("无标题")).replace(/ · (?:脑力激荡|Brainstorm|Sumbang saran|一步一步做|Step by step|Langkah demi langkah)$/, "");
async function openIdeaMap() {
  $("notebookActions").open = false;
  if (!(await flushNotebook())) return;
  const id = notebookSelection, find = () => state.items.find(entry => entry.id === id);
  if (!find()) return;
  let path = [ideaRoot(find())], busy = false, view = "tree", editing = "";
  // In the bubbles, which part of each chart is open.
  let mind = null;
  const opened = [], tabs = element("div", "", "money-tabs idea-views");
  const board = element("div", "", "idea-board"), status = element("p", "", "money-hint"), actions = element("div", "", "feature-links");
  status.setAttribute("role", "status");
  const keep = async edit => {
    if (busy) return false;
    busy = true;
    const saved = await change(data => {
      const item = data.items.find(entry => entry.id === id);
      if (!item) throw Error(tr("记录已更新，请重新打开"));
      edit(item.ideas ||= {}, item);
    });
    busy = false;
    if (!saved) status.textContent = tr("保存失败，请重试");
    return saved;
  };
  const grow = async (next, branch) => {
    const key = ideaKey(next);
    if (!find().ideas?.[key]?.length && !(await keep(ideas => { ideas[key] = growIdea(next, branch); }))) return;
    path = next;
    opened.length = Math.min(opened.length, path.length - 1);
    follow();
  };
  const follow = () => {
    draw();
    board.lastElementChild.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  // What is on the screen as drawings: bubbles, or flow charts, each leading on to the next.
  const drawings = () => {
    const charts = ideaCharts(find(), path), language = ideaTongue(path[0]);
    if (view === "flow") return charts.map((chart, at) => drawFlow(chart.title, ideaFlowOf(charts, at, path, find().flows), language, {
      pressed: path[at + 1], press: text => grow([...path.slice(0, at + 1), text], ""),
    }));
    // One layer at a time: the parts first, then what belongs to the one that was pressed.
    const show = view === "tree" ? (title, names, more) => drawBranches(title, names.map(name => ({ name, leaves: [] })), more) : drawBubbles;
    return charts.flatMap((chart, at) => {
      const branch = chart.branches[opened[at]], out = [show(chart.title, chart.branches.map(entry => entry.name), { pressed: opened[at] ?? -1,
        press: index => { path = path.slice(0, at + 1); opened.length = at; opened[at] = index; follow(); } })];
      if (branch?.leaves.length) out.push(show(branch.name, branch.leaves, { pressed: branch.leaves.indexOf(path[at + 1]),
        press: index => grow([...path.slice(0, at + 1), branch.leaves[index]], branch.name) }));
      return out;
    });
  };
  const pictures = async charts => {
    if (view === "mind") return Promise.all(drawMindTree(mind ? mind.tree() : mindTree(find(), path[0])).map(drawingPicture));
    if (view === "tree") return Promise.all(charts.map(chart => drawingPicture(drawBranches(chart.title, chart.branches))));
    const out = [];
    for (const drawing of drawings()) out.push(await drawingPicture(drawing));
    return out;
  };
  // A change made just before leaving the mind map is kept too.
  const leaveMind = async () => {
    if (!mind) return;
    const last = mind;
    mind = null;
    await last.now();
    last.close();
  };
  const draw = () => {
    tabs.replaceChildren(...[["tree", "分支图"], ["bubbles", "泡泡图"], ["flow", "流程图"], ["mind", "自己改"]].map(([name, label]) => {
      const tab = button(label, async () => { await leaveMind(); view = name; draw(); });
      tab.setAttribute("aria-pressed", String(view === name));
      return tab;
    }));
    ask.hidden = !phoneAIReady() || view === "mind";
    ask.textContent = tr(view === "flow" ? "请离线 AI 做流程图" : "请离线 AI 多想几个");
    guide.textContent = tr(view === "mind" ? "按一个字选中它，再加、改或删；按住可以拖到别处。" : view === "flow" ? "流程图已经自动做好。按一步就接着长出下一张；要自己加或改，按「改这张图」。" : "按一个点子，下面就接着长出下一张图，可以一直接下去。");
    if (view === "mind") {
      board.replaceChildren(element("p", tr("正在载入…"), "money-hint"));
      openMindMap(board, mindTree(find(), path[0]), tree => keep((_, item) => { item.mindMap = tree; })).then(made => {
        if (view === "mind" && libraryDialog.open && board.isConnected) mind = made; else made.close();
      }).catch(error => { console.error(error); board.replaceChildren(element("p", tr("无法载入这个功能，请重新安装应用。"), "money-hint")); });
      return;
    }
    const charts = ideaCharts(find(), path);
    board.replaceChildren(...drawings().map((drawing, at) => {
      const part = element("section", "", "idea-chart");
      part.append(drawing);
      if (view === "flow") part.append(...flowEditor(charts, at, part));
      return part;
    }));
  };
  // The chart is there at once; this opens its steps below it to change them by hand.
  let queue = Promise.resolve();
  const flowEditor = (charts, at, part) => {
    const { key, title } = charts[at], open = editing === key;
    const keepFlow = (steps, all) => queue = queue.then(async () => {
      if (!steps?.length && !all) return;
      await keep((_, item) => { item.flows ||= {}; if (all) delete item.flows[key]; else item.flows[key] = steps; });
      if (!part.isConnected || view !== "flow") return;
      if (all) return draw();
      // The charts after this one stay only while the step that they grew from is there.
      const next = path[at + 1];
      if (next && !steps.some(step => step.t === next || step.fix === next)) { path = path.slice(0, at + 1); while (part.nextSibling) part.nextSibling.remove(); }
      part.querySelector(".idea-drawing").replaceWith(drawings()[at]);
    });
    const turn = button(open ? "改好了" : "改这张图", () => { queue = queue.then(() => { editing = open ? "" : key; draw(); board.children[at]?.scrollIntoView({ block: open ? "start" : "center" }); }); }, "idea-edit");
    turn.setAttribute("aria-expanded", String(open));
    return open ? [flowForm(ideaFlowOf(charts, at, path, find().flows), keepFlow, () => keepFlow(null, true)), turn] : [turn];
  };
  const guide = element("p"), ask = button("请离线 AI 多想几个", async () => {
      ask.disabled = true;
      const next = [...path], chart = ideaCharts(find(), next).at(-1);
      status.textContent = tr("正在想，可能要半分钟…");
      if (view === "flow") {
        const steps = await flowSteps(next.map(plainIdea).join(" → "));
        ask.disabled = false;
        status.textContent = steps.length ? "" : tr("这次没有想出来，请再试一次。");
        if (steps.length && await keep((_, item) => { (item.flows ||= {})[chart.key] = steps; })) follow();
        return;
      }
      const lines = await moreIdeas(next.map(plainIdea).join(" → "));
      ask.disabled = false;
      status.textContent = lines.length ? "" : tr("这次没有想出来，请再试一次。");
      if (!lines.length) return;
      // The first chart belongs to the note, so the AI's ideas start a chart of their own there.
      const key = chart.own ? chart.key : "AI", name = "AI";
      if (!(await keep(ideas => {
        const list = ideas[key] ||= [], old = list.find(branch => branch.name === name);
        if (old) old.leaves = [...new Set([...old.leaves, ...lines])]; else list.push({ name, leaves: lines });
      }))) return;
      if (!chart.own) path = [next[0], "AI"];
      opened.length = path.length - 1;
      if (chart.own || path.length === 2) opened[path.length - 1] = ideaCharts(find(), path).at(-1).branches.findIndex(branch => branch.name === "AI");
      follow();
    });
  actions.append(ask, ...turnButton());
  actions.prepend(button("导出 PDF", () => {
    const charts = ideaCharts(find(), path).filter(chart => chart.branches.some(branch => branch.leaves.length));
    return exportPdf(path[0], async page => {
      for (const picture of await pictures(charts.map(chart => ({ ...chart, branches: chart.branches.filter(branch => branch.leaves.length) })))) page.append(...await printPicture(picture));
    }, status);
  }));
  actions.prepend(button("把图放进笔记", async () => {
    const item = find(), charts = ideaCharts(item, path).filter(chart => chart.branches.some(branch => branch.leaves.length))
      .map(chart => ({ ...chart, branches: chart.branches.filter(branch => branch.leaves.length).map(branch => ({ ...branch, leaves: branch.leaves.slice(0, 3) })) }));
    // A note stays quick to open, so a very long chain puts its newest charts into it.
    const source = item.richBlocks || [{ type: "heading", props: { level: 1 }, content: item.title || "" }, ...noteParagraphs(item.body || "")];
    const blocks = withIdeaMaps((await pictures(charts)).slice(-6), source);
    if (!blocks || !(await change(data => { Object.assign(data.items.find(entry => entry.id === id), { richBlocks: blocks, body: blockText(blocks).slice(1).join("\n") }); }))) { status.textContent = tr("保存失败，请重试"); return; }
    await leaveMind();
    libraryDialog.close();
    notebookBlockKey = null;
    renderNotes();
    notebookBlocks.scrollIntoView({ block: "start" });
  }, "primary"));
  libraryDialog.addEventListener("close", leaveMind, { once: true });
  dialogContent("点子图", guide, tabs, board, status, actions);
  if (ideaCharts(find(), path)[0].branches.length) draw(); else grow(path, "");
}
$("noteIdeas").onclick = $("noteIdeasOpen").onclick = openIdeaMap;
// Six short ideas from the AI inside the phone, or none.
async function moreIdeas(text) {
  const han = /\p{Script=Han}/u.test(text);
  try {
    const answer = plainAnswer(await phoneAI.ask(han ? "你帮用户想点子。只写六个具体、可以马上做的点子，一行一个，每行不超过二十五个字，不要开场白。不要编造价钱、数据和法规。"
      : "You help with brainstorming. Write only six concrete ideas that can be done soon, one on each line, at most fifteen words each, with no introduction. Do not invent prices, figures or rules.", [], text.slice(0, 600), () => {}));
    return answer.split("\n").map(line => line.replace(/^\s*(?:[•*-]|\d+[.、)）])\s*/, "").trim()).filter(line => line.length > 1 && line.length <= 200).slice(0, 10);
  } catch { return []; }
}
// Steps in order from the AI inside the phone. A line with "=>" is a question and what to do when the answer is no.
async function flowSteps(text) {
  const han = /\p{Script=Han}/u.test(text);
  try {
    const answer = plainAnswer(await phoneAI.ask(han ? "你帮用户做流程图。按先后写六到八行，一行一步，每步不超过十五个字，不要开场白。其中两行写成检查：「问题？ => 如果不行要做什么」。不要编造价钱、数据和法规。"
      : "You help to make a flow chart. Write six to eight lines in order, one step on each line, at most ten words each, with no introduction. Write two of them as checks: \"Question? => what to do if not\". Do not invent prices, figures or rules.", [], text.slice(0, 600), () => {}));
    const steps = answer.split("\n").map(line => line.replace(/^\s*(?:[•*-]|\d+[.、)）])\s*/, "").trim()).filter(line => line.length > 1 && line.length <= 160).slice(0, 12).map(line => {
      const [t, fix] = line.split(/\s*(?:=+>|→|⇒)\s*/).map(part => part.slice(0, 80));
      return fix ? { t, fix } : { t };
    }).filter(step => step.t);
    return steps.length > 2 ? steps : [];
  } catch { return []; }
}
async function saveIdeaNote(text, more = []) {
  const { title, blocks: plain } = ideaNote(text, more), guide = howToFor(readIdea(text)), branches = ideaBranches(plain);
  const name = title.replace(/ · [^·]+$/, ""), charts = [{ title: name, branches }];
  const blocks = branches.length ? withIdeaMaps([await drawingPicture(drawBranches(name, branches.map(branch => ({ ...branch, leaves: branch.leaves.slice(0, guide ? 9 : 3) })))),
    await drawingPicture(drawFlow(name, ideaFlowOf(charts, 0, [name]), readIdea(text).language))], plain) : plain;
  return createTemplateNote(title, blockText(blocks).slice(1).join("\n"), blocks, "", templateCover({ cover: { icon: "light-bulb", tone: "sun" } }));
}

// The way from one thought to many, made in Blender (tools/idea_process.py). It stands still for people who asked for less movement.
function ideaFilm() {
  const film = element("figure", "", "idea-film"), picture = document.createElement("img"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  picture.alt = tr("一个想法长出分支，分支再长出新的点子");
  picture.width = 720;
  picture.height = 412;
  extraBytes(still ? "idea-still.webp" : "idea-process.webp").then(bytes => {
    picture.src = URL.createObjectURL(new Blob([bytes], { type: "image/webp" }));
    picture.onload = () => URL.revokeObjectURL(picture.src);
  }).catch(() => film.remove());
  film.append(picture, element("figcaption", tr("一个想法 → 长出分支 → 再接下去")));
  return film;
}
function openBrainstorm(text = "") {
  const form = element("form", "", "idea-form"), box = document.createElement("textarea"), samples = element("div", "", "idea-samples"), chosen = element("div", "", "idea-more");
  const status = element("p", "", "money-hint");
  status.setAttribute("role", "status");
  box.rows = 2;
  box.maxLength = 120;
  box.value = text;
  box.placeholder = tr("例如：我要卖年饼");
  box.setAttribute("aria-label", tr("你想做什么？"));
  for (const sample of ["做年饼", "我要卖年饼", "办一个生日派对", "拍美食短视频", "去槟城旅行三天"]) samples.append(button(sample, () => { box.value = tr(sample); }));
  const make = button("出模板", () => {}, "primary"), actions = element("div", "", "feature-links");
  make.type = "submit";
  actions.append(make);
  if (phoneAIReady()) {
    const ask = button("请离线 AI 多想几个", async () => {
      if (!box.value.trim()) { box.focus(); return; }
      ask.disabled = true;
      status.textContent = tr("正在想，可能要半分钟…");
      const lines = await moreIdeas(box.value.trim());
      chosen.replaceChildren(...lines.map(line => {
        const row = element("label"), tick = document.createElement("input");
        tick.type = "checkbox";
        tick.checked = true;
        tick.value = line;
        row.append(tick, element("span", line));
        return row;
      }));
      status.textContent = tr(lines.length ? "打勾的会放进模板。" : "这次没有想出来，请再试一次。");
      ask.disabled = false;
    });
    actions.append(ask);
  }
  form.append(element("p", tr("写一句你想做的事，就会出一页准备好的点子、价钱表和时间表。")), box, samples, chosen, actions, status);
  form.onsubmit = async event => {
    event.preventDefault();
    if (!box.value.trim()) { box.focus(); return; }
    make.disabled = true;
    const saved = await saveIdeaNote(box.value.trim(), [...chosen.querySelectorAll("input:checked")].map(tick => tick.value));
    make.disabled = false;
    if (!saved) status.textContent = tr("保存失败，请重试");
  };
  dialogContent("想点子", ideaFilm(), form);
  if (!text) box.focus();
}
