if (location.protocol === "ownnoted:") {
  // The standalone build has no dependency on the cloud chat server.
  for (const target of ["entry", "body", "draft", "notebookBody"]) {
    const field = $(target);
    const bar = document.createElement("div");
    bar.className = "voice";
    bar.innerHTML =
      '<button type="button">录音转文字</button><button type="button">导入音频</button><input type="file" accept="audio/*" hidden><small role="status"></small>';
    if (target === "notebookBody") $("notebookWriting").before(bar);
    else (field.closest("label") || field).after(bar);
    const [record, upload, file, status] = bar.children;
    let recorder, timeout;
    function lock(active) {
      upload.disabled = active;
      record.disabled = active;
    }
    async function convert(blob, context) {
      lock(true);
      let audio;
      try {
        if (!blob || blob.size > 30e6) throw Error("请选择小于 30 MB 的音频");
        audio = new AudioContext({ sampleRate: 16000 });
        const buffer = await audio.decodeAudioData(await blob.arrayBuffer());
        if (buffer.duration > 180) throw Error("单条语音最长 3 分钟");
        const samples = buffer.getChannelData(0);
        let result = [];
        for (let i = 0; i < samples.length; i += 448000) {
          status.textContent =
            "本机转写中… " +
            Math.floor(i / 16000) +
            " 秒 / " +
            Math.ceil(buffer.duration) +
            " 秒";
          const r = await fetch("/api/voice", {
            method: "POST",
            body: samples.slice(i, i + 448000),
          });
          if (!r.ok) throw Error("转写失败，请检查离线模型");
          result.push((await r.json()).text);
        }
        const text = result.join(" ").trim();
        if (!text) throw Error("没有识别到语音，请重试");
        if (
          (target === "entry" && context !== draft()) ||
          (target === "body" && (editing !== context || !editor.open)) ||
          (target === "notebookBody" && (view !== 1 || notebookSelection !== context))
        ) {
          prompt("原来的记录已切换，请复制转写内容", text);
          return;
        }
        if (target === "notebookBody" && notebookBlockEditor) {
          notebookBlockEditor.append(noteParagraphs(text));
        } else {
          field.value += (field.value ? "\n" : "") + text;
          field.dispatchEvent(new Event("input"));
        }
        if (target === "body" && !$("title").value)
          $("title").value = text.slice(0, 24);
        status.textContent = "转写完成，请核对后保存";
      } catch (e) {
        status.textContent = e.message;
      } finally {
        lock(false);
        if (audio) await audio.close().catch(() => {});
      }
    }
    const context = () => (target === "entry" ? draft() : target === "notebookBody" ? notebookSelection : editing);
    upload.onclick = () => file.click();
    file.onchange = () => {
      if (file.files.length) convert(file.files[0], context());
      file.value = "";
    };
    record.onclick = async () => {
      if (recorder?.state === "recording") {
        recorder.stop();
        return;
      }
      const current = context();
      lock(true);
      let mic;
      try {
        if (!(await (await fetch("/api/microphone")).json()).allowed)
          throw Error();
        mic = await navigator.mediaDevices.getUserMedia({ audio: true });
        recorder = new MediaRecorder(mic);
        const parts = [];
        recorder.ondataavailable = (e) => parts.push(e.data);
        recorder.onstop = () => {
          clearTimeout(timeout);
          mic.getTracks().forEach((t) => t.stop());
          record.textContent = "录音转文字";
          convert(new Blob(parts, { type: recorder.mimeType }), current);
        };
        recorder.start();
        record.disabled = false;
        record.textContent = "停止录音";
        status.textContent = "录音中 · 最长 3 分钟";
        timeout = setTimeout(() => recorder.stop(), 178000);
      } catch {
        mic?.getTracks().forEach((t) => t.stop());
        status.textContent = windowsDesktop
          ? "请在 Windows 设置 → 隐私和安全性 → 麦克风中允许桌面应用访问麦克风"
          : "请在系统设置 → 隐私与安全性 → 麦克风中允许 OwnNoted";
        lock(false);
      }
    };
    function stop() {
      if (recorder?.state === "recording") recorder.stop();
    }
    if (target === "body") editor.addEventListener("close", stop);
    if (target === "entry")
      document
        .querySelectorAll("nav,#agents,#projects")
        .forEach((el) => el.addEventListener("click", stop, true));
  }
}
