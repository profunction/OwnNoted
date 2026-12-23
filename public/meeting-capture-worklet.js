class OwnNotedMeetingCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(sampleRate * 24);
    this.used = 0;
    this.recording = true;
    this.port.onmessage = () => {
      this.recording = false;
      this.flush();
      this.port.postMessage("finished");
    };
  }

  flush() {
    if (!this.used) return;
    const samples = this.used === this.buffer.length ? this.buffer : this.buffer.slice(0, this.used);
    this.port.postMessage(samples, [samples.buffer]);
    this.buffer = new Float32Array(sampleRate * 24);
    this.used = 0;
  }

  process(inputs) {
    const samples = inputs[0]?.[0];
    if (!samples || !this.recording) return this.recording;
    if (samples.length > this.buffer.length - this.used) {
      const fit = this.buffer.length - this.used;
      this.buffer.set(samples.subarray(0, fit), this.used);
      this.used += fit;
      this.flush();
      this.buffer.set(samples.subarray(fit));
      this.used = samples.length - fit;
    } else {
      this.buffer.set(samples, this.used);
      this.used += samples.length;
      if (this.used === this.buffer.length) this.flush();
    }
    return true;
  }
}

registerProcessor("ownnoted-meeting-capture", OwnNotedMeetingCapture);
