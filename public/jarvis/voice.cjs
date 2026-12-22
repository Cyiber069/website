// Jarvis's ears and mouth, all on this laptop: no sound ever leaves it and it costs nothing.
//   node voice.cjs ears <voice folder>    microphone in, the owner's words out. Everybody else is ignored once a voice is paired.
//   node voice.cjs mouth <voice folder>   text in, sound out.
// Two processes, so talking never makes it deaf and neither slows the window.
const { existsSync, readFileSync, renameSync, writeFileSync } = require('node:fs');
const { cpus } = require('node:os');
const { join } = require('node:path');
const sherpa = require('sherpa-onnx-node');

const [role, DIR] = process.argv.slice(2);
const threads = Math.max(2, Math.min(6, Math.floor(cpus().length / 2)));
const RATE = 16000;
const at = (...p) => join(DIR, ...p);
const send = (m) => process.send?.(m, () => {}); // the app may be closing
const save = (f, data) => { writeFileSync(`${f}.new`, data, { mode: 0o600 }); renameSync(`${f}.new`, f); };

const cos = (a, b) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return d / Math.sqrt(x * y || 1); };
const unit = (v) => { const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1; return v.map((x) => x / n); };
const join32 = (list) => { const out = new Float32Array(list.reduce((n, a) => n + a.length, 0)); let i = 0; for (const a of list) { out.set(a, i); i += a.length; } return out; };
/** How alike two voices must be. A short word says less about who said it, so it needs less. Measured: the same person 0.57 and up, others 0.36 and down. */
const enough = (secs) => (secs >= 1.5 ? 0.45 : secs >= 0.9 ? 0.4 : 0.34);

function ears() {
  const P = 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8';
  const rec = new sherpa.OfflineRecognizer({ featConfig: { sampleRate: RATE, featureDim: 80 }, modelConfig: { transducer: { encoder: at(P, 'encoder.int8.onnx'), decoder: at(P, 'decoder.int8.onnx'), joiner: at(P, 'joiner.int8.onnx') }, tokens: at(P, 'tokens.txt'), numThreads: threads, provider: 'cpu', modelType: 'nemo_transducer' } });
  const int16 = (s) => { const b = Buffer.from(s, 'base64'), f = new Float32Array(b.length >> 1); for (let i = 0; i < f.length; i++) f[i] = b.readInt16LE(i * 2) / 32768; return f; };
  const ear = () => new sherpa.Vad({ sileroVad: { model: at('silero_vad.onnx'), threshold: 0.5, minSpeechDuration: 0.2, minSilenceDuration: 0.4, maxSpeechDuration: 25, windowSize: 512 }, sampleRate: RATE, numThreads: 1, provider: 'cpu' }, 40);
  const vad = ear();
  const ex = new sherpa.SpeakerEmbeddingExtractor({ model: at('wespeaker_en_voxceleb_resnet34_LM.onnx'), numThreads: 2, provider: 'cpu' });
  const read = (samples) => { const st = rec.createStream(); st.acceptWaveform({ samples, sampleRate: RATE }); rec.decode(st); return rec.getResult(st).text.trim(); };
  const words = (samples) => read(samples) || read(join32([new Float32Array(4800), samples, new Float32Array(4800)])); // two short words can come out empty without some quiet around them
  const print = (samples) => { const st = ex.createStream(); st.acceptWaveform({ samples, sampleRate: RATE }); st.inputFinished(); return ex.isReady(st) ? unit([...ex.compute(st, false)]) : null; };

  let me = existsSync(at('me.json')) ? JSON.parse(readFileSync(at('me.json'), 'utf8')) : null; // the owner's voice print
  let awake = false, pairing = null, rest = new Float32Array(0), live = [], liveAt = 0, liveOwner = null, was = false, learned = 0, turn = [], turnAt = 0;

  function pair(samples) {
    const secs = samples.length / RATE, v = secs >= 1.2 && print(samples);
    if (!v) return;
    // Somebody else joining in while the owner reads must not end up in the print.
    if (pairing.length && cos(v, pairing[0].v) < 0.4) return send({ type: 'pairing', secs: pairing.reduce((s, x) => s + x.secs, 0), problem: 'That sounded different. Read it again by yourself.' });
    pairing.push({ v, secs, samples });
    const all = pairing.reduce((s, x) => s + x.secs, 0);
    if (all < 14 || pairing.length < 3) return send({ type: 'pairing', secs: all });
    me = unit(pairing[0].v.map((_, i) => pairing.reduce((s, x) => s + x.v[i] * x.secs, 0)));
    save(at('me.json'), JSON.stringify(me));
    sherpa.writeWave(at('me.wav'), { samples: join32(pairing.map((x) => x.samples)).slice(0, RATE * 12), sampleRate: RATE });
    pairing = null; send({ type: 'paired' });
  }

  function heard(samples) {
    const secs = samples.length / RATE;
    if (pairing) return pair(samples);
    let like = 1, said;
    if (me) {
      const v = print(samples); like = v ? cos(v, me) : 0;
      if (like < enough(secs)) {
        // "No" and "stop" are too short to be sure of. Obeying one that was not the owner's does no harm.
        if (secs < 0.9 && like > 0.2 && /^(?:no|nope|stop|wait|cancel)\W*$/i.test(said = words(samples))) return send({ type: 'heard', text: /^no/i.test(said) ? 'No.' : 'Stop.', like, secs });
        return send({ type: 'stranger', like, secs });
      }
      // Learns how the owner sounds on a tired morning or another microphone, only from what is clearly them.
      if (like > 0.65 && secs > 2) { me = unit(me.map((x, i) => x * 0.96 + v[i] * 0.04)); if (++learned % 20 === 0) save(at('me.json'), JSON.stringify(me)); }
    }
    // A pause cuts a sentence in two, and half a sentence is heard wrong ("use the" becomes "use them"). So as long as the owner
    // is not done, everything since they began is written down again as one piece.
    const whole = turn.length > 0 && Date.now() - turnAt < 9000 && turn.reduce((n, x) => n + x.length, 0) + samples.length < RATE * 22;
    turn = whole ? [...turn, new Float32Array(RATE * 0.25), samples] : [samples]; turnAt = Date.now();
    const text = words(whole ? join32(turn) : samples);
    if (!awake) turn = [samples];
    if (text) send({ type: 'heard', text, whole, like, secs });
  }

  function listen(chunk) {
    const x = new Float32Array(rest.length + chunk.length); x.set(rest); x.set(chunk, rest.length);
    let i = 0;
    for (; i + 512 <= x.length; i += 512) vad.acceptWaveform(x.slice(i, i + 512));
    rest = x.slice(i);
    const on = vad.isDetected();
    if (on && !was) { live = live.slice(-4); liveOwner = null; send({ type: 'sound', on: true }); }
    if (!on && was) send({ type: 'sound', on: false });
    was = on;
    live.push(chunk); if (!on && live.length > 5) live = live.slice(-5);
    // The words while they are still being said, only in a conversation and only for the owner.
    if (on && awake && !pairing && Date.now() - liveAt > 600) {
      const s = join32(live);
      if (s.length > RATE) {
        if (liveOwner === null && me) { const v = print(s); liveOwner = Boolean(v) && cos(v, me) >= enough(s.length / RATE); }
        if (liveOwner !== false) { const text = words(s); if (text) send({ type: 'hearing', text }); }
        liveAt = Date.now();
      }
    }
    while (!vad.isEmpty()) { const s = vad.front(false).samples; vad.pop(); live = []; heard(s); }
  }

  process.on('message', (m) => {
    if (m.file) { const x = int16(m.audio), v = ear(), out = []; for (let i = 0; i + 512 <= x.length; i += 512) { v.acceptWaveform(x.subarray(i, i + 512)); while (!v.isEmpty()) { out.push(words(v.front(false).samples)); v.pop(); } } v.flush(); while (!v.isEmpty()) { out.push(words(v.front(false).samples)); v.pop(); } return send({ type: 'file', id: m.file, text: out.filter(Boolean).join(' ') }); }
    if (m.audio) { listen(int16(m.audio)); }
    if ('awake' in m) awake = m.awake;
    if (m.over) turn = [];
    if ('pair' in m) { pairing = m.pair ? [] : null; vad.reset(); live = []; }
  });
  send({ type: 'ready', paired: Boolean(me) });
}

function mouth() {
  const cfg = (model) => ({ model: { ...model, numThreads: threads, provider: 'cpu' }, maxNumSentences: 1 });
  const A = 'vits-piper-en_GB-alan-medium', K = 'kokoro-multi-lang-v1_0', M = 'sherpa-onnx-pocket-tts-int8-2026-01-26';
  const alan = new sherpa.OfflineTts(cfg({ vits: { model: at(A, 'en_GB-alan-medium.onnx'), tokens: at(A, 'tokens.txt'), dataDir: at(A, 'espeak-ng-data') } }));
  let better = null, mine = null, queue = [];
  // Free British voices. deep: played a little lower and slower, which makes him calm and grown up.
  const VOICES = { jarvis: { sid: 26, deep: 0.89 }, daniel: { sid: 24, deep: 0.95 }, lewis: { sid: 27, deep: 1 }, fable: { sid: 25, deep: 0.95 } };
  let who = 'jarvis';
  const plain = (tts, sid) => (text) => tts.generate({ text, sid, speed: 1.06, enableExternalBuffer: false });
  const kokoro = (text) => { const v = VOICES[who], a = better.generate({ text, sid: v.sid, speed: 1.04 / v.deep, enableExternalBuffer: false }); return { samples: a.samples, sampleRate: Math.round(a.sampleRate * v.deep) }; };
  let voice = plain(alan, 0);

  // The good voices need some speed, measured on the laptop itself: Alan is only for a laptop that cannot keep up.
  function pickVoice() {
    if (!existsSync(at(K, 'model.onnx'))) return;
    better = new sherpa.OfflineTts(cfg({ kokoro: { model: at(K, 'model.onnx'), voices: at(K, 'voices.bin'), tokens: at(K, 'tokens.txt'), dataDir: at(K, 'espeak-ng-data'), lexicon: at(K, 'lexicon-gb-en.txt'), lang: 'en' } }));
    kokoro('Warming up.');
    if (existsSync(at('fast'))) { voice = kokoro; return send({ type: 'good', good: true }); }
    measure(3);
  }
  /** Everything starts at the same moment, so the first look can be too slow for no reason: he looks again when it is quiet. */
  function measure(tries, later = 0) {
    for (let i = 0; i < tries; i++) {
      const t = Date.now(), a = kokoro('Morning. Two customers need you.');
      if ((Date.now() - t) / 1000 / (a.samples.length / a.sampleRate) <= 0.95) { save(at('fast'), ''); voice = kokoro; return send({ type: 'good', good: true }); }
    }
    send({ type: 'good', good: false });
    if (later < 6) setTimeout(() => measure(going ? 0 : 1, going ? later : later + 1), 40_000);
  }

  /** The owner's own voice, from what they read when they paired it. */
  function own(text) {
    if (!existsSync(at('me.wav'))) throw new Error('Pair your voice first.');
    mine ??= new sherpa.OfflineTts(cfg({ pocket: { lmFlow: at(M, 'lm_flow.int8.onnx'), lmMain: at(M, 'lm_main.int8.onnx'), encoder: at(M, 'encoder.onnx'), decoder: at(M, 'decoder.int8.onnx'), textConditioner: at(M, 'text_conditioner.onnx'), vocabJson: at(M, 'vocab.json'), tokenScoresJson: at(M, 'token_scores.json'), voiceEmbeddingCacheCapacity: 2 } }));
    const ref = sherpa.readWave(at('me.wav'), false);
    return mine.generate({ text, sid: 0, speed: 1, enableExternalBuffer: false, generationConfig: new sherpa.GenerationConfig({ speed: 1, referenceAudio: ref.samples, referenceSampleRate: ref.sampleRate, numSteps: 4, extra: { max_reference_audio_len: 12 } }) });
  }

  let going = false;
  function next() {
    const j = queue.shift();
    if (!j) { going = false; return; }
    going = true;
    try {
      const a = j.mine && !j.plain ? own(j.text) : voice(j.text);
      const pcm = Buffer.alloc(a.samples.length * 2);
      for (let i = 0; i < a.samples.length; i++) pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, a.samples[i])) * 32767), i * 2);
      send({ type: 'sound', id: j.id, rate: a.sampleRate, pcm: pcm.toString('base64') });
    } catch (err) { send({ type: 'sound', id: j.id, error: err.message }); }
    setImmediate(next); // lets a "stop" in between two sentences
  }
  process.on('message', (m) => {
    if (VOICES[m.voice]) who = m.voice;
    if (m.hush) queue = queue.filter((j) => j.mine);
    if (m.text) { queue.push(m); if (!going) { going = true; setImmediate(next); } }
  });
  try { pickVoice(); } catch (err) { console.error('voice', err.message); }
  send({ type: 'ready' });
}

process.on('disconnect', () => process.exit(0));
if (role === 'ears') ears(); else mouth();
