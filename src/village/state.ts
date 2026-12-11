import { MORNING, NIGHT_WALK, NPC_TALK, REASONS, REASON_IDS, SCENE_IDS } from "./story";
import type { Choice, NpcId, ReasonId, SceneId } from "./story";

export type Phase = "gather" | "night" | "morning" | "discuss" | "done";

export interface Answer {
  choice: Choice;
  reason: ReasonId;
}
export interface Progress {
  phase: Phase;
  heard: ReasonId[];
  seen: SceneId[];
  /** 밤길에서 들른 곳 수 */
  night?: number;
  first?: Answer;
  last?: Answer;
  /** 처음 고를 때 들어가 있던 수업 코드. 다른 수업에는 이 기록을 보내지 않는다. */
  room?: string;
}

export const SAVE_KEY = "blink-village-ch1";
export const NEED_PER_SIDE = 2;

export const newProgress = (): Progress => ({ phase: "gather", heard: [], seen: [] });

const heardOn = (p: Progress, side: Choice) => p.heard.filter((r) => REASONS[r].side === side);

export function hear(p: Progress, npc: NpcId): Progress {
  const r = NPC_TALK[npc].reason;
  return p.phase !== "gather" || p.heard.includes(r) ? p : { ...p, heard: [...p.heard, r] };
}

/** 양쪽 이야기를 2개씩은 들어야 정할 수 있다. */
export function readiness(p: Progress): "more" | "other" | "ready" {
  const a = heardOn(p, "open").length;
  const b = heardOn(p, "closed").length;
  if (a >= NEED_PER_SIDE && b >= NEED_PER_SIDE) return "ready";
  return Math.max(a, b) >= NEED_PER_SIDE ? "other" : "more";
}

/** 처음엔 직접 들은 근거만, 토론 뒤에는 친구에게 들은 것까지 모두 고를 수 있다. */
export function reasonsFor(p: Progress, side: Choice): ReasonId[] {
  return p.phase === "gather"
    ? heardOn(p, side)
    : REASON_IDS.filter((r) => REASONS[r].side === side);
}

export function decide(p: Progress, a: Answer): Progress {
  if (!reasonsFor(p, a.choice).includes(a.reason)) return p;
  if (p.phase === "gather" && readiness(p) === "ready")
    return { ...p, phase: "night", night: 0, first: a };
  if (p.phase === "discuss") return { ...p, phase: "done", last: a };
  return p;
}

export const NIGHT_LEN = NIGHT_WALK.open.length;
export const strolled = (p: Progress) => p.night ?? 0;
/** 밤길의 다음 곳에 들렀다 */
export const stroll = (p: Progress): Progress =>
  p.phase === "night" && strolled(p) < NIGHT_LEN ? { ...p, night: strolled(p) + 1 } : p;
/** 밤길을 다 걸어야 아침이 온다 */
export const dawn = (p: Progress): Progress =>
  p.phase === "night" && strolled(p) >= NIGHT_LEN ? { ...p, phase: "morning" } : p;

export function see(p: Progress, s: SceneId): Progress {
  return p.phase !== "morning" || p.seen.includes(s) ? p : { ...p, seen: [...p.seen, s] };
}
export const allSeen = (p: Progress) => SCENE_IDS.every((s) => p.seen.includes(s));
export const startDiscuss = (p: Progress): Progress =>
  p.phase === "morning" && allSeen(p) ? { ...p, phase: "discuss" } : p;

export function ledger(choice: Choice) {
  const all = Object.values(MORNING[choice]);
  return {
    kept: all.filter((s) => s.kind === "kept").map((s) => s.note),
    given: all.filter((s) => s.kind === "given").map((s) => s.note),
  };
}

const okAnswer = (a: unknown): a is Answer => {
  const x = a as Answer | undefined;
  return !!x && REASON_IDS.includes(x.reason) && REASONS[x.reason].side === x.choice;
};

/** 저장이 깨졌거나 앞뒤가 안 맞으면 null → 처음부터. */
export function parseProgress(raw: string | null): Progress | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Progress;
    if (!p || !["gather", "night", "morning", "discuss", "done"].includes(p.phase)) return null;
    if (!Array.isArray(p.heard) || !p.heard.every((r) => REASON_IDS.includes(r))) return null;
    if (!Array.isArray(p.seen) || !p.seen.every((s) => SCENE_IDS.includes(s))) return null;
    if (p.phase !== "gather" && !okAnswer(p.first)) return null;
    if (p.phase !== "gather" && readiness(p) !== "ready") return null;
    if ((p.phase === "discuss" || p.phase === "done") && !allSeen(p)) return null;
    if (p.room !== undefined && !/^\d{6}$/.test(p.room)) return null;
    if (
      p.phase === "night" &&
      !(Number.isInteger(p.night) && strolled(p) >= 0 && strolled(p) <= NIGHT_LEN)
    )
      return null;
    if (p.phase === "done" && !okAnswer(p.last)) return null;
    return p;
  } catch {
    return null;
  }
}
