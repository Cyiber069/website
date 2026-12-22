// Brings in Jarvis's voice files (about 1 GB) and checks each one. Run by the installers: node get.mjs <voice folder>
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import unbzip2 from 'unbzip2-stream';

const FROM = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/';
const FILES = [ // what it is, where, its fingerprint
  ['telling voices apart', 'speaker-recongition-models/wespeaker_en_voxceleb_resnet34_LM.onnx', 'ce2c5db3fb2c438f1d58de35577c951bc27ea0d41ef74968de4a480a1a59e39b'],
  ['how he talks', 'https://huggingface.co/gradium/phonon-31m-en/resolve/a924866d9e6e2ad91fc3c797d3ef28587f021026/model.q8.gguf', 'a7d9aad2cd6dc66473f24a08bc6d2939030ef4d751ef82349361fbef3272dbae'],
  ['how he talks', 'https://huggingface.co/gradium/phonon-31m-en/resolve/a924866d9e6e2ad91fc3c797d3ef28587f021026/tokenizer.json', '691a00068fa7b989f2f3e5ae5daa2d1a5bb319f2d5360deafcfb19a8bb6e7936'],
  ['how he talks', 'https://huggingface.co/gradium/phonon-31m-en/resolve/a924866d9e6e2ad91fc3c797d3ef28587f021026/config.json', 'b5d0f88353638370d94035b7d73d7d6577c0554d78f8d7ecfd40490aae39ae85'],
  ['his voice Spencer', 'https://huggingface.co/gradium/phonon-voices/resolve/6eb682034a8b7ddf8b0cc14664975b93f1bcb403/voices/JOW0vchyswkQUMDS.safetensors', 'cc9ac1107b0ffce282374a19beb7bfa95847724e6b7afbac991b4ae4277d5e6d'],
  ['his voice Hugh', 'https://huggingface.co/gradium/phonon-voices/resolve/6eb682034a8b7ddf8b0cc14664975b93f1bcb403/voices/YyKcxPG7iIgS3jsK.safetensors', '3169d74b47a54d1eb15e4c243f56393abe9fe90c7e1c308ecf96ee67618b152a'],
  ['his voice Edwin', 'https://huggingface.co/gradium/phonon-voices/resolve/6eb682034a8b7ddf8b0cc14664975b93f1bcb403/voices/zUCxzrOrugTSis03.safetensors', 'ff1d0735b8b45710462b1d1f846da040f970c6eb62c7c2f36dbfb8e5bde74f1e'],
  ['his voice Reuben', 'https://huggingface.co/gradium/phonon-voices/resolve/6eb682034a8b7ddf8b0cc14664975b93f1bcb403/voices/CF0NgaMwHMMrHZn0.safetensors', 'dc537478eaadc1a5257fcda2e3501ab81e14c111a5d95a5838f350db2afd0f1a'],
  ['your voice, for when you ask for it', 'tts-models/sherpa-onnx-pocket-tts-int8-2026-01-26.tar.bz2', 'f4da7c7bd465f7b91e89191487fe90504396a51d6f0bcf94d0787633e2657293'],
  ['seeing your hands', 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1'],
  ['hearing', 'asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2', '6fc4426b54aa549a0019b8a75b8dea59164e71790a37ac56a045ad57f915f714'],
  ['knowing when somebody speaks', 'asr-models/silero_vad.onnx', '9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6'], // last: Jarvis takes the voice files as complete when this one is there
];

const dir = process.argv[2]; mkdirSync(dir, { recursive: true });
for (const [what, path, want] of FILES.filter(([, p]) => !process.env.ONLY || p.includes(process.env.ONLY))) {
  const name = path.split('/').pop(), file = join(dir, name), packed = name.endsWith('.tar.bz2'), done = join(dir, `${name}.ok`);
  if (existsSync(done)) continue;
  for (let go = 1; ; go += 1) {
    try {
      if (!existsSync(file)) {
        const part = `${file}.part`, have = existsSync(part) ? statSync(part).size : 0;
        const res = await fetch(path.startsWith('https:') ? path : FROM + path, { headers: have ? { range: `bytes=${have}-` } : {} });
        if (!res.ok) throw new Error(`the download answered ${res.status}`);
        const all = Number(res.headers.get('content-length')) + (res.status === 206 ? have : 0); let n = res.status === 206 ? have : 0, shown = 0;
        await pipeline(Readable.fromWeb(res.body), new Transform({ transform(d, _, ok) { n += d.length; if (Date.now() - shown > 500) { shown = Date.now(); process.stdout.write(`\r   ${what}: ${Math.round((n / all) * 100)}% `); } ok(null, d); } }), createWriteStream(part, { flags: res.status === 206 ? 'a' : 'w' }));
        renameSync(part, file);
      }
      const h = createHash('sha256'); await pipeline(createReadStream(file), h);
      if (h.digest('hex') !== want) { rmSync(file); throw new Error('the file came in damaged'); }
      // The laptop's own tar is fast. The one on an older Windows cannot open bz2: then in two steps.
      if (packed) {
        process.stdout.write(`\r   ${what}: unpacking `);
        try { execFileSync('tar', ['-xf', name], { cwd: dir, stdio: 'ignore' }); } catch { const tar = join(dir, 'x.tar'); await pipeline(createReadStream(file), unbzip2(), createWriteStream(tar)); execFileSync('tar', ['-xf', 'x.tar'], { cwd: dir }); rmSync(tar); }
        rmSync(file);
      }
      writeFileSync(done, want); console.log(`\r   ${what}: here   `); break;
    } catch (err) {
      if (go === 4) { console.error(`\nCould not get ${what}: ${err.message}. Check the internet and paste the line again. It goes on where it stopped.`); process.exit(1); }
      await new Promise((r) => setTimeout(r, 3000 * go));
    }
  }
}
// The voices of an older Jarvis. Nothing uses them any more, and they take half a gigabyte.
if (!process.env.ONLY) for (const old of ['kokoro-multi-lang-v1_0', 'vits-piper-en_GB-alan-medium', 'fast']) for (const f of [old, `${old}.tar.bz2.ok`]) rmSync(join(dir, f), { recursive: true, force: true });
