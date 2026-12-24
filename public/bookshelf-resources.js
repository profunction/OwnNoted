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
  license: "https://creativecommons.org/licenses/by/4.0/",
};
const gutenbergUrl = id => `https://www.gutenberg.org/ebooks/${id}`;
if (typeof module === "object" && module.exports) {
  const bookIds = ["3300", "148", "8581", "16317", "1342", "23839"];
  module.exports = new Set([...Object.values(bookshelfResources), ...bookIds.map(gutenbergUrl)]);
}
