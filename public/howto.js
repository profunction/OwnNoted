// "Make New Year cookies" is answered with how to make them: amounts, steps, how to tell that they are done, what to do when it goes wrong, and advice.
// Amounts and oven times were compared with published recipes (README names them). Texts are Chinese|English|Malay; ";" separates table cells.
// A step is "short name：what to do". flow: a plain step, or [question, what to do when the answer is no].
const howToWords = {
  needs: "材料|Ingredients|Bahan", tools: "工具|Tools|Alat", steps: "一步一步做|Step by step|Langkah demi langkah", done: "怎样知道做对了|How to tell it is right|Tanda ia menjadi",
  fixes: "出问题怎么救|When it goes wrong|Jika tidak menjadi", tips: "我的建议|My advice|Cadangan saya", choose: "想做别的年饼|Other cookies to make|Biskut lain", days: "时间表|Schedule|Jadual",
};
const bakeTools = ["厨房秤，烘焙一定要称，不要用眼睛估|A kitchen scale: weigh, do not guess|Penimbang dapur: timbang, jangan agak", "烤箱、烤盘和烘焙纸|Oven, tray and baking paper|Ketuhar, dulang dan kertas pembakar", "大碗、筛子、小刷子|A big bowl, a sieve and a small brush|Mangkuk besar, penapis dan berus kecil", "可以密封的罐子|Airtight jars|Balang kedap udara"];
const bakeTips = ["先烤 3 个试温度。每个烤箱都不同，看颜色比看时间准|Bake 3 first. Every oven differs, so trust the colour more than the clock|Bakar 3 dahulu. Setiap ketuhar berbeza, lihat warna", "每个一样大，才会一起熟。前几个用秤称，后面就有手感|Make them all the same size so that they are done together. Weigh the first few|Buat sama besar supaya masak serentak. Timbang beberapa yang pertama",
  "完全放凉才装罐。还热就盖，会有水汽，饼就软了|Let them cool fully before closing the jar. Warm cookies make steam and turn soft|Sejukkan sepenuhnya sebelum tutup balang", "罐子写上日期和材料，两个星期内吃完最香|Write the date and ingredients on the jar and eat them within two weeks|Tulis tarikh dan bahan, habiskan dalam dua minggu"];
const nutTip = "送人前先问有没有花生或坚果过敏|Ask about nut allergies before giving them away|Tanya tentang alahan kacang sebelum memberi";
const howTos = [
  { id: "tart", test: /黄梨|凤梨|鳳梨|pineapple|nanas/i, name: "黄梨挞|Pineapple tarts|Tart nanas", level: "较难，约 3 小时|Harder, about 3 hours|Lebih sukar, kira-kira 3 jam", why: "最受欢迎，但要包馅|The favourite, but each one is filled by hand|Paling digemari, tetapi perlu diisi",
    say: "大约做 40 个，要 3 小时。第一次做，黄梨馅可以买现成的，省一半时间。|Makes about 40 in 3 hours. The first time, buy the jam ready made and save half the work.|Kira-kira 40 biji, 3 jam. Kali pertama, beli jem siap.",
    needs: ["黄梨馅|Pineapple jam|Jem nanas;350 克|350 g|350 g;自己煮：黄梨肉 850 克、糖 150–200 克|Home made: 850 g pineapple, 150–200 g sugar|Buat sendiri: 850 g nanas, 150–200 g gula", "无盐牛油|Unsalted butter|Mentega tanpa garam;125 克|125 g|125 g;放软，手指压得下去|Soft enough to press|Lembut", "糖粉|Icing sugar|Gula aising;30 克|30 g|30 g;筛过|Sifted|Diayak", "鸡蛋|Egg|Telur;1 个，约 50 克|1, about 50 g|1 biji, 50 g;室温|Room temperature|Suhu bilik", "面粉|Plain flour|Tepung gandum;220 克|220 g|220 g;筛过|Sifted|Diayak", "玉米粉|Corn starch|Tepung jagung;15 克|15 g|15 g;让皮更酥|Makes it crumbly|Lebih rapuh", "盐|Salt|Garam;¼ 茶匙|¼ tsp|¼ sudu teh;", "蛋黄和水，刷面|Yolk and water, to brush|Kuning telur dan air;1 个 + 1 汤匙|1 + 1 tbsp|1 + 1 sudu besar;最后才用|For the end|Untuk akhir"],
    steps: ["煮馅：黄梨磨碎，沥掉一些汁，加糖用中小火煮 45–70 分钟，常常搅，煮到很稠、不流动。买现成的就跳过|Cook the jam: grate the pineapple, drain some juice, add sugar and cook on medium-low for 45–70 minutes, stirring often, until very thick. Skip this with ready-made jam|Masak jem: parut nanas, toskan, masak dengan gula 45–70 minit sambil kacau hingga pekat",
      "搓馅：馅完全放凉，搓成每个 8 克的小球，放冰箱 30 分钟|Roll the jam: let it cool, roll balls of 8 g and chill 30 minutes|Gentel jem: sejukkan, bentuk bebola 8 g, simpan sejuk 30 minit", "打牛油：牛油和糖粉打到颜色变浅，加蛋拌匀|Beat the butter: beat butter and icing sugar until pale, then mix in the egg|Pukul mentega: pukul dengan gula hingga pucat, masukkan telur",
      "和面：倒入面粉、玉米粉和盐，轻轻拌成团就停，不要一直揉|Make the dough: add flour, corn starch and salt, and stop as soon as it holds together|Buat doh: masukkan tepung dan garam, berhenti sebaik bercantum", "休息：包好面团，放冰箱 20–30 分钟|Rest: wrap the dough and chill it 20–30 minutes|Rehatkan: bungkus dan sejukkan 20–30 minit",
      "包馅：每份面团 10 克，压扁，放一粒馅，收口搓圆|Fill: flatten 10 g of dough, put in a ball of jam, close and roll it round|Isi: leperkan 10 g doh, letak jem, tutup dan gentel", "刷蛋：烤箱先热到 165°C，挞面刷一层薄薄的蛋黄水|Brush: heat the oven to 165°C and brush the tops thinly with yolk|Sapu: panaskan ketuhar 165°C, sapu kuning telur nipis",
      "烤：165°C 烤 20–23 分钟，到表面金黄|Bake: 165°C for 20–23 minutes, until golden|Bakar: 165°C selama 20–23 minit hingga keemasan", "放凉：在烤盘上放 10 分钟，再移到架上凉透，装罐|Cool: 10 minutes on the tray, then fully on a rack, then into jars|Sejukkan: 10 minit atas dulang, kemudian sepenuhnya, simpan"],
    done: ["面团不黏手，压一下边缘没有大裂痕|The dough is not sticky and does not crack much when pressed|Doh tidak melekit dan tidak merekah", "馅搓成球放着，不会塌、不出水|The jam balls keep their shape|Bebola jem kekal bentuk", "烤好底部是浅金黄色|The bottoms are light golden|Bahagian bawah keemasan"],
    fixes: ["包的时候皮裂开|The dough cracks|Doh merekah;面团太干或太冷|Too dry or too cold|Terlalu kering atau sejuk;手心搓暖，还裂就加 1 茶匙软牛油|Warm it in your hands, or add 1 tsp of soft butter|Hangatkan, atau tambah 1 sudu teh mentega", "面团黏手|The dough is sticky|Doh melekit;太热，牛油化了|Too warm|Terlalu panas;放回冰箱 15 分钟|Chill 15 minutes|Sejukkan 15 minit", "馅流出来|The jam leaks|Jem meleleh;馅太湿|Jam too wet|Jem terlalu basah;馅回锅再煮干一点|Cook the jam drier|Masak lagi hingga kering", "底焦了，面还白|Burnt below, pale above|Hangus di bawah;太靠近下火|Too near the bottom|Terlalu bawah;移到中上层，降 10°C|Move it up and use 10°C less|Naikkan rak, kurang 10°C"],
    tips: [],
    flow: ["馅煮干，搓成 8 克", ["馅球不会塌？", "回锅再煮干"], "做面团，冷藏", ["包的时候不裂？", "加一点软牛油"], "先烤 3 个", ["底部浅金黄？", "调温度或时间"], "165°C 烤完，放凉", "装罐"],
    flowEn: ["Jam dry, 8 g balls", ["Do they hold?", "Cook it drier"], "Dough, then chill", ["No cracks?", "Add soft butter"], "Bake 3 first", ["Golden below?", "Change heat or time"], "Bake at 165°C, cool", "Into jars"],
    flowMs: ["Jem kering, 8 g", ["Kekal bentuk?", "Masak lagi"], "Doh, sejukkan", ["Tidak merekah?", "Tambah mentega"], "Bakar 3 dahulu", ["Bawah keemasan?", "Ubah suhu"], "Bakar 165°C, sejukkan", "Simpan"] },
  { id: "almond", test: /杏仁|almond|badam/i, name: "杏仁饼|Almond cookies|Biskut badam", level: "容易，约 1 小时|Easy, about 1 hour|Mudah, 1 jam", why: "跟花生饼一样简单，分量小|As easy as peanut cookies, in a small batch|Semudah biskut kacang",
    say: "大约做 26 个，要 1 小时。一个碗就够，不用打蛋器。|Makes about 26 in 1 hour, in one bowl and without a mixer.|Kira-kira 26 biji, 1 jam, satu mangkuk.",
    needs: ["杏仁粉|Ground almonds|Badam kisar;50 克|50 g|50 g;是磨碎的杏仁，不是冲泡的杏仁饮料粉|Pure almonds, not drink powder|Badam tulen, bukan serbuk minuman", "面粉|Plain flour|Tepung gandum;100 克|100 g|100 g;筛过|Sifted|Diayak", "糖粉|Icing sugar|Gula aising;40 克|40 g|40 g;筛过|Sifted|Diayak", "泡打粉|Baking powder|Serbuk penaik;½ 茶匙|½ tsp|½ sudu teh;", "苏打粉|Baking soda|Soda bikarbonat;½ 茶匙|½ tsp|½ sudu teh;不要多，会苦|No more, or it tastes bitter|Jangan lebih, pahit", "盐|Salt|Garam;一小撮|A pinch|Secubit;", "没有味道的油|Neutral oil|Minyak masak;75 毫升，另备 25 毫升|75 ml, and 25 ml spare|75 ml, dan 25 ml simpanan;慢慢加|Add slowly|Tambah perlahan", "蛋黄，刷面|Egg yolk, to brush|Kuning telur;1 个|1|1 biji;", "杏仁片，放面上|Almond pieces for the top|Hirisan badam;26 片|26|26 keping;可以不放|Optional|Pilihan"],
    steps: ["热烤箱：先开到 170°C，烤盘铺烘焙纸|Heat the oven: 170°C, with baking paper on the tray|Panaskan ketuhar: 170°C, alas dulang", "拌干粉：油和蛋黄以外的全部拌匀|Mix the dry things: everything but oil, yolk and almond pieces|Gaul bahan kering: semua kecuali minyak dan telur", "加油：分几次倒，捏得成团就停|Add the oil: a little at a time, until it holds when squeezed|Tambah minyak: sedikit demi sedikit hingga boleh digumpal",
      "搓球：每个 10 克，排开留 3 厘米|Roll: balls of 10 g, 3 cm apart|Gentel: 10 g setiap satu, jarak 3 cm", "装饰：轻轻压一下，刷蛋黄，放杏仁片|Top: press lightly, brush with yolk and add an almond piece|Hias: tekan sedikit, sapu telur, letak badam", "烤：170°C 烤 12–15 分钟，边缘金黄就好|Bake: 170°C for 12–15 minutes, until the edges are golden|Bakar: 170°C selama 12–15 minit", "放凉：不要马上拿，热的时候很容易碎|Cool: leave them on the tray, they break while hot|Sejukkan: biar atas dulang, mudah pecah ketika panas"],
    done: ["捏一把面团，松手不会散|A squeezed handful stays together|Doh digenggam tidak berderai", "边缘金黄，中间还是浅色|Golden edges and a pale middle|Tepi keemasan", "放凉以后一咬就酥|Crumbly once it is cool|Rapuh selepas sejuk"],
    fixes: ["面团散开|The dough falls apart|Doh berderai;油不够|Not enough oil|Kurang minyak;一次加 1 茶匙油|Add oil by the teaspoon|Tambah 1 sudu teh minyak", "饼摊得很平|They spread flat|Terlalu leper;油太多|Too much oil|Terlalu banyak minyak;加 1 汤匙面粉|Add 1 tbsp of flour|Tambah 1 sudu besar tepung", "吃起来苦|It tastes bitter|Rasa pahit;苏打粉太多，或烤焦|Too much soda, or burnt|Soda terlalu banyak;用量匙刮平，早 2 分钟出炉|Level the spoon, take out 2 minutes sooner|Ratakan sudu, keluarkan awal 2 minit"],
    tips: [nutTip],
    flow: ["干粉拌匀", ["捏得成团？", "加 1 茶匙油"], "搓成 10 克", "先烤 3 个", ["边缘金黄？", "再烤 2 分钟"], "全部烤完，放凉", "装罐"],
    flowEn: ["Mix the dry things", ["Does it hold?", "Add 1 tsp of oil"], "Roll 10 g balls", "Bake 3 first", ["Golden edges?", "2 minutes more"], "Bake all, cool", "Into jars"],
    flowMs: ["Gaul bahan kering", ["Boleh digumpal?", "Tambah minyak"], "Gentel 10 g", "Bakar 3 dahulu", ["Tepi keemasan?", "Tambah 2 minit"], "Bakar semua, sejukkan", "Simpan"] },
  { id: "butter", test: /牛油|黄油|曲奇|butter cookies?|biskut mentega/i, name: "牛油曲奇|Butter cookies|Biskut mentega", level: "中等，约 1.5 小时|Medium, about 1.5 hours|Sederhana, 1.5 jam", why: "小孩喜欢，没有坚果，要会挤花|Children like it, no nuts, needs piping|Tanpa kacang, perlu dipaip",
    say: "大约做 30 个，要 1.5 小时。重点是牛油要软，挤好以后要冷藏。|Makes about 30 in 1.5 hours. The butter must be soft, and the piped cookies must be chilled.|Kira-kira 30 biji, 1.5 jam. Mentega mesti lembut, sejukkan selepas dipaip.",
    needs: ["牛油|Butter|Mentega;125 克|125 g|125 g;要真牛油，很软但没有化|Real butter, very soft but not melted|Mentega tulen, sangat lembut", "糖粉|Icing sugar|Gula aising;45 克|45 g|45 g;不要用粗糖|Not coarse sugar|Bukan gula kasar", "盐|Salt|Garam;⅛ 茶匙|⅛ tsp|⅛ sudu teh;有盐牛油就不用|Not with salted butter|Tidak perlu jika mentega masin", "低筋面粉|Cake flour|Tepung kek;125 克|125 g|125 g;筛过|Sifted|Diayak", "玉米粉|Corn starch|Tepung jagung;45 克|45 g|45 g;入口即化靠它|It makes them melt in the mouth|Menjadikannya lembut"],
    steps: ["软化：牛油切小块，室温放到手指一压就陷下去|Soften: cut the butter and leave it out until a finger sinks in|Lembutkan: potong mentega, biar hingga lembut", "打发：牛油、糖粉和盐打 3–5 分钟，到颜色变白、蓬松|Beat: butter, icing sugar and salt for 3–5 minutes, until pale and fluffy|Pukul: 3–5 minit hingga pucat dan kembang", "拌粉：筛入面粉和玉米粉，用刮刀轻轻拌到看不见粉|Fold: sift in flour and corn starch and fold until no flour shows|Gaul: ayak tepung, gaul perlahan",
      "挤花：装进裱花袋，用大的星形花嘴，每个约 11 克，挤在烘焙纸上|Pipe: use a large star tip, about 11 g each, onto baking paper|Paip: muncung bintang besar, 11 g setiap satu", "冷藏：整盘放冰箱 30 分钟，花纹才不会消失|Chill: 30 minutes in the fridge, so that the pattern stays|Sejukkan: 30 minit supaya corak kekal", "烤：160°C 烤 10 分钟，降到 150°C 再烤 10–15 分钟|Bake: 160°C for 10 minutes, then 150°C for 10–15 more|Bakar: 160°C 10 minit, kemudian 150°C 10–15 minit", "放凉：在烤盘上凉透才拿|Cool: leave them on the tray until cold|Sejukkan: biar atas dulang hingga sejuk"],
    done: ["打好的牛油是浅色、蓬松的|The beaten butter is pale and fluffy|Mentega pucat dan kembang", "烤好花纹还看得清楚|The pattern is still clear|Corak masih jelas", "边缘浅金黄，不是咖啡色|Edges light golden, not brown|Tepi keemasan, bukan perang"],
    fixes: ["挤不出来|It is too stiff to pipe|Sukar dipaip;牛油太冷|Butter too cold|Mentega sejuk;双手握着袋子捂暖，或换大花嘴|Warm the bag in your hands or use a larger tip|Hangatkan beg atau guna muncung besar", "一烤就摊平|They melt flat|Menjadi leper;没有冷藏，或牛油化了|Not chilled, or melted butter|Tidak disejukkan;下一盘冷藏 30 分钟再烤|Chill the next tray 30 minutes|Sejukkan dulang seterusnya", "不酥，有点硬|Hard, not crumbly|Keras;拌粉拌太久|Mixed too long|Digaul terlalu lama;看不见粉就停手|Stop when no flour shows|Berhenti apabila tepung hilang"],
    tips: [],
    flow: ["牛油放软", ["手指压得下去？", "再放 20 分钟"], "打发，拌粉，挤花", "冷藏 30 分钟", "先烤 3 个", ["花纹还清楚？", "再冷藏久一点"], "全部烤完，放凉", "装罐"],
    flowEn: ["Soften the butter", ["Does a finger sink in?", "Wait 20 minutes"], "Beat, fold, pipe", "Chill 30 minutes", "Bake 3 first", ["Pattern clear?", "Chill longer"], "Bake all, cool", "Into jars"],
    flowMs: ["Lembutkan mentega", ["Jari boleh tekan?", "Tunggu 20 minit"], "Pukul, gaul, paip", "Sejukkan 30 minit", "Bakar 3 dahulu", ["Corak jelas?", "Sejukkan lagi"], "Bakar semua", "Simpan"] },
  { id: "kapit", test: /蛋卷|love letters?|kapit/i, name: "鸡蛋卷|Love letters|Kuih kapit", level: "较难，约 2.5 小时|Harder, about 2.5 hours|Lebih sukar, 2.5 jam", why: "最香，但要模具，折要快|Most fragrant, needs a mould and quick hands|Paling wangi, perlu acuan",
    say: "大约做 33 片，要 2.5 小时。两个人做最好：一个烤，一个折。|Makes about 33 in 2.5 hours. Best with two people: one bakes, one folds.|Kira-kira 33 keping, 2.5 jam. Lebih baik berdua.",
    needs: ["鸡蛋|Eggs|Telur;3 个大的|3 large|3 biji besar;", "细糖|Caster sugar|Gula halus;200 克|200 g|200 g;", "粘米粉|Rice flour|Tepung beras;150 克|150 g|150 g;不是糯米粉|Not glutinous|Bukan pulut", "面粉|Plain flour|Tepung gandum;60 克|60 g|60 g;", "木薯粉|Tapioca flour|Tepung ubi kayu;30 克|30 g|30 g;让它脆|For crispness|Untuk rangup", "浓椰浆|Coconut cream|Santan pekat;250 毫升|250 ml|250 ml;", "水|Water|Air;120 毫升|120 ml|120 ml;"],
    tools: ["鸡蛋卷模具，或电动蛋卷机，新手用电的比较容易|A kuih kapit mould, or an electric one, which is easier at first|Acuan kuih kapit, atau yang elektrik", "棉手套，折的时候很烫|Cotton gloves: folding is hot work|Sarung tangan kapas, panas semasa melipat", "细筛子、勺子和小刮刀|A fine sieve, a ladle and a small scraper|Penapis halus, senduk dan pengikis", "密封的罐子|Airtight jars|Balang kedap udara"],
    steps: ["打蛋：蛋和糖搅到糖溶化，不用打发|Mix the eggs: stir with the sugar until it dissolves, do not whip|Kacau telur: dengan gula hingga larut", "调面糊：加三种粉、椰浆和水，搅匀后过筛|Make the batter: add the flours, coconut cream and water, then sieve|Buat adunan: masukkan tepung, santan dan air, tapis", "休息：放 1 小时|Rest: for 1 hour|Rehatkan: 1 jam", "热模具：两面都热透，抹一点点油|Heat the mould: both sides, with a trace of oil|Panaskan acuan: kedua-dua belah, sapu sedikit minyak",
      "烤：倒一薄层，合上，烤到两面金黄，大约 1–2 分钟，刮掉边上多的|Bake: pour a thin layer, close, and bake until golden on both sides, about 1–2 minutes, then scrape off the edges|Bakar: tuang nipis, tutup, 1–2 minit hingga keemasan", "马上折：趁热对折两次成扇形，几秒就变硬了|Fold at once: twice into a fan while hot, it hardens within seconds|Lipat segera: dua kali semasa panas", "放凉装罐：一凉就马上装，受潮会软|Cool and store: put them into jars as soon as they are cool|Simpan: masuk balang sebaik sejuk"],
    done: ["面糊像鲜奶油，流得动，没有粉粒|The batter runs like cream, without lumps|Adunan cair seperti krim", "两面颜色一样金黄|Both sides are equally golden|Kedua-dua belah keemasan", "凉了一折就断，声音清脆|Once cool it snaps|Rangup selepas sejuk"],
    fixes: ["折的时候断|It breaks when folded|Pecah semasa dilipat;已经凉了|It has cooled|Sudah sejuk;一次只烤一片，马上折|Bake one at a time and fold at once|Bakar satu demi satu", "黏在模具上|It sticks|Melekat;模具不够热|Mould too cool|Acuan kurang panas;再热一下，抹薄油，前两片当试的|Heat it more, oil thinly, count the first two as tests|Panaskan lagi, sapu minyak", "放凉还是软|Still soft when cool|Masih lembut;烤不够，或太厚|Too thick or not baked enough|Terlalu tebal;面糊倒少一点，多烤 20 秒|Less batter, 20 seconds more|Kurangkan adunan, tambah 20 saat"],
    tips: ["凉了变软，可以回锅再烤干一下|If they turn soft, dry them once more in the mould|Jika lembut, bakar semula sekejap", "罐子不要一直开，受潮最快|Do not keep opening the jar|Jangan kerap buka balang"], ownTips: true,
    flow: ["面糊过筛，放 1 小时", "模具热透", "先试两片", ["不会黏？", "再热，抹薄油"], "烤到两面金黄，马上折", ["凉了会脆？", "倒薄，多烤 20 秒"], "全部做完", "马上装罐"],
    flowEn: ["Sieve, rest 1 hour", "Heat the mould", "Try two", ["No sticking?", "Hotter, thin oil"], "Bake golden, fold at once", ["Crisp when cool?", "Thinner, 20 s more"], "Make the rest", "Into jars at once"],
    flowMs: ["Tapis, rehat 1 jam", "Panaskan acuan", "Cuba dua", ["Tidak melekat?", "Lebih panas, minyak"], "Bakar, lipat segera", ["Rangup?", "Lebih nipis"], "Siapkan semua", "Simpan segera"] },
  // The first one for somebody who only says "cookies".
  { id: "peanut", test: /花生|peanut|kacang|年饼|年餅|饼干|\bcookies?\b|biskut|kuih raya|(?:cny|new year) (?:cookies?|biscuits?|snacks?)/i, name: "花生饼|Peanut cookies|Biskut kacang", level: "最容易，约 1.5 小时|Easiest, about 1.5 hours|Paling mudah, 1.5 jam", why: "一个碗，不用打蛋器，很难失败|One bowl, no mixer, hard to get wrong|Satu mangkuk, sukar gagal",
    say: "第一次就做花生饼：一个碗，不用打蛋器，很难失败。大约做 80 个，要 1.5 小时；只想试试，材料全部减半。|Start with peanut cookies: one bowl, no mixer, hard to get wrong. Makes about 80 in 1.5 hours. Halve everything for a first try.|Mulakan dengan biskut kacang: satu mangkuk, sukar gagal. Kira-kira 80 biji, 1.5 jam. Separuhkan untuk percubaan.",
    needs: ["生花生，去皮|Raw peanuts, skinned|Kacang tanah mentah tanpa kulit;350 克|350 g|350 g;买烤好的无盐花生也可以|Roasted unsalted ones also work|Kacang panggang tanpa garam pun boleh", "面粉|Plain flour|Tepung gandum;300 克|300 g|300 g;筛过|Sifted|Diayak", "糖粉|Icing sugar|Gula aising;85 克|85 g|85 g;喜欢甜可以加到 100 克|Up to 100 g for a sweeter one|Sehingga 100 g jika suka manis", "盐|Salt|Garam;½ 茶匙|½ tsp|½ sudu teh;没有盐会很平淡|It tastes flat without|Tawar tanpanya", "花生油|Peanut oil|Minyak kacang;150 毫升左右|About 150 ml|Kira-kira 150 ml;慢慢加，不一定用完|Add slowly, you may not need it all|Tambah perlahan", "蛋黄，刷面|Egg yolk, to brush|Kuning telur;1 个|1|1 biji;加 1 茶匙水|With 1 tsp of water|Dengan 1 sudu teh air"],
    steps: ["烤花生：170°C 烤 20–22 分钟到金黄，中间翻一次，放到完全凉|Roast the peanuts: 170°C for 20–22 minutes until golden, turning once, then let them cool fully|Panggang kacang: 170°C 20–22 minit, balikkan sekali, sejukkan", "磨碎：分几次、一下一下地打成细粉，看到出油就停|Grind: in short bursts to a fine powder, and stop when oil shows|Kisar: sekejap-sekejap hingga halus, berhenti jika berminyak", "拌干粉：花生粉、面粉、糖粉和盐拌匀|Mix the dry things: peanuts, flour, icing sugar and salt|Gaul bahan kering: kacang, tepung, gula dan garam",
      "加油：先倒三分之二，剩下的一匙一匙加，捏得成团就停|Add the oil: two thirds first, then by the spoon, until it holds when squeezed|Tambah minyak: dua pertiga dahulu, kemudian sesudu demi sesudu", "搓球：每个 10–12 克，排开留 2 厘米|Roll: balls of 10–12 g, 2 cm apart|Gentel: 10–12 g, jarak 2 cm", "刷蛋：用笔盖轻轻压一个圈，刷薄薄一层蛋黄水|Brush: press a ring with a clean pen cap and brush thinly with yolk|Sapu: tekan bulatan, sapu telur nipis", "烤：170°C 烤 15–20 分钟，到表面金黄|Bake: 170°C for 15–20 minutes, until golden|Bakar: 170°C 15–20 minit hingga keemasan", "放凉：热的时候一碰就碎，在烤盘上放凉才拿|Cool: they break while warm, so leave them on the tray|Sejukkan: rapuh ketika panas, biar atas dulang", "装罐：完全凉了才盖，写上日期|Store: close the jar only when they are cold, and write the date|Simpan: tutup selepas sejuk, tulis tarikh"],
    done: ["面团捏了成团，搓的时候不裂|The dough holds and does not crack while rolling|Doh bergumpal dan tidak merekah", "表面金黄，厨房有花生香|Golden tops and a smell of peanuts|Keemasan dan wangi", "放凉后轻轻一咬就化|It melts at a light bite once cool|Rapuh selepas sejuk"],
    fixes: ["搓的时候裂开、散开|It cracks while rolling|Merekah semasa digentel;太干|Too dry|Terlalu kering;一次加 1 茶匙油|Add oil by the teaspoon|Tambah 1 sudu teh minyak", "面团湿、黏|Wet and sticky|Basah dan melekit;油太多|Too much oil|Terlalu banyak minyak;加花生粉和面粉，2 份比 1 份|Add ground peanuts and flour, 2 to 1|Tambah kacang dan tepung, 2:1", "烤后有小裂纹|Small cracks after baking|Rekahan kecil selepas dibakar;这是正常的|This is normal|Ini biasa;想要光滑，降 10–20°C，烤久一点|For smooth ones use 10–20°C less, for longer|Kurangkan 10–20°C, bakar lebih lama", "吃起来有生味|It tastes raw|Rasa mentah;花生没有烤透|Peanuts not roasted through|Kacang kurang masak;下次花生烤到金黄再磨|Roast them golden before grinding|Panggang hingga keemasan"],
    tips: [nutTip],
    flow: ["花生烤香，放凉，磨粉", "拌干粉，慢慢加油", ["捏得成团，不裂？", "加 1 茶匙油"], "搓成 10–12 克，刷蛋", "先烤 3 个", ["金黄，没有生味？", "再烤 2 分钟"], "全部烤完，放凉", "装罐"],
    flowEn: ["Roast, cool, grind", "Mix, add oil slowly", ["Does it hold?", "Add 1 tsp of oil"], "Roll 10–12 g, brush", "Bake 3 first", ["Golden, not raw?", "2 minutes more"], "Bake all, cool", "Into jars"],
    flowMs: ["Panggang, sejuk, kisar", "Gaul, tambah minyak", ["Boleh digumpal?", "Tambah minyak"], "Gentel 10–12 g, sapu", "Bakar 3 dahulu", ["Keemasan?", "Tambah 2 minit"], "Bakar semua, sejukkan", "Simpan"] },
];
const easyFirst = ["peanut", "almond", "butter", "tart", "kapit"].map(id => howTos.find(guide => guide.id === id));
// Only for making something: selling it has a page of its own.
const howToFor = idea => idea.kind === "other" && howTos.find(guide => guide.test.test(idea.topic)) || null;
function howToFlow(guide, language) {
  return [guide.flow, guide.flowEn, guide.flowMs][language].map(step => Array.isArray(step) ? { t: step[0], fix: step[1] } : { t: step });
}
function howToLayout(guide, idea, season, today) {
  const numbered = guide.steps.map((step, at) => step.split("|").map(text => `${at + 1}. ${text}`).join("|"));
  // Counted back from the festival; without one, from today on.
  const plan = ["买材料，先做半份试吃|Buy the ingredients and try half a batch|Beli bahan, cuba separuh", "照试吃的结果改甜度和时间|Adjust the sweetness and the time|Laraskan rasa dan masa", "正式做，凉透装罐|Make them all, cool and store|Buat semua dan simpan", "贴名字和日期，送出去|Label them and give them away|Label dan hantar"];
  const back = season ? [18, 14, 7, 3].map(days => season.days - days) : [1, 3, 5, 7];
  let last = 0;
  const days = plan.map((text, at) => { last = Math.max(last + (at ? 1 : 0), back[at], 1); const day = ideaDate(today, last); return text.split("|").map(word => `${day} · ${word}`).join("|"); });
  return [["say", "blue", guide.say],
    ["h", howToWords.needs], ["table", "材料|Ingredient|Bahan;分量|Amount|Sukatan;注意|Note|Nota", ...guide.needs],
    ["h", howToWords.tools], ["check", ...(guide.tools || bakeTools)],
    ["h", howToWords.steps], ["check", ...numbered],
    ["h", howToWords.done], ["list", ...guide.done],
    ["h", howToWords.fixes], ["table", "问题|Problem|Masalah;原因|Why|Sebab;怎么救|What to do|Penyelesaian", ...guide.fixes],
    ["h", howToWords.tips], ["list", ...guide.tips, ...(guide.ownTips ? bakeTips.slice(3) : bakeTips)],
    ["h", howToWords.days], ["check", ...days],
    ["h", howToWords.choose], ["table", "年饼|Cookie|Biskut;难度和时间|Effort|Kesukaran;特点|Good to know|Ciri", ...easyFirst.filter(other => other !== guide).map(other => [other.name, other.level, other.why].join(";"))],
    ["say", "gray", "想做别的：按上面的「教我做」，选一款就有完整教程。|For another one, press \"Teach me\" above and choose it.|Untuk yang lain, tekan \"Ajar saya\" di atas dan pilih."],
    ["say", "green", season ? "今天只做一件事：把材料买齐。|One thing today: buy the ingredients.|Satu perkara hari ini: beli bahan." : "今天只做一件事：先做半份试试。|One thing today: make half a batch.|Satu perkara hari ini: cuba separuh."]];
}

// For everything else the AI inside the phone teaches; without it, the question is ready to be asked elsewhere.
async function teachSteps(text) {
  const han = /\p{Script=Han}/u.test(text);
  try {
    const answer = plainAnswer(await phoneAI.ask(han ? "你是有耐心的老师，直接教用户怎么做，不要反问。先写六到九行步骤，一行一步，说明具体动作。再写三行建议，每行用「建议：」开头。每行不超过四十个字，不要开场白。不确定的数字和法规不要写。"
      : "You are a patient teacher. Teach the person how to do it and do not ask questions back. Write six to nine steps, one on each line, each a concrete action. Then write three lines that begin with \"Advice:\". At most twenty-five words each, no introduction. Leave out figures and rules that you are not sure of.", [], text.slice(0, 600), () => {}));
    const lines = answer.split("\n").map(line => line.replace(/^\s*(?:[•*#-]+|\d+[.、)）])\s*/, "").replace(/[|;]/g, " ").trim()).filter(line => line.length > 1 && line.length <= 240 && !/^(?:步骤|建议|steps|advice)\s*[:：]?$/i.test(line)).slice(0, 14);
    const tip = /^(?:建议|advice)\s*\d*\s*[:：]\s*/i, steps = lines.filter(line => !tip.test(line)), tips = lines.filter(line => tip.test(line)).map(line => line.replace(tip, ""));
    return steps.length > 2 ? { steps, tips } : null;
  } catch { return null; }
}
const taughtLayout = ({ steps, tips }) => [["h", howToWords.steps], ["check", ...steps.map((step, at) => `${at + 1}. ${step}`)], ...(tips.length ? [["h", howToWords.tips], ["list", ...tips]] : []),
  ["say", "gray", "这是手机里的 AI 写的，可能有错。重要的数字和安全问题，请再查一次。|Written by the AI inside the phone, which can be wrong. Check important figures and safety again.|Ditulis oleh AI dalam telefon dan mungkin salah. Semak semula angka penting."]];
function openHowTo() {
  const item = state.items.find(entry => entry.id === notebookSelection);
  if (!item) return;
  const topic = ideaRoot(item), idea = readIdea(topic), status = element("p", "", "money-hint"), list = element("div", "", "howto-list"), actions = element("div", "", "feature-links");
  status.setAttribute("role", "status");
  if (howTos.some(guide => guide.test.test(topic))) {
    const say = text => text.split("|")[Math.max(0, ["zh", "en", "ms"].indexOf(appLanguage))];
    for (const guide of easyFirst) {
      const row = button("", async () => {
        row.disabled = true;
        // In the language of the note, like the page that it comes from.
        const name = guide.name.split("|")[idea.language], text = [`做${name}`, `Make ${name.toLowerCase()}`, `Saya nak buat ${name.toLowerCase()}`][idea.language];
        if (await saveIdeaNote(text)) libraryDialog.close(); else { row.disabled = false; status.textContent = tr("保存失败，请重试"); }
      });
      row.append(element("b", say(guide.name)), element("span", say(guide.level)), element("small", say(guide.why)));
      list.append(row);
    }
    return dialogContent("教我做", element("p", tr("选一款，就出一页完整的教程：材料、步骤、失败怎么救和建议。")), list, status);
  }
  if (phoneAIReady()) {
    const ask = button("请离线 AI 一步一步教", async () => {
      ask.disabled = true;
      status.textContent = tr("正在想，可能要半分钟…");
      const taught = await teachSteps(topic);
      ask.disabled = false;
      if (!taught) { status.textContent = tr("这次没有想出来，请再试一次。"); return; }
      const added = layoutBlocks(taughtLayout(taught).map(([kind, ...rest]) => [kind, ...rest.map(value => { const parts = value.split("|"); return parts.length === 3 ? parts[idea.language] : value; })]));
      const saved = await flushNotebook() && await change(data => {
        const note = data.items.find(entry => entry.id === item.id);
        if (!note) throw Error(tr("记录已更新，请重新打开"));
        const blocks = note.richBlocks || [{ type: "heading", props: { level: 1 }, content: note.title || "" }, ...noteParagraphs(note.body || "")];
        const at = Math.max(1, blocks.findIndex((block, index) => index > 0 && block.type !== "image"));
        note.richBlocks = [...blocks.slice(0, at), ...added, ...blocks.slice(at)];
        note.body = blockText(note.richBlocks).slice(1).join("\n");
      });
      if (!saved) { status.textContent = tr("保存失败，请重试"); return; }
      libraryDialog.close();
      notebookBlockKey = null;
      renderNotes();
    }, "primary");
    actions.append(ask);
  }
  actions.append(button("复制问题，去问别的 AI", async () => {
    const question = [`请一步一步教我：${topic}。直接教，不要反问我。请写：1. 材料或工具和分量；2. 每一步做什么、多久；3. 怎样知道做对了；4. 常见问题怎么救；5. 三个给新手的建议。不确定的数字请说明。`,
      `Teach me step by step: ${topic}. Teach directly, without asking me questions. Write: 1. materials or tools with amounts; 2. what to do in each step and for how long; 3. how to tell that it is right; 4. how to fix common problems; 5. three tips for a beginner. Say which figures you are unsure of.`,
      `Ajar saya langkah demi langkah: ${topic}. Ajar terus tanpa bertanya. Tulis: 1. bahan atau alat dan sukatan; 2. setiap langkah dan masanya; 3. tanda ia betul; 4. cara membaiki masalah; 5. tiga petua. Nyatakan angka yang tidak pasti.`][idea.language];
    try { await navigator.clipboard.writeText(question); status.textContent = tr("已复制。到 ChatGPT、Claude 或 Gemini 贴上，再把答案贴回这页。"); }
    catch { status.textContent = question; }
  }));
  dialogContent("教我做", element("p", tr("这件事还没有现成的教程。")), actions, status);
}
$("noteHowTo").onclick = openHowTo;
