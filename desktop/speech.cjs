// Offline speech: Matcha reads Chinese, Piper's Cori voice reads English.
const path = require("node:path");
const model = (...parts) => path.join(__dirname, "speech", ...parts);
const engines = {};

function engine(language) {
  engines[language] ||= (async () => {
    const { OfflineTts } = require("sherpa-onnx-node");
    const zh = language === "zh";
    const files = zh ? {
      matcha: {
        acousticModel: model("zh", "model-steps-3.onnx"), vocoder: model("vocos-16khz-univ.onnx"),
        lexicon: model("zh", "lexicon.txt"), tokens: model("zh", "tokens.txt"),
      },
    } : { vits: { model: model("en", "en_GB-cori-high.onnx"), tokens: model("en", "tokens.txt") } };
    return OfflineTts.createAsync({
      model: { ...files, numThreads: 3, provider: "cpu" }, maxNumSentences: 1,
      ...(zh && { ruleFsts: ["phone-zh.fst", "date-zh.fst", "number-zh.fst"].map(name => model("zh", name)).join() }),
    });
  })();
  engines[language].catch(() => { delete engines[language]; });
  return engines[language];
}

// The phonemizer drops punctuation, which the voice needs for its pauses.
async function englishPhonemes(text) {
  const { phonemize } = require("phonemizer");
  let result = "";
  for (const [, words, mark] of text.matchAll(/([^,.;:!?]*)([,.;:!?]*)/g)) {
    if (/[\p{L}\p{N}]/u.test(words)) result += (result ? " " : "") + (await phonemize(words, "en")).join(" ");
    if (result && mark) result += mark[0];
  }
  return [...result.normalize("NFD")].map(letter => letter.codePointAt(0));
}

// Decimal points, times and titles are not sentence ends.
const readable = text => text.replace(/[“”"()[\]—–*]+/g, ", ").replace(/’/g, "'")
  .replace(/\bMr\./g, "Mister").replace(/\bMrs\./g, "Missus").replace(/\bDr\./g, "Doctor")
  .replace(/\bSt\./g, "Saint").replace(/(\d)\.(\d)/g, "$1 point $2").replace(/(\d),(\d{3})/g, "$1$2");

module.exports = async (text, language, speed) => {
  const voice = await engine(language);
  const options = { sid: 0, speed };
  if (language === "en") {
    const phonemes = await englishPhonemes(readable(text));
    if (!phonemes.length) return { samples: new Float32Array(), sampleRate: voice.sampleRate };
    options.phonemeCodepoints = [phonemes];
  }
  return voice.generateAsync({ text, ...options, generationConfig: options, enableExternalBuffer: false });
};
