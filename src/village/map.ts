import type { NpcId, SceneId } from "./story";

export const TILE = 16;
export const MW = 36;
export const MH = 26;

export type Ground = "grass" | "path" | "stone" | "water" | "flower" | "cliff" | "stairs";
export interface Pt {
  x: number;
  y: number;
}
export interface House extends Pt {
  w: number;
  roof: string;
  roofDark: string;
  sign?: boolean;
}

export const ground: Ground[][] = Array.from({ length: MH }, () => Array<Ground>(MW).fill("grass"));
const put = <T>(grid: T[][], x: number, y: number, v: T) => {
  const row = grid[y];
  if (row) row[x] = v;
};
const fill = (g: Ground, x0: number, y0: number, x1: number, y1: number) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(ground, x, y, g);
};
fill("flower", 12, 3, 23, 6);
fill("cliff", 11, 7, 24, 7);
fill("path", 4, 13, 31, 14);
fill("path", 17, 4, 18, 23);
fill("stairs", 17, 7, 18, 7);
fill("path", 6, 11, 6, 13);
fill("path", 28, 11, 28, 13);
fill("path", 18, 20, 26, 20);
fill("stone", 14, 11, 21, 16);
fill("water", 5, 17, 10, 20);
for (const x of [5, 10]) for (const y of [17, 20]) put(ground, x, y, "grass");

/** x, y = 왼쪽 아래 타일. 높이는 벽 2칸(막힘) + 지붕. */
export const houses: House[] = [
  { x: 5, y: 10, w: 4, roof: "#b9605a", roofDark: "#8d4450" },
  { x: 26, y: 10, w: 4, roof: "#5f7fb0", roofDark: "#46608f" },
  { x: 24, y: 19, w: 4, roof: "#c58a4a", roofDark: "#99653c", sign: true },
];
export const lamps: Pt[] = [
  { x: 11, y: 12 },
  { x: 24, y: 12 },
  { x: 4, y: 15 },
  { x: 11, y: 18 },
  { x: 31, y: 15 },
  { x: 16, y: 9 },
  { x: 20, y: 18 },
  { x: 16, y: 22 },
  { x: 21, y: 4 },
];
export const KEEPER_POS: Pt = { x: 17, y: 13 };
export const START: Pt = { x: 18, y: 15 };
/** 밤길에 들르는 곳: 연못가, 언덕 위, 빵집 문 앞 */
export const NIGHT_STOPS: Pt[] = [
  { x: 11, y: 17 },
  { x: 18, y: 5 },
  { x: 25, y: 20 },
];

export const trees: Pt[] = [];
const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
export { hash };
for (let y = 0; y < MH; y++)
  for (let x = 0; x < MW; x++) {
    const edge = x < 3 || x > MW - 4 || y < 3 || y > MH - 3;
    const gate = (x === 17 || x === 18) && y > 20;
    if (edge && !gate) {
      if ((x + y) % 2 === 0 || hash(x, y) > 0.6) trees.push({ x, y });
    }
  }
trees.push(
  { x: 5, y: 5 },
  { x: 8, y: 4 },
  { x: 9, y: 7 },
  { x: 27, y: 4 },
  { x: 30, y: 6 },
  { x: 26, y: 6 },
  { x: 11, y: 9 },
  { x: 23, y: 9 },
  { x: 13, y: 20 },
  { x: 8, y: 22 },
  { x: 13, y: 22 },
  { x: 30, y: 18 },
  { x: 22, y: 22 },
  { x: 30, y: 21 },
);

export const NPCS: Record<NpcId, Pt> = {
  hansol: { x: 8, y: 11 },
  danchu: { x: 30, y: 11 },
  gureum: { x: 19, y: 22 },
  duru: { x: 14, y: 5 },
  nuruk: { x: 23, y: 19 },
  bori: { x: 12, y: 16 },
};
export const SCENE_AT: Record<SceneId, Pt> = {
  hansol: NPCS.hansol,
  danchu: NPCS.danchu,
  hill: NPCS.duru,
  bori: NPCS.bori,
  nuruk: NPCS.nuruk,
};

export const solid: boolean[][] = ground.map((row, y) =>
  row.map((g, x) => g === "water" || g === "cliff" || x < 3 || x > MW - 4 || y < 3 || y > MH - 3),
);
for (const t of [...trees, ...lamps]) put(solid, t.x, t.y, true);
for (const h of houses)
  for (let x = h.x; x < h.x + h.w; x++) for (let y = h.y - 1; y <= h.y; y++) put(solid, x, y, true);
for (const dx of [0, 1]) put(solid, KEEPER_POS.x + dx, KEEPER_POS.y, true);

const people = Object.values(NPCS);
/** 밤에는 마을 사람이 집에 있으므로 서 있던 자리도 지나갈 수 있다 */
export const blocked = (tx: number, ty: number, night = false) =>
  (solid[ty]?.[tx] ?? true) || (!night && people.some((n) => n.x === tx && n.y === ty));
export const toTile = (p: Pt): Pt => ({ x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) });
export const center = (t: Pt): Pt => ({ x: t.x * TILE + 8, y: t.y * TILE + 9 });

const STEPS = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
] as const;

/** 목표 칸(막혔으면 가장 가까운 닿을 수 있는 칸)까지의 길. 첫 칸은 지금 서 있는 칸. */
export function findPath(from: Pt, goal: Pt, night = false): Pt[] {
  const key = (p: Pt) => p.y * MW + p.x;
  const prev = new Map<number, Pt | null>([[key(from), null]]);
  const queue = [from];
  let best = from;
  const dist = (p: Pt) => Math.hypot(p.x - goal.x, p.y - goal.y);
  for (const p of queue) {
    if (dist(p) < dist(best)) best = p;
    if (dist(best) === 0) break;
    for (const [dx, dy] of STEPS) {
      const n = { x: p.x + dx, y: p.y + dy };
      if (blocked(n.x, n.y, night) || prev.has(key(n))) continue;
      prev.set(key(n), p);
      queue.push(n);
    }
  }
  const path: Pt[] = [];
  for (let p: Pt | null | undefined = best; p; p = prev.get(key(p))) path.unshift(p);
  return path;
}
