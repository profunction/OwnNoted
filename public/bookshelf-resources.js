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
const gutenbergUrl = id => `https://www.gutenberg.org/ebooks/${id}`;
if (typeof module === "object" && module.exports) {
  const bookIds = [
    "3300", "148", "8581", "16317", "1342", "23839", "7337", "23864", "23950", "23962", "23863", "24264",
    "2680", "1661", "4507", "1232", "25598", "6435", "35066", "31073", "41510", "43663", "72479", "15327",
    "59791", "2449", "17307", "474", "12439", "71184", "64754", "53974", "24841", "10865", "51658", "40468",
    "67166", "44604", "38384", "6935", "70226", "25269", "56344", "34030", "53854", "64281", "28058",
    "39318", "55474", "21534", "31605", "66331", "59863", "52850", "46435", "26440", "20866", "31105",
    "63013", "16744", "51813", "18680", "53447", "45287", "19133", "46206", "67569",
  ];
  module.exports = new Set([...Object.values(bookshelfResources), ...bookIds.map(gutenbergUrl)]);
}
