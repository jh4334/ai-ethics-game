/**
 * 게임 소리. 파일 없이 Web Audio로 직접 합성한다(저작권 걱정 없음, 용량 0).
 * 첫 클릭 전에는 브라우저가 소리를 막으므로 unlock()을 버튼 클릭에서 부른다.
 */
export type Sfx =
  | "click"
  | "up"
  | "down"
  | "great"
  | "fail"
  | "event"
  | "tick"
  | "choose"
  | "ending"
  | "lock"
  | "heart"
  | "stamp"
  | "scan"
  | "reveal"
  | "voice";

const MUTE_KEY = "haru-mute";
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let bgmTimer: number | undefined;
let muted = false;

if (typeof window !== "undefined") {
  try {
    muted = localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    /* 무시 */
  }
}

export function isMuted() {
  return muted;
}

export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem(MUTE_KEY, m ? "1" : "0");
  } catch {
    /* 무시 */
  }
  if (master) master.gain.value = m ? 0 : 0.6;
}

export function unlock() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", vol = 0.25) {
  if (!ctx || !master) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = ctx.currentTime + start;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** 낮게 떨어지는 쿵 소리(심장, 도장) */
function thump(start: number, from: number, to: number, dur: number, vol: number) {
  if (!ctx || !master) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime + start;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const N = (semi: number) => 440 * 2 ** ((semi - 9) / 12); // C4 기준 반음

export function sfx(kind: Sfx) {
  unlock();
  if (!ctx || muted) return;
  switch (kind) {
    case "click":
      tone(N(24), 0, 0.06, "triangle", 0.15);
      break;
    case "up":
      [12, 16, 19].forEach((s, i) => tone(N(s + 12), i * 0.06, 0.18, "triangle", 0.18));
      break;
    case "down":
      [7, 3, 0].forEach((s, i) => tone(N(s + 12), i * 0.08, 0.2, "sine", 0.18));
      break;
    case "great":
      [12, 16, 19, 24, 28].forEach((s, i) => tone(N(s + 12), i * 0.07, 0.3, "triangle", 0.2));
      break;
    case "fail":
      tone(N(5), 0, 0.25, "sawtooth", 0.08);
      tone(N(4), 0.2, 0.35, "sawtooth", 0.08);
      break;
    case "event":
      tone(N(-12), 0, 0.6, "sawtooth", 0.12);
      tone(N(1), 0.05, 0.5, "square", 0.06);
      tone(N(7), 0.3, 0.5, "square", 0.06);
      break;
    case "tick":
      tone(N(31), 0, 0.03, "square", 0.08);
      break;
    case "choose":
      tone(N(19), 0, 0.12, "triangle", 0.2);
      tone(N(24), 0.08, 0.25, "triangle", 0.2);
      break;
    case "lock":
      tone(N(2), 0, 0.12, "square", 0.08);
      break;
    case "heart":
      thump(0, 110, 48, 0.16, 0.7);
      thump(0.17, 90, 42, 0.18, 0.45);
      break;
    case "stamp":
      thump(0, 190, 38, 0.34, 1);
      tone(N(-5), 0, 0.07, "square", 0.22);
      break;
    case "scan":
      [0, 1, 2, 3].forEach((i) => tone(N(26 + (i % 2) * 5), i * 0.12, 0.06, "sine", 0.07));
      break;
    case "reveal":
      [0, 7, 12, 16, 19].forEach((s, i) => tone(N(s), i * 0.11, 1.6, "sine", 0.14));
      break;
    case "voice": // 또박또박한 가짜 목소리
      [0, 0, 3, 2, 5, 3, 0, -2].forEach((s, i) => {
        tone(N(s), i * 0.3, 0.24, "sawtooth", 0.09);
        tone(N(s + 19), i * 0.3, 0.2, "square", 0.02);
      });
      break;
    case "ending":
      [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(N(s + 12), i * 0.12, 0.8, "sine", 0.16));
      break;
  }
}

/** 오르골풍 배경음악: 펜타토닉 아르페지오를 천천히 반복한다. mode에 따라 분위기를 바꾼다. */
export function bgm(mode: "calm" | "tense" | "off") {
  if (typeof window === "undefined") return;
  window.clearInterval(bgmTimer);
  bgmTimer = undefined;
  if (mode === "off") return;
  unlock();
  const calm = [0, 4, 7, 9, 12, 9, 7, 4, 2, 7, 9, 12, 14, 12, 9, 7];
  const tense = [0, 1, 7, 6, 0, 3, 7, 6, -1, 1, 6, 5, 0, 1, 7, 8];
  const seq = mode === "calm" ? calm : tense;
  const step = mode === "calm" ? 420 : 300;
  let i = 0;
  bgmTimer = window.setInterval(() => {
    if (muted || !ctx) return;
    const s = seq[i % seq.length] ?? 0;
    tone(N(s + 12), 0, mode === "calm" ? 0.9 : 0.4, "sine", mode === "calm" ? 0.05 : 0.04);
    if (i % 4 === 0) tone(N(s - 12), 0, 1.2, "triangle", 0.035);
    i++;
  }, step);
}
