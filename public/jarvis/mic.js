// The microphone in pieces of a twentieth of a second, as whole numbers. Runs beside the page so drawing never makes it skip.
registerProcessor('m', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Int16Array(800); this.n = 0; this.zeros = 0; }
  process(inputs) {
    const x = inputs[0][0];
    // A dead microphone gives nothing but zeros. After ten seconds of them nothing is sent, and the page starts it again.
    if (x) this.zeros = x.some((v) => v !== 0) ? 0 : this.zeros + x.length;
    if (x) for (let k = 0; k < x.length; k++) {
      this.b[this.n++] = Math.max(-1, Math.min(1, x[k])) * 32767;
      if (this.n === 800) { if (this.zeros < 160_000) this.port.postMessage(this.b.buffer.slice(0)); this.n = 0; }
    }
    return true;
  }
});
