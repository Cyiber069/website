// Jarvis's ears and mouth, all on this laptop: no sound ever leaves it and it costs nothing.
//   node voice.cjs ears <voice folder>    microphone in, the owner's words out. Everybody else is ignored once a voice is paired.
//   node voice.cjs mouth <voice folder>   text in, sound out.
// Two processes, so talking never makes it deaf and neither slows the window.
const { existsSync, readFileSync, renameSync, writeFileSync } = require('node:fs');
const { cpus } = require('node:os');
const { dirname, join } = require('node:path');
const { pathToFileURL } = require('node:url');
const sherpa = require('sherpa-onnx-node');
const { called, CUT } = require('./jarvis-words.js');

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
/** In a conversation less is enough: measured on 40 people, the owner in another room or on a headset lets go of half his words with the numbers above. */
const fine = (secs) => (secs >= 1.5 ? 0.33 : secs >= 0.9 ? 0.3 : 0.26);
/** After a clear "Jarvis" this much. Neither of these two can ever approve something: that takes enough(). */
const weak = (secs) => (secs >= 0.9 ? 0.25 : 0.2);
const plain = (t) => t.toLowerCase().replace(/[.,!?]+/g, ' ').replace(/\s+/g, ' ').trim();

function ears() {
  const P = 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8';
  const rec = new sherpa.OfflineRecognizer({ featConfig: { sampleRate: RATE, featureDim: 80 }, modelConfig: { transducer: { encoder: at(P, 'encoder.int8.onnx'), decoder: at(P, 'decoder.int8.onnx'), joiner: at(P, 'joiner.int8.onnx') }, tokens: at(P, 'tokens.txt'), numThreads: threads, provider: 'cpu', modelType: 'nemo_transducer' } });
  const int16 = (s) => { const b = Buffer.from(s, 'base64'), f = new Float32Array(b.length >> 1); for (let i = 0; i < f.length; i++) f[i] = b.readInt16LE(i * 2) / 32768; return f; };
  const ear = (o) => new sherpa.Vad({ sileroVad: { model: at('silero_vad.onnx'), threshold: 0.5, minSpeechDuration: 0.2, minSilenceDuration: 0.4, maxSpeechDuration: 25, windowSize: 512, ...o }, sampleRate: RATE, numThreads: 1, provider: 'cpu' }, 40);
  const vad = ear(), quick = ear({ threshold: 0.3, minSpeechDuration: 0.06, minSilenceDuration: 0.2 }); // quick: only notices that somebody talks while Jarvis does
  const ex = new sherpa.SpeakerEmbeddingExtractor({ model: at('wespeaker_en_voxceleb_resnet34_LM.onnx'), numThreads: 2, provider: 'cpu' });
  const read = (samples) => { const st = rec.createStream(); st.acceptWaveform({ samples, sampleRate: RATE }); rec.decode(st); return rec.getResult(st).text.trim(); };
  const words = (samples) => read(samples) || read(join32([new Float32Array(4800), samples, new Float32Array(4800)])); // two short words can come out empty without some quiet around them
  const print = (samples) => { const st = ex.createStream(); st.acceptWaveform({ samples, sampleRate: RATE }); st.inputFinished(); return ex.isReady(st) ? unit([...ex.compute(st, false)]) : null; };

  let me = existsSync(at('me.json')) ? JSON.parse(readFileSync(at('me.json'), 'utf8')) : null; // the owner's voice print
  let theirs = 0, lookAt = 0, best = 0, spent = 0, behind = 0; // theirs: until where in the sound the owner was heard in what goes on now, lookAt: when that was looked at, best: the most it sounded like them, spent: how long the last reading took, behind: until then a new sound is most likely the television again
  let awake = false, pairing = null, rest = new Float32Array(0), live = [], liveAt = 0, liveOwner = null, was = false, learned = 0, turn = [], turnAt = 0;
  let talking = false, over = false, fed = 0, clean = 0, calm = 0, other = false, now = null, began = 0, own = 0; // over: somebody talks while Jarvis does. fed: all sound so far. clean: from here on Jarvis was quiet. calm: until then other people's talk does not stop him. now: how the owner sounds in this room and on this microphone. began, own: when over began, and how often in a row it was only his own voice coming back
  /** While Jarvis talks, taking his voice out of the microphone also bends the owner's: his print falls from 0.7 to 0.2. So only what came after Jarvis went quiet says who it is. */
  const after = (samples, start) => { const n = Math.max(0, clean - start); return samples.length - n >= RATE * 0.6 ? samples.slice(n) : samples; };
  const who = (samples) => { const v = print(samples), like = v ? cos(v, me) : 0; return { v, like, near: now && v ? Math.max(like, cos(v, now)) : like }; };
  const stranger = ({ bent, ...m }) => { calm = fed + RATE * (bent ? 1 : 6); over = false; send({ type: 'stranger', ...m }); };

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

  /** waited: how long the owner has been quiet already. */
  function heard(samples, start, waited = 0.4) {
    if (pairing) return pair(samples);
    const part = after(samples, start), secs = part.length / RATE, bent = start < clean && part === samples; // bent: all of it was said while he still talked
    let like = 1, sure = true;
    if (me) {
      const w = who(part); like = w.like; sure = like >= enough(secs);
      if (!sure && (!(awake || talking) || w.near < fine(secs))) {
        const said = secs < 6 && (bent || like >= 0.2) ? words(samples) : '', name = said && called(said) !== null;
        // "No" and "stop" are too short to be sure of. Obeying one that was not the owner's does no harm.
        if (/^(?:no|nope|cancel)\W*$/i.test(said) && secs < 0.9 && like > 0.2) return send({ type: 'heard', text: 'No.', like, secs });
        if (CUT.test(plain(said)) && (bent || like > 0.2)) return send({ type: 'heard', text: 'Stop.', like, secs });
        if (!name || !(bent || like >= weak(secs))) return stranger({ like, secs, bent });
        if (bent) return send({ type: 'heard', text: 'Hey Jarvis.', like, secs }); // he goes quiet and listens, and what comes next says who it is
        if (fed >= behind) now = w.v; // called by name: from here on he follows this voice, and it cannot approve anything. Never with a television in it
      } else if (sure && secs >= 1.5 && !bent && fed >= behind) now = w.v;
      // Learns how the owner sounds on a tired morning or another microphone, only from what is clearly them.
      if (like > 0.65 && secs > 2 && fed >= behind) { me = unit(me.map((x, i) => x * 0.96 + w.v[i] * 0.04)); if (++learned % 20 === 0) save(at('me.json'), JSON.stringify(me)); }
    }
    own = 0;
    // A pause cuts a sentence in two, and half a sentence is heard wrong ("use the" becomes "use them"). So as long as the owner
    // is not done, everything since they began is written down again as one piece.
    const whole = turn.length > 0 && Date.now() - turnAt < 9000 && turn.reduce((n, x) => n + x.length, 0) + samples.length < RATE * 22;
    turn = whole ? [...turn, new Float32Array(RATE * 0.25), samples] : [samples]; turnAt = Date.now();
    const text = words(whole ? join32(turn) : samples);
    if (!awake) turn = [samples];
    send(text ? { type: 'heard', text, whole, like, sure, secs, waited } : { type: 'nothing' });
  }

  /** The owner is done but the sound goes on: what they said is taken out and understood. */
  function finish(s) {
    let start = fed - s.length; vad.flush(); while (!vad.isEmpty()) { start = vad.front(false).start; vad.pop(); }
    live = []; was = false; behind = fed + RATE * 10; send({ type: 'sound', on: false });
    const gone = fed - theirs; heard(s.slice(0, Math.max(RATE * 0.5, s.length - gone)), start, gone / RATE);
  }

  function listen(chunk) {
    const x = new Float32Array(rest.length + chunk.length); x.set(rest); x.set(chunk, rest.length);
    let i = 0;
    for (; i + 512 <= x.length; i += 512) { const w = x.slice(i, i + 512); vad.acceptWaveform(w); if (talking) quick.acceptWaveform(w); }
    rest = x.slice(i); fed += i;
    while (!quick.isEmpty()) quick.pop();
    if (talking && fed > calm && quick.isDetected() !== over) { over = !over; if (over) { began = fed; if (clean === Infinity) clean = fed + RATE * 0.35; } send({ type: 'over', on: over });
      // Gone as soon as he went quiet: that was his own voice, which the echo removal let through. The more often, the longer he does not fall for it.
      if (!over && fed - began < RATE * 0.7) calm = fed + RATE * Math.min(10, 2 * ++own); }
    const on = vad.isDetected();
    if (on && !was) { live = live.slice(-8); liveOwner = null; other = false; theirs = best = 0; if (fed > behind) send({ type: 'sound', on: true }); }
    if (!on && was) send({ type: 'sound', on: false });
    was = on;
    live.push(chunk); if (!on && live.length > 10) live = live.slice(-10);
    // A television, music or somebody else goes on after the owner is done: the sound never stops, so their voice says when it is their turn to be answered.
    if (on && me && liveOwner && !talking && !pairing && Date.now() - lookAt > 250) {
      lookAt = Date.now(); const s = join32(live);
      const { near } = who(s.slice(-RATE * 1.2)); best = Math.max(best, near);
      if (!theirs || near >= Math.max(weak(1.2), best * 0.45)) theirs = fed; else if (fed - theirs > RATE * 0.8) return finish(s);
    }
    // The words while they are still being said, only in a conversation and only for the owner. Not sure yet: looked at again, because it gets clearer.
    if (on && (awake || talking) && !pairing && Date.now() - liveAt > Math.max(liveOwner ? 600 : 300, spent * 2)) {
      const s = join32(live), part = after(s, fed + rest.length - s.length);
      if (part.length > RATE * 0.9) {
        if (!liveOwner && me) { const w = who(part.slice(-RATE * 2.5)); liveOwner = w.near >= fine(part.length / RATE); if (liveOwner && fed < behind) { behind = 0; send({ type: 'sound', on: true }); } if (!liveOwner && fed - clean > RATE * 2.2 && part.length > RATE * 2.2 && !other) { other = true; stranger({ like: w.like, live: true }); } }
        if (liveOwner !== false) {
          const from = Date.now(), text = words(s); spent = Date.now() - from; if (text) send({ type: 'hearing', text });
        }
        liveAt = Date.now();
      }
    }
    while (!vad.isEmpty()) { const { samples, start } = vad.front(false); vad.pop(); live = []; heard(samples, start); }
  }

  process.on('message', (m) => {
    if (m.file) { const x = int16(m.audio), v = ear(), out = []; for (let i = 0; i + 512 <= x.length; i += 512) { v.acceptWaveform(x.subarray(i, i + 512)); while (!v.isEmpty()) { out.push(words(v.front(false).samples)); v.pop(); } } v.flush(); while (!v.isEmpty()) { out.push(words(v.front(false).samples)); v.pop(); } return send({ type: 'file', id: m.file, text: out.filter(Boolean).join(' ') }); }
    if (m.audio) { listen(int16(m.audio)); }
    if ('awake' in m && !(awake = m.awake)) now = null;
    if ('talking' in m) { if (m.talking && !talking) quick.reset(); if (m.talking !== talking || m.talking) clean = m.talking ? Infinity : fed + RATE * 0.3; talking = m.talking; over = false; }
    if (m.over) turn = [];
    if ('pair' in m) { pairing = m.pair ? [] : null; vad.reset(); live = []; rest = new Float32Array(0); fed = clean = calm = 0; }
  });
  send({ type: 'ready', paired: Boolean(me) });
}

async function mouth() {
  const M = 'sherpa-onnx-pocket-tts-int8-2026-01-26';
  // Phonon 31M: open voices made by a computer, British, never a copy of a person. First sound after one step of 80 ms of speech.
  const VOICES = { jarvis: 'JOW0vchyswkQUMDS', hugh: 'YyKcxPG7iIgS3jsK', edwin: 'zUCxzrOrugTSis03', reuben: 'CF0NgaMwHMMrHZn0' };
  let who = 'jarvis', mine = null, queue = [], going = false, stop = false, phonon = null, now = null;
  const ready = new Map(); // a voice is read once, the first time it is used
  async function load() {
    const dir = join(dirname(require.resolve('phonon-tts/package.json')), 'wasm'), wasm = await import(pathToFileURL(join(dir, 'phonon_tts.js')).href);
    await wasm.default({ module_or_path: readFileSync(join(dir, 'phonon_tts_bg.wasm')) });
    phonon = await wasm.Model.load(readFileSync(at('model.q8.gguf')), readFileSync(at('tokenizer.json')), readFileSync(at('config.json')), 'q8', 'en', undefined, undefined, 'cpu');
    going = true; try { await say('Ready.', () => {}); } finally { going = false; } // warms him up, and what comes in meanwhile waits: two at once come out garbled
  }
  async function say(text, part) {
    if (!ready.has(who)) ready.set(who, phonon.add_voice(readFileSync(at(`${VOICES[who]}.safetensors`))));
    phonon.start_generation(ready.get(who), text, 0.3, 4242n);
    while (!stop && phonon.next_chunk() !== undefined) for (let f; !stop && (f = await phonon.generation_step());) { part(f); await new Promise(setImmediate); } // a "stop" gets in after every 80 ms of speech
    phonon.stop_generation();
  }

  /** The owner's own voice, from what they read when they paired it. */
  function own(text) {
    if (!existsSync(at('me.wav'))) throw new Error('Pair your voice first.');
    mine ??= new sherpa.OfflineTts({ model: { pocket: { lmFlow: at(M, 'lm_flow.int8.onnx'), lmMain: at(M, 'lm_main.int8.onnx'), encoder: at(M, 'encoder.onnx'), decoder: at(M, 'decoder.int8.onnx'), textConditioner: at(M, 'text_conditioner.onnx'), vocabJson: at(M, 'vocab.json'), tokenScoresJson: at(M, 'token_scores.json'), voiceEmbeddingCacheCapacity: 2 }, numThreads: threads, provider: 'cpu' }, maxNumSentences: 1 });
    const ref = sherpa.readWave(at('me.wav'), false);
    return mine.generate({ text, sid: 0, speed: 1, enableExternalBuffer: false, generationConfig: new sherpa.GenerationConfig({ speed: 1, referenceAudio: ref.samples, referenceSampleRate: ref.sampleRate, numSteps: 4, extra: { max_reference_audio_len: 12 } }) });
  }

  const pcm = (x) => { const b = Buffer.alloc(x.length * 2); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), i * 2); return b.toString('base64'); };
  async function run() {
    if (going) return;
    going = true;
    for (let j; (j = queue.shift());) {
      stop = false; now = j;
      try {
        if (j.mine && !j.plain) { const a = own(j.text); send({ type: 'sound', id: j.id, rate: a.sampleRate, pcm: pcm(a.samples) }); }
        else await say(j.text, (f) => send({ type: 'sound', id: j.id, rate: phonon.sample_rate(), pcm: pcm(f) }));
        send({ type: 'sound', id: j.id, end: true });
      } catch (err) { send({ type: 'sound', id: j.id, error: err.message }); }
    }
    going = false;
  }
  process.on('message', (m) => {
    if (VOICES[m.voice]) who = m.voice;
    if (m.hush) { queue = queue.filter((j) => j.mine); stop = !now?.mine; }
    if (m.text) { queue.push(m); if (phonon) run(); }
  });
  try { await load(); } catch (err) { console.error('voice', err.message); phonon = { start_generation() { throw err; }, add_voice: () => 0 }; }
  send({ type: 'ready' }); run();
}

process.on('disconnect', () => process.exit(0));
if (role === 'ears') ears(); else mouth();
