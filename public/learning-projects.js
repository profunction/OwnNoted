const learningProjects = {
  "english-coffee": {
    name: "Tatoeba", repo: "Tatoeba/tatoeba2", license: "AGPL-3.0",
    exercise: [
      "找两句带有 “Could I have” 的例句，听一遍，再用同一个句型点一杯别的饮料。",
      "Find two examples of “Could I have”, listen to them, then use the pattern to order a different drink.",
      "Cari dua contoh “Could I have”, dengar, kemudian guna pola itu untuk memesan minuman lain.",
    ],
  },
  "stocks-candles": {
    name: "Lightweight Charts", repo: "tradingview/lightweight-charts", license: "Apache-2.0",
    exercise: [
      "课里的图用这个开源库绘制。把鼠标移到任意一根 K 线上，沿着实体和影线找出开、高、低、收四个价格。",
      "This library draws the chart in this lesson. Hover over a candle and use its body and wicks to find its open, high, low, and close.",
      "Pustaka ini melukis carta pelajaran. Halakan tetikus pada lilin dan kenal pasti harga buka, tinggi, rendah dan tutup.",
    ],
  },
  "ai-tokens": {
    name: "Hugging Face Tokenizers", repo: "huggingface/tokenizers", license: "Apache-2.0",
    exercise: [
      "沿着项目教程，用同一个分词器处理 “coffee” 和 “coffee!”。看看加上感叹号后，切出的片段有什么变化。",
      "Follow the project tutorial and tokenize “coffee” and “coffee!” with the same tokenizer. Compare the pieces you get.",
      "Ikuti tutorial projek dan proses “coffee” serta “coffee!” dengan pemproses token yang sama. Bandingkan pecahannya.",
    ],
  },
  "news-facts": {
    name: "FreshRSS", repo: "FreshRSS/FreshRSS", license: "AGPL-3.0",
    exercise: [
      "订阅两家媒体的 RSS，找一件都报道了的事。分别记下可以核对的事实，以及文章里引用的观点。",
      "Subscribe to two news feeds and find a story both covered. Note the verifiable facts and the opinions each article quotes.",
      "Langgan dua suapan berita dan cari peristiwa yang dilaporkan oleh kedua-duanya. Catat fakta yang boleh disemak dan pendapat yang dipetik.",
    ],
  },
  "money-budget": {
    name: "Actual Budget", repo: "actualbudget/actual", license: "MIT",
    exercise: [
      "用测试预算录入三笔示例开销，把房租、外食和存起来的钱分别归到固定支出、可调整支出和储蓄。",
      "In a practice budget, record sample amounts for rent, eating out, and savings. Give each the right category.",
      "Dalam belanjawan latihan, masukkan contoh amaun sewa, makan di luar dan simpanan. Pilih kategori yang sesuai untuk setiap satu.",
    ],
  },
  "clients-message": {
    name: "EspoCRM", repo: "espocrm/espocrm", license: "AGPL-3.0",
    exercise: [
      "建一条虚拟客户记录，把第一条私信存为备注，再为自己设一个跟进日期。",
      "Create a fictional lead, save the first outreach message as a note, and set a follow-up date.",
      "Cipta rekod prospek rekaan, simpan mesej pertama sebagai nota dan tetapkan tarikh susulan.",
    ],
  },
  "video-opening": {
    name: "Shotcut", repo: "mltframework/shotcut", license: "GPL-3.0",
    exercise: [
      "把展示结果的片段放到时间轴最前面，剪出一个五秒开场，回放看看能否立刻明白主题。",
      "Put the result first on the timeline, cut a five-second opening, and play it back to see how quickly the topic comes across.",
      "Letakkan hasil pada awal garis masa, sunting pembukaan lima saat, kemudian main semula untuk melihat sama ada topiknya jelas.",
    ],
  },
  "coding-branches": {
    name: "freeCodeCamp", repo: "freeCodeCamp/freeCodeCamp", license: "BSD-3-Clause",
    exercise: [
      "在 JavaScript 课程练习 if 和 else。让同一个条件分别测试余额 10、15 和 20，看看走哪个分支。",
      "Practice if and else in the JavaScript curriculum. Test the same rule with balances of 10, 15, and 20 to see which branch runs.",
      "Latih if dan else dalam kursus JavaScript. Uji syarat yang sama dengan baki 10, 15 dan 20 untuk melihat cabang yang berjalan.",
    ],
  },
  "time-next-action": {
    name: "Super Productivity", repo: "super-productivity/super-productivity", license: "MIT",
    exercise: [
      "把一件大任务拆出一个具体步骤，给这一步估 25 分钟，再记录实际花了多久。",
      "Pick one concrete step from a large task, budget 25 minutes for it, and track how long it takes.",
      "Pilih satu langkah khusus daripada tugas besar, peruntukkan 25 minit dan rekod tempoh sebenar.",
    ],
  },
  "communication-paraphrase": {
    name: "Audacity", repo: "audacity/audacity", license: "GPL-3.0",
    exercise: [
      "录下十秒钟的复述。回听时检查有没有说清楚对方想要什么、什么时候要。",
      "Record a ten-second paraphrase. Listen back and check whether you clearly said what the other person needs and when.",
      "Rakam ungkapan semula selama sepuluh saat. Dengar semula dan semak sama ada keperluan serta waktunya jelas.",
    ],
  },
  "habits-cue": {
    name: "Habitica", repo: "HabitRPG/habitica", license: "GPL-3.0",
    exercise: [
      "新增一个日常习惯，把提示写进名字里，例如「午餐后走五分钟」。做完当天打勾。",
      "Create a daily habit with its cue in the name, such as “Walk five minutes after lunch”. Check it off when you finish.",
      "Cipta tabiat harian dengan isyarat dalam namanya, seperti “Berjalan lima minit selepas makan tengah hari”. Tandakan selepas selesai.",
    ],
  },
  "writing-summary": {
    name: "Joplin", repo: "laurent22/joplin", license: "AGPL-3.0-or-later",
    exercise: [
      "把一段资料和来源放在笔记里，在最上面写一句自己的摘要，留下会影响读者的日期或数字。",
      "Save a passage and its source in a note. Add a one-sentence summary above it that keeps any important date or number.",
      "Simpan petikan dan sumbernya dalam nota. Tulis ringkasan satu ayat di atasnya dengan tarikh atau angka yang penting.",
    ],
  },
};

const learningProjectTools = {
  "english-coffee": { url: "https://tatoeba.org/en/sentences/search?from=eng&query=Could+I+have" },
  "stocks-candles": { url: "https://tradingview.github.io/lightweight-charts/tutorials/" },
  "ai-tokens": { url: "https://huggingface.co/docs/tokenizers/quicktour" },
  "news-facts": { url: "https://freshrss.org/", file: ["FreshRSS-news-sample.opml", "application/xml", `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0"><head><title>OwnNoted news practice</title></head><body>
<outline text="BBC World" type="rss" xmlUrl="https://feeds.bbci.co.uk/news/world/rss.xml" />
<outline text="The Guardian World" type="rss" xmlUrl="https://www.theguardian.com/world/rss" />
</body></opml>`] },
  "money-budget": { url: "https://actualbudget.org/", file: ["Actual-Budget-sample.csv", "text/csv", "Date,Payee,Notes,Amount\n2026-01-01,Sample rent,Fixed cost,-500\n2026-01-02,Sample lunch,Flexible spending,-15\n2026-01-03,Sample salary,Income,1000\n"] },
  "clients-message": { url: "https://www.espocrm.com/demo/", file: ["EspoCRM-sample-leads.csv", "text/csv", "First Name,Last Name,Account Name,Description\nJamie,Example,Sample Studio,Fictional lead for training\n"] },
  "video-opening": { url: "https://www.shotcut.org/tutorials/", file: ["Shotcut-sample-captions.srt", "application/x-subrip", "1\n00:00:00,000 --> 00:00:02,500\nShow the result first.\n\n2\n00:00:02,500 --> 00:00:05,000\nThen show the first step.\n"] },
  "coding-branches": { url: "https://www.freecodecamp.org/learn/" },
  "time-next-action": { url: "https://app.super-productivity.com/" },
  "communication-paraphrase": { url: "https://manual.audacityteam.org/man/importing_and_exporting_labels.html", file: ["Audacity-sample-labels.txt", "text/plain", "0.000000\t3.000000\tContext\n3.000000\t7.000000\tParaphrase\n7.000000\t10.000000\tConfirm\n"] },
  "habits-cue": { url: "https://habitica.com/" },
  "writing-summary": { url: "https://joplinapp.org/help/apps/import_export/" },
};

const tradingAILearningDownload = "https://github.com/profunction/TradingAI/actions/runs/50958248103/artifacts/17504143876";
const learningExternalLinks = new Set([
  ...Object.values(learningProjectTools).map(tool => new URL(tool.url).href), tradingAILearningDownload,
]);

function learningRepository(value) {
  const match = /^https:\/\/github\.com\/([a-z\d][a-z\d-]{0,38})\/([a-z\d_.-]{1,100}?)\/?$/i.exec(
    typeof value === "string" ? value.trim() : "",
  );
  const name = match?.[2].replace(/\.git$/i, "");
  if (!name || name === "." || name === "..") return null;
  const repo = `${match[1]}/${name}`;
  return { name, repo, url: `https://github.com/${repo}` };
}

if (typeof module !== "undefined") module.exports = { learningRepository, learningExternalLinks };
