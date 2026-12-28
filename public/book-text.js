// Prints of the old books break every line at the same width. These read them as flowing text again.
const lineWidths = pages => {
  const widths = pages.slice(0, 40).join("\n").split("\n").map(line => line.trim().length).filter(Boolean).sort((a, b) => a - b);
  return widths[Math.floor(widths.length * .8)] || 0;
};
function flowingText(text, language, width) {
  if (/^#{1,2} /.test(text)) return text.replace(/^#+ /, "");
  const lines = text.split("\n").map(line => line.trim()).filter(Boolean);
  // Verse, lists and addresses have short lines and keep them.
  const prose = lines.length > 1 && lines.slice(0, -1).filter(line => line.length >= width * .72).length >= (lines.length - 1) * .75;
  let flowing = prose ? lines.join(language === "zh" ? "" : " ") : lines.join("\n");
  if (language === "en") flowing = flowing.replace(/\[(?:Illustration|Sidenote|Transcriber)[^\]]*\]/g, "").replace(/_/g, "").replace(/(\S)\s?--+\s?(?=\S)/g, "$1—").replace(/\s*\*(?:\s*\*){2,}\s*/g, "* * *");
  return flowing.trim();
}
const chapterName = /^(?:(?:CHAPTER|BOOK|PART|ACT|LETTER|STAVE|SECTION|VOLUME|LESSON|ADVENTURE)\.?\s+(?:[IVXLC]+|\d+|THE\s+\w+|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN)\b|(?:PREFACE|INTRODUCTION|CONCLUSION|EPILOGUE|PROLOGUE|APPENDIX)\b|[IVXLC]+\.?(?:\s+[A-Z][A-Z' ,-]+)?$)/i;
const chapterZh = /^\s*(?:第[一二三四五六七八九十百零〇○\d]+[回章卷篇].{0,40}|[《【〈].{1,20}[》】〉]|\S{2,9}第[一二三四五六七八九十]+|史記 \S{2,14}|\S{2,3}訓|\d+ \S{2,6}[:：])$/;
function isHeading(text, language) {
  // Books made from today's web pages mark their own headings.
  if (/^#{1,2} /.test(text)) return true;
  if (text.length > 110 || text.split("\n").length > 4) return false;
  if (language === "zh") return chapterZh.test(text);
  if (chapterName.test(text) && !/[a-z]{3}[,;]\s|\w\.\s+[A-Z][a-z]+ [a-z]+ [a-z]+ /.test(text)) return true;
  return text.length > 3 && /[A-Z]{3}/.test(text) && text === text.toUpperCase();
}
function bookChapters(pages, language) {
  const marked = pages.flatMap((page, at) => page.split(/\n\s*\n/).flatMap((text, place) => text.trim().startsWith("# ") ? [{ page: at, place, name: text.trim().slice(2) }] : []));
  if (marked.length > 3) return marked;
  const all = pages.flatMap((page, at) => {
    const parts = page.split(/\n\s*\n/).map(part => part.trim());
    let used = -1;
    const found = parts.flatMap((text, place) => {
      if (place === used) return [];
      // In some Chinese prints the story starts in the same paragraph as the name of its chapter.
      const joined = language === "zh" && text.length > 110 && text.match(/^第[一二三四五六七八九十百零〇○]+回.{4,40}?(?=話說|话说|卻說|却说|且說|且说|話表|詩曰|詞曰|，且|。)/);
      if (!joined && !isHeading(text, language)) return [];
      let name = (joined ? joined[0] : flowingText(text, language, 1e9)).replace(/(\S{0,3}[^\n]{42,})\n\s*/g, "$1 ").replace(/\s*\n\s*/g, " · ").replace(/\s{2,}|　+/g, " ");
      const next = parts[place + 1] || "";
      if (language === "en" && /^\S+(?: \S+)?\.?$/.test(name) && chapterName.test(name) && next && next.length < 90 && !next.includes("\n") && !chapterName.test(next)) { used = place + 1; name += " · " + flowingText(next, language, 1e9); }
      return [{ page: at, place, name }];
    });
    // A page full of names is the printed list of contents.
    return found.length > 9 ? [] : found;
  });
  const named = all.filter(entry => language === "zh" || chapterName.test(entry.name));
  if (all.length || language !== "zh") return named.length > 3 ? named : all;
  // Other Chinese prints only put a short line above each part, or its name in front of the first words.
  return pages.flatMap((page, at) => page.split(/\n\s*\n/).flatMap((text, place) => {
    const found = text.trim().match(/^[^\s。，、：:；！？「」『』“”（）《》.()…─\d]{2,12}$|^\S{2,5}篇第[一二三四五六七八九十]+|^《.{1,8}》(?=1 )/);
    return found ? [{ page: at, place, name: found[0] }] : [];
  }));
}
