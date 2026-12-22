// Brings in Jarvis's voice files (about 750 MB) and checks each one. Run by the installers: node get.mjs <voice folder>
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
  ['his voice', 'tts-models/vits-piper-en_GB-alan-medium.tar.bz2', 'a48d4017da0f77668b27bed63fe6e04dd64c6397e1fadad4f460efb0ef7c9012'],
  ['his better voice, for a fast laptop', 'tts-models/kokoro-int8-en-v0_19.tar.bz2', 'c9f0dd393615805b0bab050c340834d5e684e732aec91c0e860cd30e982c08bd'],
  ['your voice, for when you ask for it', 'tts-models/sherpa-onnx-pocket-tts-int8-2026-01-26.tar.bz2', 'f4da7c7bd465f7b91e89191487fe90504396a51d6f0bcf94d0787633e2657293'],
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
        const res = await fetch(FROM + path, { headers: have ? { range: `bytes=${have}-` } : {} });
        if (!res.ok) throw new Error(`the download answered ${res.status}`);
        const all = Number(res.headers.get('content-length')) + (res.status === 206 ? have : 0); let n = res.status === 206 ? have : 0, shown = 0;
        await pipeline(Readable.fromWeb(res.body), new Transform({ transform(d, _, ok) { n += d.length; if (Date.now() - shown > 500) { shown = Date.now(); process.stdout.write(`\r   ${what}: ${Math.round((n / all) * 100)}% `); } ok(null, d); } }), createWriteStream(part, { flags: res.status === 206 ? 'a' : 'w' }));
        renameSync(part, file);
      }
      const h = createHash('sha256'); await pipeline(createReadStream(file), h);
      if (h.digest('hex') !== want) { rmSync(file); throw new Error('the file came in damaged'); }
      // Unpacked in two steps: the tar on an older Windows cannot open bz2.
      if (packed) { const tar = join(dir, 'x.tar'); await pipeline(createReadStream(file), unbzip2(), createWriteStream(tar)); execFileSync('tar', ['-xf', 'x.tar'], { cwd: dir }); rmSync(tar); rmSync(file); }
      writeFileSync(done, want); console.log(`\r   ${what}: here   `); break;
    } catch (err) {
      if (go === 4) { console.error(`\nCould not get ${what}: ${err.message}. Check the internet and paste the line again. It goes on where it stopped.`); process.exit(1); }
      await new Promise((r) => setTimeout(r, 3000 * go));
    }
  }
}
