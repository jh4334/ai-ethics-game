import { center, ground, hash, houses, KEEPER_POS, lamps, MH, MW, NPCS, TILE, trees } from "./map";
import type { House, Pt } from "./map";
import type { Choice, NpcId } from "./story";

type Ctx = CanvasRenderingContext2D;
type Hat = "bell" | "leaf" | "button" | "hood" | "note" | "bread" | "acorn";
interface Look {
  hat: Hat;
  hatC: string;
  hatD: string;
  coat: string;
  coatD: string;
  small?: boolean;
}

const INK = "#241f3a";
const SKIN = "#f5d3b0";
const SHADOW = "rgba(20,16,45,.35)";
const LOOKS: Record<NpcId | "player", Look> = {
  player: { hat: "bell", hatC: "#f2c14e", hatD: "#c98f2c", coat: "#3f8f8b", coatD: "#2b6670" },
  hansol: { hat: "leaf", hatC: "#6fa35a", hatD: "#4a7a4a", coat: "#a65d4e", coatD: "#7c4145" },
  danchu: { hat: "button", hatC: "#d58fae", hatD: "#a9658a", coat: "#7768a8", coatD: "#574b85" },
  gureum: { hat: "hood", hatC: "#dfe6f2", hatD: "#a5b1cc", coat: "#5a6f95", coatD: "#40527a" },
  duru: { hat: "note", hatC: "#4b5fa8", hatD: "#34437e", coat: "#e0a04a", coatD: "#b4763a" },
  nuruk: { hat: "bread", hatC: "#e8b878", hatD: "#bb8347", coat: "#f0ece0", coatD: "#c4bcb6" },
  bori: {
    hat: "acorn",
    hatC: "#a9743f",
    hatD: "#7d5232",
    coat: "#e57f6a",
    coatD: "#b95a56",
    small: true,
  },
};

const px = (c: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};

export type Dir = "up" | "down" | "left" | "right";

/** 모자: 실루엣만 봐도 누구인지 알 수 있게 */
function hat(c: Ctx, L: Look, x: number, y: number) {
  const h = L.hatC;
  const d = L.hatD;
  px(c, INK, x - 7, y + 1, 14, 3);
  px(c, h, x - 6, y + 2, 12, 1);
  px(c, INK, x - 5, y - 3, 10, 5);
  px(c, h, x - 4, y - 2, 8, 4);
  px(c, d, x + 1, y - 2, 3, 4);
  switch (L.hat) {
    case "bell":
      px(c, INK, x - 3, y - 6, 6, 3);
      px(c, h, x - 2, y - 5, 4, 3);
      px(c, "#fff0b0", x - 3, y - 1, 1, 2);
      px(c, INK, x - 1, y - 8, 2, 2);
      break;
    case "leaf":
      px(c, INK, x - 1, y - 8, 7, 5);
      px(c, "#8fc46c", x, y - 7, 5, 3);
      px(c, d, x, y - 5, 4, 1);
      break;
    case "button":
      px(c, INK, x - 8, y - 1, 16, 4);
      px(c, h, x - 7, y, 14, 2);
      px(c, "#ffffff", x - 2, y, 1, 1);
      px(c, "#ffffff", x + 1, y, 1, 1);
      break;
    case "hood":
      px(c, INK, x - 7, y - 2, 14, 5);
      px(c, h, x - 6, y - 1, 12, 3);
      px(c, INK, x - 3, y - 6, 8, 4);
      px(c, h, x - 2, y - 5, 6, 4);
      px(c, "#ffffff", x - 5, y - 1, 3, 1);
      break;
    case "note":
      px(c, INK, x + 3, y - 9, 2, 8);
      px(c, "#f7d774", x + 4, y - 9, 4, 2);
      px(c, "#f7d774", x + 3, y - 4, 1, 2);
      break;
    case "bread":
      px(c, INK, x - 7, y - 5, 14, 6);
      px(c, h, x - 6, y - 4, 12, 4);
      for (const o of [-4, 0, 4]) px(c, d, x + o, y - 4, 1, 3);
      break;
    case "acorn":
      px(c, INK, x - 1, y - 5, 2, 3);
      px(c, d, x - 3, y, 1, 1);
      px(c, d, x, y - 1, 1, 1);
  }
}

/** (x, y) = 발 가운데. step: 0 서 있음, 1·2 걷는 두 동작 */
function person(
  c: Ctx,
  who: NpcId | "player",
  px0: number,
  py0: number,
  dir: Dir,
  step: number,
  t: number,
) {
  const L = LOOKS[who];
  const x = Math.round(px0);
  const y = Math.round(py0);
  const s = L.small ? 2 : 0;
  const bob = step ? step - 1 : Math.sin(t * 2 + x) > 0.6 ? 1 : 0;
  const side = dir === "left" ? -2 : dir === "right" ? 2 : 0;
  px(c, SHADOW, x - 6, y - 1, 12, 3);
  px(c, INK, x - 4, y - 2 - (step === 1 ? 1 : 0), 3, 2);
  px(c, INK, x + 1, y - 2 - (step === 2 ? 1 : 0), 3, 2);
  const by = y - 10 + s;
  px(c, INK, x - 6, by, 12, 9 - s);
  px(c, L.coat, x - 5, by, 10, 8 - s);
  px(c, L.coatD, x + 2, by, 3, 8 - s);
  px(c, L.coatD, x - 5, y - 3, 10, 1);
  if (dir !== "up") px(c, "#fff3d6", x - 1 + side, by + 3, 2, 2);
  const hy = by - 9 + bob;
  px(c, INK, x - 6, hy + 1, 12, 9);
  px(c, INK, x - 5, hy, 10, 11);
  px(c, SKIN, x - 5, hy + 2, 10, 7);
  px(c, "#dcae92", x - 4, hy + 9, 8, 1);
  if (dir === "up") px(c, L.hatD, x - 5, hy + 2, 10, 6);
  else {
    const blink = Math.sin(t * 1.3 + x * 7) > 0.985;
    for (const ex of [-3, 2]) px(c, INK, x + ex + side, hy + (blink ? 6 : 5), 1, blink ? 1 : 3);
    px(c, "#ec9c8c", x - 4 + side / 2, hy + 8, 1, 1);
    px(c, "#ec9c8c", x + 3 + side / 2, hy + 8, 1, 1);
  }
  hat(c, L, x, hy);
}

function tree(c: Ctx, p: Pt) {
  const { x, y } = center(p);
  const v = hash(p.x, p.y);
  const big = v > 0.45 ? 4 : 0;
  const [dark, mid, light] =
    v > 0.7
      ? (["#2c5a58", "#3b7467", "#5a9474"] as const)
      : (["#274f5a", "#336a68", "#4f8a74"] as const);
  px(c, SHADOW, x - 8, y + 3, 16, 4);
  px(c, INK, x - 3, y - 4, 6, 10);
  px(c, "#6d4a4a", x - 2, y - 4, 3, 9);
  for (let i = 0; i < 3; i++) {
    const w = 20 - i * 6 + big;
    const ty = y - 10 - i * 8;
    px(c, INK, x - w / 2 - 1, ty, w + 2, 9);
    px(c, INK, x - w / 2 + 1, ty - 2, w - 2, 12);
    px(c, dark, x - w / 2, ty, w, 8);
    px(c, mid, x - w / 2 + 1, ty - 1, w - 5, 6);
    px(c, light, x - w / 2 + 2, ty - 1, w / 2 - 2, 2);
  }
}

function house(c: Ctx, h: House, warm: boolean) {
  const x = h.x * TILE;
  const base = (h.y + 1) * TILE;
  const w = h.w * TILE;
  px(c, SHADOW, x - 2, base - 2, w + 4, 5);
  px(c, INK, x + 1, base - 31, w - 2, 31);
  px(c, "#e9d7b7", x + 2, base - 30, w - 4, 29);
  px(c, "#c9ae98", x + 2, base - 30, w - 4, 5);
  for (let i = 0; i < w - 12; i += 12)
    px(c, "#d7c0a2", x + 5 + i, base - 8 - ((i / 12) % 2) * 9, 6, 1);
  for (const bx of [x + 2, x + w - 5]) px(c, "#7c5550", bx, base - 30, 3, 29);
  const door = x + 18;
  px(c, INK, door - 1, base - 20, 14, 20);
  px(c, "#845a4c", door, base - 19, 12, 19);
  px(c, "#a3735a", door + 1, base - 18, 4, 18);
  px(c, "#f2c14e", door + 9, base - 10, 2, 2);
  const win = x + w - 25;
  px(c, INK, win - 1, base - 22, 16, 13);
  px(c, warm ? "#ffd77c" : "#8fb8cf", win, base - 21, 14, 11);
  px(c, INK, win + 6, base - 21, 1, 11);
  px(c, INK, win, base - 16, 14, 1);
  px(c, "#7c5550", win - 2, base - 9, 18, 2);
  px(c, INK, x + w - 20, base - 72, 9, 20);
  px(c, "#a98f8d", x + w - 19, base - 71, 7, 18);
  for (let r = 0; r < 6; r++) {
    const inset = r * 3;
    const ry = base - 34 - r * 5;
    px(c, INK, x - 5 + inset, ry - 1, w + 10 - inset * 2, 7);
    px(c, r % 2 ? h.roof : h.roofDark, x - 4 + inset, ry, w + 8 - inset * 2, 5);
    for (let i = (r % 2) * 5; i < w + 4 - inset * 2; i += 10)
      px(c, r % 2 ? h.roofDark : h.roof, x - 2 + inset + i, ry, 1, 4);
  }
  if (h.sign) {
    px(c, INK, x + 14, base - 35, 20, 12);
    px(c, "#f7e7c4", x + 15, base - 34, 18, 10);
    px(c, "#bb8347", x + 18, base - 31, 12, 4);
    px(c, "#e8b878", x + 19, base - 32, 10, 3);
  }
}

/** closed 감은 눈, null 아직 정하지 않음(반쯤 뜬 눈), 그 밖에는 동그란 눈 */
function eye(c: Ctx, x: number, y: number, r: number, mode: Choice | null, look: number) {
  const lid = "#7a4b2c";
  if (mode === "closed") {
    px(c, lid, x - r + 1, y, r * 2 - 2, 1);
    px(c, lid, x - r, y - 1);
    px(c, lid, x + r - 1, y - 1);
    return;
  }
  px(c, "#fffbe8", x - r, y - r + 1, r * 2, r * 2 - 2);
  px(c, "#fffbe8", x - r + 1, y - r, r * 2 - 2, r * 2);
  px(c, INK, x - 1 + look, y - 1, 2, r > 3 ? 4 : 2);
  if (!mode) {
    px(c, "#e8a93f", x - r, y - r, r * 2, r - 2);
    px(c, lid, x - r + 1, y - 2, r * 2 - 2, 1);
  }
}

type Letter = "neat" | "wobbly" | null;
/** 2장: 깜박이 쓰면 모든 등불에 반듯한 편지가, 각자 쓰면 몇 곳에만 삐뚤한 편지가 걸린다 */
const letterOn = (mode: Choice | null, i: number): Letter =>
  mode === "write" ? "neat" : mode === "self" && i % 2 === 0 ? "wobbly" : null;

function lamp(c: Ctx, p: Pt, mode: Choice | null, look: number, letter: Letter) {
  const { x, y } = center(p);
  px(c, SHADOW, x - 5, y + 2, 10, 3);
  px(c, INK, x - 2, y - 20, 4, 24);
  px(c, "#6b6288", x - 1, y - 20, 1, 23);
  px(c, INK, x - 4, y + 1, 8, 3);
  px(c, INK, x - 6, y - 33, 12, 14);
  px(c, "#ffd066", x - 5, y - 32, 10, 12);
  px(c, "#ffe9a6", x - 4, y - 31, 3, 9);
  px(c, INK, x - 7, y - 35, 14, 3);
  px(c, INK, x - 3, y - 38, 6, 3);
  eye(c, x, y - 26, 3, mode, look);
  if (!letter) return;
  px(c, INK, x + 3, y - 16, 9, 8);
  px(c, "#fff8e0", x + 4, y - 15, 7, 6);
  if (letter === "neat") {
    px(c, "#8a82a6", x + 5, y - 14, 5, 1);
    px(c, "#8a82a6", x + 5, y - 12, 5, 1);
  } else {
    px(c, "#8a82a6", x + 5, y - 14, 3, 1);
    px(c, "#8a82a6", x + 7, y - 13, 2, 1);
    px(c, "#8a82a6", x + 6, y - 11, 4, 1);
  }
}

const KEEPER_X = (KEEPER_POS.x + 1) * TILE;
const KEEPER_Y = KEEPER_POS.y * TILE;

function keeper(c: Ctx, mode: Choice | null, look: number, t: number) {
  const x = KEEPER_X;
  const y = KEEPER_Y + 14;
  px(c, SHADOW, x - 18, y - 4, 36, 8);
  px(c, INK, x - 16, y - 10, 32, 12);
  px(c, "#8a82a6", x - 15, y - 9, 30, 10);
  px(c, "#b3abc7", x - 15, y - 9, 30, 2);
  px(c, "#6a6289", x - 15, y - 3, 30, 1);
  px(c, INK, x - 6, y - 36, 12, 28);
  px(c, "#6b6288", x - 5, y - 36, 10, 27);
  px(c, "#8f86ab", x - 4, y - 36, 2, 27);
  const ty = y - 66 + Math.round(Math.sin(t * 1.5));
  px(c, INK, x - 15, ty, 30, 32);
  px(c, INK, x - 17, ty + 4, 34, 24);
  px(c, "#f5b84c", x - 14, ty + 1, 28, 30);
  px(c, "#f5b84c", x - 16, ty + 5, 32, 22);
  px(c, "#ffd980", x - 13, ty + 3, 22, 22);
  px(c, "#fff0b8", x - 11, ty + 4, 6, 3);
  eye(c, x - 6, ty + 14, 4, mode, look);
  eye(c, x + 6, ty + 14, 4, mode, look);
  px(c, "#7a4b2c", x - 3, ty + 21, 1, 1);
  px(c, "#7a4b2c", x - 2, ty + 22, 4, 1);
  px(c, "#7a4b2c", x + 2, ty + 21, 1, 1);
  px(c, "#f29a5c", x - 13, ty + 20, 4, 2);
  px(c, "#f29a5c", x + 9, ty + 20, 4, 2);
  px(c, INK, x - 19, ty - 4, 38, 5);
  px(c, "#5a5180", x - 18, ty - 3, 36, 3);
  px(c, INK, x - 12, ty - 10, 24, 6);
  px(c, "#6b6288", x - 11, ty - 9, 22, 5);
  px(c, INK, x - 2, ty - 15, 4, 5);
  px(c, "#f2c14e", x - 1, ty - 14, 2, 3);
}

const PETALS = ["#f7e7c4", "#f2a7b5", "#f2c14e", "#b7a5e0"];

function groundTile(c: Ctx, x: number, y: number) {
  const g = ground[y]?.[x];
  const X = x * TILE;
  const Y = y * TILE;
  const at = (xx: number, yy: number) => ground[yy]?.[xx] ?? "grass";
  const pathy = (xx: number, yy: number) => ["path", "stone", "stairs"].includes(at(xx, yy));
  const r = (n: number, i: number) => Math.floor(hash(x * 3 + i * 17, y * 5 + i) * n);

  px(c, "#5d9a78", X, Y, 16, 16);
  for (let i = 0; i < 5; i++)
    px(c, i % 2 ? "#6eab83" : "#4f8a70", X + r(14, i), Y + r(15, i + 7), 2, 1);
  if (g === "flower" || (g === "grass" && hash(x + 3, y) > 0.8)) {
    const fx = X + 3 + r(9, 20);
    const fy = Y + 3 + r(9, 21);
    if (hash(x, y + 2) > 0.35) {
      px(c, PETALS[r(PETALS.length, 22)] ?? INK, fx - 1, fy, 3, 1);
      px(c, "#fff8e0", fx, fy - 1, 1, 3);
    } else {
      px(c, "#3f7a66", fx, fy - 2, 1, 4);
      px(c, "#3f7a66", fx + 2, fy - 1, 1, 3);
    }
  }
  if (g === "path" || g === "stairs") {
    px(c, "#cdb38c", X, Y, 16, 16);
    for (let i = 0; i < 5; i++)
      px(c, i % 2 ? "#dcc6a0" : "#b99c7c", X + r(13, i), Y + r(15, i + 9), 3, 1);
    // 풀과 만나는 길가는 들쭉날쭉하게
    for (let i = 0; i < 16; i += 2) {
      const j = hash(x * 16 + i, y) > 0.5 ? 3 : 1;
      if (!pathy(x, y - 1)) px(c, "#4f8a70", X + i, Y, 2, j);
      if (!pathy(x, y + 1)) px(c, "#4f8a70", X + i, Y + 16 - j, 2, j);
      if (!pathy(x - 1, y)) px(c, "#4f8a70", X, Y + i, j, 2);
      if (!pathy(x + 1, y)) px(c, "#4f8a70", X + 16 - j, Y + i, j, 2);
    }
  }
  if (g === "stairs")
    for (let i = 0; i < 16; i += 4) {
      px(c, "#e5d8bd", X, Y + i, 16, 2);
      px(c, "#8c7772", X, Y + i + 3, 16, 1);
    }
  if (g === "stone") {
    const o = y % 2 ? 5 : 0;
    px(c, "#8f89a0", X, Y, 16, 16);
    px(c, "#aaa4b8", X + 1, Y + 1, 6 + o, 6);
    px(c, "#b8b2c2", X + 8 + o, Y + 1, 7 - o, 6);
    px(c, "#b1abbd", X + 1, Y + 9, 9 - o, 6);
    px(c, "#a59fb4", X + 11 - o, Y + 9, 4 + o, 6);
  }
  if (g === "water") {
    px(c, "#3d6f9e", X, Y, 16, 16);
    px(c, "#5287b3", X + r(8, 1), Y + 5, 6, 1);
    px(c, "#7fb2cf", X + r(10, 2), Y + 11, 4, 1);
    if (at(x, y - 1) !== "water") px(c, "#6d5f74", X, Y, 16, 4);
    if (at(x, y + 1) !== "water") px(c, "#a9d0d8", X, Y + 14, 16, 2);
    if (at(x - 1, y) !== "water") px(c, "#6d5f74", X, Y, 2, 16);
    if (at(x + 1, y) !== "water") px(c, "#6d5f74", X + 14, Y, 2, 16);
  }
  if (g === "cliff") {
    px(c, "#6d5f74", X, Y, 16, 16);
    px(c, "#73b088", X, Y, 16, 4);
    px(c, "#8b7c8c", X + 2, Y + 6, 5, 4);
    px(c, "#807084", X + 9, Y + 8, 6, 5);
    px(c, "#4d4460", X, Y + 14, 16, 2);
  }
}

export function renderGround(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = MW * TILE;
  cv.height = MH * TILE;
  const c = cv.getContext("2d")!;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) groundTile(c, x, y);
  return cv;
}

export interface Frame {
  cam: Pt;
  w: number;
  h: number;
  t: number;
  player: Pt;
  dir: Dir;
  step: number;
  eyes: Choice | null;
  morning: boolean;
  /** 내가 정한 밤을 걷는 중: 마을 사람은 모두 집에 있다 */
  night: boolean;
  /** 밤길에서 다음에 갈 곳 */
  beacon: Pt | null;
  /** 갈 곳이 멀 때, 길을 따라 몇 걸음 앞의 자리 */
  lead: Pt | null;
  /** 두루가 떠나고 악보만 남은 언덕 */
  hillEmpty: boolean;
  marks: Pt[];
  keeperMark: boolean;
  target: Pt | null;
}

let shade: HTMLCanvasElement | null = null;

function lighting(c: Ctx, f: Frame) {
  shade ??= document.createElement("canvas");
  if (shade.width !== f.w || shade.height !== f.h) {
    shade.width = f.w;
    shade.height = f.h;
  }
  const s = shade.getContext("2d")!;
  s.globalCompositeOperation = "source-over";
  s.clearRect(0, 0, f.w, f.h);
  s.fillStyle = f.morning ? "rgba(255,206,160,.12)" : "rgba(28,24,78,.58)";
  s.fillRect(0, 0, f.w, f.h);
  if (!f.morning) {
    s.globalCompositeOperation = "destination-out";
    const glow = (x: number, y: number, r: number, a: number) => {
      const X = x - f.cam.x;
      const Y = y - f.cam.y;
      if (X < -r || Y < -r || X > f.w + r || Y > f.h + r) return;
      const hole = s.createRadialGradient(X, Y, 2, X, Y, r);
      hole.addColorStop(0, `rgba(0,0,0,${a})`);
      hole.addColorStop(0.5, `rgba(0,0,0,${a * 0.6})`);
      hole.addColorStop(1, "rgba(0,0,0,0)");
      s.fillStyle = hole;
      s.fillRect(X - r, Y - r, r * 2, r * 2);
      if (a < 0.8) return;
      const warm = c.createRadialGradient(X, Y, 1, X, Y, r * 0.8);
      warm.addColorStop(0, "rgba(255,200,96,.28)");
      warm.addColorStop(1, "rgba(255,170,80,0)");
      c.fillStyle = warm;
      c.fillRect(X - r, Y - r, r * 2, r * 2);
    };
    for (const p of lamps)
      glow(center(p).x, center(p).y - 18, 64 + Math.sin(f.t * 3 + p.x) * 2, 0.9);
    glow(KEEPER_X, KEEPER_Y - 25, 112, 1);
    // 눈을 뜬 밤에는 빛이 나를 따라오고, 감은 밤에는 등불 사이가 어둡다
    if (f.night && f.eyes === "open") glow(f.player.x, f.player.y - 8, 84, 0.95);
    else glow(f.player.x, f.player.y - 8, f.night ? 30 : 44, f.night ? 0.45 : 0.6);
    for (const h of houses) glow((h.x + h.w - 1) * TILE, h.y * TILE, 34, 0.7);
  }
  c.drawImage(shade, 0, 0);
}

function fog(c: Ctx, f: Frame) {
  c.fillStyle = f.morning ? "rgba(255,255,255,.06)" : "rgba(190,200,240,.07)";
  for (let i = 0; i < 16; i++) {
    // 남쪽 숲일수록 짙다
    const y = Math.round((i < 10 ? 330 + (i % 5) * 18 : 30 + i * 18) - f.cam.y);
    const x = Math.round(((i * 97 + f.t * (5 + (i % 4) * 2)) % (MW * TILE + 160)) - 80 - f.cam.x);
    c.fillRect(x, y, 110 + (i % 3) * 30, 8);
    c.fillRect(x + 14, y - 5, 70, 18);
  }
}

function bubble(c: Ctx, f: Frame, x: number, y: number, hot: boolean) {
  const X = Math.round(x - f.cam.x);
  const Y = Math.round(y - f.cam.y + Math.sin(f.t * 4) * 1.5);
  const fillC = hot ? "#f2c14e" : "#fff8e0";
  px(c, INK, X - 9, Y - 6, 18, 11);
  px(c, INK, X - 2, Y + 5, 4, 3);
  px(c, fillC, X - 8, Y - 5, 16, 9);
  px(c, fillC, X - 1, Y + 4, 2, 2);
  for (let i = -1; i < 2; i++) px(c, INK, X - 1 + i * 4, Y - 1, 2, 2);
}

/** 화살표를 띄울 자리(지도 좌표). 누르면 가리키는 칸으로 걷게 하려고 밖에서도 쓴다. */
export function pointerAt(player: Pt, lead: Pt, r = 34): Pt {
  const to = center(lead);
  const a = Math.atan2(to.y - player.y, to.x - player.x);
  return { x: player.x + Math.cos(a) * r, y: player.y - 10 + Math.sin(a) * r };
}
/** 걸어갈 방향을 가리키는 화살표를 내 둘레에 띄운다 */
function pointer(c: Ctx, f: Frame, lead: Pt) {
  const to = center(lead);
  const at = pointerAt(f.player, lead, 34 + Math.sin(f.t * 5) * 2);
  const a = Math.atan2(to.y - f.player.y, to.x - f.player.x);
  c.save();
  c.translate(at.x - f.cam.x, at.y - f.cam.y);
  c.rotate(a);
  for (const [color, s] of [
    [INK, 13],
    ["#f2c14e", 9],
  ] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(s, 0);
    c.lineTo(-s, -s * 0.7);
    c.lineTo(-s * 0.4, 0);
    c.lineTo(-s, s * 0.7);
    c.fill();
  }
  c.restore();
}

export function drawFrame(c: Ctx, base: HTMLCanvasElement, f: Frame) {
  const { t } = f;
  c.imageSmoothingEnabled = false;
  px(c, "#1d2440", 0, 0, f.w, f.h);
  c.save();
  c.translate(-f.cam.x, -f.cam.y);
  c.drawImage(base, 0, 0);
  for (let i = 0; i < 5; i++)
    px(c, "#a9d0d8", 98 + ((i * 37 + Math.floor(t * 3) * 2) % 60), 284 + i * 9, 5, 1);
  if (f.target) {
    const p = center(f.target);
    const r = 5 + Math.round(Math.sin(t * 8));
    c.strokeStyle = "#fff3c4";
    c.strokeRect(p.x - r + 0.5, p.y - 3.5, r * 2, 7);
  }

  const look = (x: number) => Math.max(-1, Math.min(1, Math.round((f.player.x - x) / 40)));
  const items: { y: number; draw: () => void }[] = [];
  for (const p of trees) items.push({ y: center(p).y + 4, draw: () => tree(c, p) });
  for (const h of houses)
    items.push({ y: (h.y + 1) * TILE - 4, draw: () => house(c, h, !f.morning) });
  lamps.forEach((p, i) =>
    items.push({
      y: center(p).y + 3,
      draw: () => lamp(c, p, f.eyes, look(center(p).x), letterOn(f.eyes, i)),
    }),
  );
  items.push({ y: KEEPER_Y + 12, draw: () => keeper(c, f.eyes, look(KEEPER_X), t) });
  for (const id of f.night ? [] : (Object.keys(NPCS) as NpcId[])) {
    const p = center(NPCS[id]);
    if (id === "duru" && f.hillEmpty) {
      items.push({
        y: p.y,
        draw: () => {
          px(c, INK, p.x - 6, p.y - 5, 12, 8);
          px(c, "#fff8e0", p.x - 5, p.y - 4, 10, 6);
          px(c, "#5a5180", p.x - 3, p.y - 1, 6, 1);
          px(c, "#8a82a6", p.x - 2, p.y - 7, 5, 4);
        },
      });
      continue;
    }
    const dx = f.player.x - p.x;
    const near = Math.hypot(dx, f.player.y - p.y) < 44;
    const dir: Dir = near && Math.abs(dx) > 12 ? (dx < 0 ? "left" : "right") : "down";
    items.push({ y: p.y, draw: () => person(c, id, p.x, p.y + 3, dir, 0, t) });
  }
  items.push({
    y: f.player.y,
    draw: () => person(c, "player", f.player.x, f.player.y + 3, f.dir, f.step, t),
  });
  items.sort((a, b) => a.y - b.y).forEach((i) => i.draw());
  c.restore();

  lighting(c, f);
  fog(c, f);
  if (f.beacon) {
    const p = center(f.beacon);
    const X = Math.round(p.x - f.cam.x);
    const Y = Math.round(p.y - f.cam.y - 4);
    const r = 3 + Math.round(Math.sin(t * 5) * 2);
    px(c, "#fff3c4", X - r, Y, r * 2 + 1, 1);
    px(c, "#fff3c4", X, Y - r, 1, r * 2 + 1);
    px(c, "#f2c14e", X - 1, Y - 1, 3, 3);
  }
  if (f.lead) pointer(c, f, f.lead);
  for (const p of f.marks) bubble(c, f, center(p).x, center(p).y - 36, false);
  if (f.keeperMark) bubble(c, f, KEEPER_X, KEEPER_Y - 76, true);
}
