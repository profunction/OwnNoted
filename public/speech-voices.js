// Rank the voices offered by the browser or system, best first.
const plainVoices = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|espeak)\b/i;
function voiceScore(voice) {
  const name = `${voice.name || ""} ${voice.voiceURI || ""}`;
  const language = voice.lang.toLowerCase().replace("_", "-");
  return (/natural|neural/i.test(name) ? 60 : 0) + (/premium/i.test(name) ? 50 : 0) +
    (/enhanced|siri/i.test(name) ? 40 : 0) + (/google/i.test(name) ? 15 : 0) -
    (/compact/i.test(name) ? 20 : 0) - (plainVoices.test(name) ? 100 : 0) +
    (/^(zh-cn|cmn|en-gb|en-us)/.test(language) ? 5 : 0) + (voice.default ? 1 : 0);
}
function rankedVoices(language) {
  const voices = (window.speechSynthesis?.getVoices() || []).filter(voice => {
    const code = voice.lang.toLowerCase().replace("_", "-");
    // Cantonese voices read written Chinese with different sounds.
    return language === "zh" ? /^(zh|cmn)/.test(code) && !/^zh-(hk|mo|yue)/.test(code) : code.startsWith(language);
  });
  // Online voices send the text to the browser vendor, so they are never picked unasked.
  return voices.sort((a, b) => Number(b.localService) - Number(a.localService) || voiceScore(b) - voiceScore(a));
}
const bestLocalVoice = language => rankedVoices(language).find(voice => voice.localService);
