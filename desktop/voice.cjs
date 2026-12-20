const path = require("node:path");
let recognizer;
module.exports = async (samples) => {
  if (!recognizer) {
    const sherpa = require("sherpa-onnx-node");
    const file = (name) => path.join(__dirname, "model", "base-" + name);
    recognizer = new sherpa.OfflineRecognizer({
      featConfig: { sampleRate: 16000, featureDim: 80 },
      modelConfig: {
        whisper: {
          encoder: file("encoder.int8.onnx"),
          decoder: file("decoder.int8.onnx"),
          language: "",
          task: "transcribe",
        },
        tokens: file("tokens.txt"),
        numThreads: 3,
        provider: "cpu",
      },
    });
  }
  const stream = recognizer.createStream();
  stream.acceptWaveform({ samples, sampleRate: 16000 });
  return (await recognizer.decodeAsync(stream)).text.trim();
};
