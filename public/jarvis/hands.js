// Hand control: the camera sees where the owner's hands are and that moves the sky. The pictures never leave this window.
// One hand pinched: hold and turn, a quick pinch is a click. Two hands pinched: pull apart or together to zoom.
import { FilesetResolver, HandLandmarker } from '/node_modules/@mediapipe/tasks-vision/vision_bundle.mjs';

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const span = (v) => Math.min(1, Math.max(0, (v - 0.15) / 0.7)); // the edges of the picture are hard to reach

export async function hands({ press, glide, lift, zoom, at }) {
  const video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
  const stream = video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, frameRate: 30 } });
  let seer, on = true;
  const close = () => { on = false; for (const t of stream.getTracks()) t.stop(); seer?.close(); at([]); };
  try {
    await video.play();
    const files = await FilesetResolver.forVisionTasks('/node_modules/@mediapipe/tasks-vision/wasm');
    const make = (delegate) => HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: '/hand.task', delegate }, runningMode: 'VIDEO', numHands: 2 });
    seer = await make('GPU').catch(() => make('CPU'));
  } catch (e) { close(); throw e; }
  let held = false, apart = 0, last = -1, spot = null, start = 0, lost = 0;
  const pinched = [false, false];
  (function look() {
    if (!on) return;
    setTimeout(look, 30);
    if (video.currentTime === last) return; last = video.currentTime;
    const { landmarks } = seer.detectForVideo(video, performance.now());
    const seen = landmarks.map((p, i) => { const size = far(p[0], p[9]) || 1, gap = far(p[4], p[8]) / size; pinched[i] = gap < (pinched[i] ? 0.5 : 0.32); return { x: span(1 - (p[4].x + p[8].x) / 2) * innerWidth, y: span((p[4].y + p[8].y) / 2) * innerHeight, pinch: pinched[i] }; });
    if (!seen.length) { if (held && ++lost > 6) { held = false; lift(-1, -1, 0); } spot = held ? spot : null; at([]); return; }
    lost = 0;
    if (seen.length === 2 && seen[0].pinch && seen[1].pinch) {
      if (held) { held = false; lift(-1, -1, 0); }
      const d = far(seen[0], seen[1]); if (apart) zoom(Math.min(1.12, Math.max(0.89, apart / d))); apart = d; at(seen); return;
    }
    apart = 0;
    const h = seen.find((s) => s.pinch) ?? seen[0];
    spot = spot ? { x: spot.x + (h.x - spot.x) * 0.4, y: spot.y + (h.y - spot.y) * 0.4 } : { x: h.x, y: h.y };
    if (h.pinch && !held) { held = true; start = performance.now(); press(spot.x, spot.y); } else if (!h.pinch && held) { held = false; lift(spot.x, spot.y, performance.now() - start < 500 ? 45 : 0); } else glide(spot.x, spot.y);
    at([{ ...spot, pinch: h.pinch }]);
  })();
  return close;
}
