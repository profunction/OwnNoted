const bookshelfResources = {
  ilo: "https://ilostat.ilo.org/methods/concepts-and-definitions/classification-occupation/",
  tasks: "https://github.com/pgmyrek/2025_GenAI_scores_ISCO08",
  structure: "https://github.com/yurtesen/isco08",
  esco: "https://esco.ec.europa.eu/en/classification/occupation_main",
  onet: "https://www.onetonline.org/",
  bls: "https://www.bls.gov/ooh/",
  malaysiaJobs: "https://www.myfuturejobs.gov.my/",
  malaysiaTraining: "https://elatih.hrdcorp.gov.my/",
  openstax: "https://openstax.org/subjects",
  gitBooks: "https://www.gitenberg.org/",
  business: "https://openstax.org/subjects/business",
  computing: "https://openstax.org/subjects/computer-science",
  python: "https://openstax.org/details/books/introduction-python-programming",
  science: "https://openstax.org/subjects/science",
  physics: "https://openstax.org/details/books/college-physics-2e",
  social: "https://openstax.org/subjects/social-sciences",
  sociology: "https://openstax.org/details/books/introduction-sociology-3e",
  enterprise: "https://openstax.org/details/books/introduction-business",
  trades: "https://openschool.bc.ca/show_opentext",
  license: "https://creativecommons.org/licenses/by/4.0/",
};
// Free lists of what sells and what is popular on TikTok. They open in the browser.
const marketLinks = {
  MY: [["马来西亚热卖榜", "https://findniche.com/tiktok/trending-products-my"], ["马来西亚店铺榜", "https://findniche.com/tiktok/top-sellers-my"], ["热门标签和音乐", "https://ads.tiktok.com/creative/creativeCenter/trends"]],
  SG: [["新加坡热卖榜", "https://findniche.com/tiktok/trending-products-sg"], ["热门标签和音乐", "https://ads.tiktok.com/creative/creativeCenter/trends"]],
};
// Where books of this year can be borrowed, read or bought.
const newBookPlaces = [
  ["NLB Mobile", "https://www.nlb.gov.sg/main/services/faqs/NLB-Mobile/get-started-with-libby", "新加坡国家图书馆，会员免费借电子书", "Singapore's National Library: members borrow e-books free", "Perpustakaan Negara Singapura: ahli pinjam e-buku percuma"],
  ["Perpustakaan Negara Malaysia", "https://www.pnm.gov.my/", "马来西亚国家图书馆，会员免费借电子书", "Malaysia's National Library: members borrow e-books free", "Perpustakaan Negara Malaysia: ahli pinjam e-buku percuma"],
  ["MIT Press Open Access", "https://mitpress.mit.edu/open-access-at-mit-press/books/", "麻省理工出版社免费公开的书", "Books that MIT Press opens for free", "Buku percuma daripada MIT Press"],
  ["OAPEN", "https://library.oapen.org/", "可合法免费下载的学术新书", "New academic books, free and legal to download", "Buku akademik baharu, percuma dan sah"],
  ["Standard Ebooks", "https://standardebooks.org/ebooks", "排版精美的公版书，可下载 EPUB", "Beautifully set public-domain books as EPUB", "Buku domain awam yang disusun cantik"],
  ["OpenStax", "https://openstax.org/subjects/business", "现代商业教科书，免费看", "Modern business textbooks, free to read", "Buku teks perniagaan moden, percuma"],
  ["Google Play Books", "https://play.google.com/store/books", "买今年的畅销书", "Buy this year's best sellers", "Beli buku terlaris tahun ini"],
];
const newBookSources = ["https://github.com/microsoft/ai-agents-for-beginners", "https://github.com/microsoft/generative-ai-for-beginners", "https://github.com/dair-ai/Prompt-Engineering-Guide", "https://github.com/github/opensource.guide"];
const gutenbergUrl = id => `https://www.gutenberg.org/ebooks/${id}`;
if (typeof module === "object" && module.exports) {
  const shelf = require("node:fs").readFileSync(require("node:path").join(__dirname, "bookshelf-books.js"), "utf8");
  const bookIds = [...shelf.matchAll(/"id": "(\d+)"/g)].map(found => found[1]);
  module.exports = new Set([...Object.values(bookshelfResources), ...newBookPlaces.map(place => place[1]), ...newBookSources, ...Object.values(marketLinks).flat().map(([, address]) => address), ...bookIds.map(gutenbergUrl)]);
}
