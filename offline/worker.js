var Module = {
  wasmBinary: wasm,
  getPreloadedPackage: () => model.buffer,
  onRuntimeInitialized() {
    const recognizer = new self.SherpaOnnx.OfflineRecognizer({
      modelConfig: {tokens: './tokens.txt', debug: 0, whisper: {
        encoder: './whisper-encoder.onnx', decoder: './whisper-decoder.onnx',
        task: 'transcribe', language: ''
      }}
    }, Module);
    self.onmessage = ({data}) => {
      const stream = recognizer.createStream();
      try {
        stream.acceptWaveform(16000, data);
        recognizer.decode(stream);
        postMessage(recognizer.getResult(stream).text);
      } finally {
        stream.free();
      }
    };
    postMessage('ready');
  }
};
