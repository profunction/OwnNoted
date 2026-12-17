let voiceWorker, voiceQueue = Promise.resolve();
function transcribe(samples) {
  const job = voiceQueue.then(() => new Promise((resolve, reject) => {
    const timer = setTimeout(fail, 180000);
    function fail() {
      clearTimeout(timer);
      voiceWorker?.terminate();
      voiceWorker = null;
      reject(Error('转写失败，请检查 Whisper.js 是否与网页放在一起，并使用最新版 Chrome'));
    }
    function start() {
      try {
        if (!voiceWorker) {
          const url = URL.createObjectURL(new Blob(window.whisperParts, {type:'text/javascript'}));
          voiceWorker = new Worker(url);
          voiceWorker.onmessage = () => {
            URL.revokeObjectURL(url);
            send();
          };
        } else send();
        voiceWorker.onerror = fail;
      } catch { fail(); }
    }
    function send() {
      voiceWorker.onmessage = ({data}) => {
        clearTimeout(timer);
        resolve(data);
      };
      voiceWorker.postMessage(samples, [samples.buffer]);
    }
    if (window.whisperParts) start();
    else {
      const script = document.createElement('script');
      script.src = './Whisper.js';
      script.onload = start;
      script.onerror = fail;
      document.head.append(script);
    }
  }));
  voiceQueue = job.catch(() => {});
  return job;
}
