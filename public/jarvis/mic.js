// The microphone in pieces of a tenth of a second, as whole numbers. Runs beside the page so drawing never makes it skip.
registerProcessor('m', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Int16Array(1600); this.n = 0; }
  process(inputs) {
    const x = inputs[0][0];
    if (x) for (let k = 0; k < x.length; k++) {
      this.b[this.n++] = Math.max(-1, Math.min(1, x[k])) * 32767;
      if (this.n === 1600) { this.port.postMessage(this.b.buffer.slice(0)); this.n = 0; }
    }
    return true;
  }
});
