import type { Answer } from "./state";
import { emptyTally, type Tally } from "./tally";
import { CHAPTER_NOS, REASON_IDS, type ChapterNo } from "./story";

/**
 * 수업 코드로 답을 모으는 통신. DB 함수는 docs/village-db.sql 에 있다.
 * Lovable Cloud 를 켜면 아래 두 환경 변수가 생긴다. 없으면 손들기로만 센다.
 */
const URL_BASE = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
const KEY = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;
export const ONLINE = Boolean(URL_BASE && KEY);

async function rpc(fn: string, args: Record<string, unknown> = {}): Promise<unknown> {
  if (!URL_BASE || !KEY) throw new Error("DB가 연결되지 않았다");
  const res = await fetch(`${URL_BASE}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${fn}: ${res.status}`);
  // 반환값이 없는 함수는 빈 응답(204)을 준다
  const text = await res.text();
  return text ? (JSON.parse(text) as unknown) : null;
}

const read = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장이 막힌 브라우저에서는 새로고침하면 코드를 다시 넣는다
  }
};

export const cleanCode = (s: string) => s.replace(/\D/g, "").slice(0, 6);
const isCode = (s: unknown): s is string => typeof s === "string" && /^\d{6}$/.test(s);

// ── 학생 ──

export interface Seat {
  code: string;
  device: string;
  at: number;
}
const SEAT_KEY = "blink-village-seat";
const DAY = 24 * 60 * 60 * 1000;

/** 어제 들어간 수업에 오늘 답을 보내지 않도록 하루가 지나면 잊는다. */
export function parseSeat(v: unknown, now: number): Seat | null {
  const s = v as Seat | null;
  return s && isCode(s.code) && typeof s.device === "string" && now - s.at < DAY ? s : null;
}
export const loadSeat = () => parseSeat(read(SEAT_KEY), Date.now());
/** 기기 번호는 남겨 둔다. 같은 수업에 다시 들어왔을 때 두 표가 되지 않는다. */
export const leaveSeat = () => write(SEAT_KEY, { ...(read(SEAT_KEY) as Seat | null), at: 0 });

/** 없는 코드면 null. ch는 선생님이 그 수업에서 연 장이다. */
export async function join(code: string): Promise<{ seat: Seat; ch: ChapterNo } | null> {
  if (!isCode(code)) return null;
  const n = await rpc("village_chapter", { p_code: code });
  if (typeof n !== "number") return null;
  const old = read(SEAT_KEY) as Seat | null;
  // 다른 수업에 갔다 돌아와도 한 수업에 두 표가 되지 않게, 기기 번호는 바꾸지 않는다
  const device = typeof old?.device === "string" ? old.device : crypto.randomUUID();
  // 들어가 있던 수업을 다시 확인한 것이면 처음 들어간 때를 그대로 둔다(하루가 지나면 잊게)
  const now = loadSeat();
  const seat = { code, device, at: now?.code === code ? now.at : Date.now() };
  write(SEAT_KEY, seat);
  return { seat, ch: CHAPTER_NOS.find((c) => c === n) ?? 1 };
}

let queue: Promise<unknown> = Promise.resolve();
const enqueue = <T>(run: () => Promise<T>) => {
  const result = queue.then(run, run);
  queue = result.catch(() => undefined);
  return result;
};

/** DB 수정안(docs/village-db-v2.sql)을 적용하기 전에는 없는 함수다. 없으면 건너뛴다. */
const rpcV2 = (fn: string, args: Record<string, unknown>) =>
  rpc(fn, args).catch((e: unknown) => {
    if (!String(e).includes(": 404")) throw e;
  });
/** round를 주면 그때 낸 표만 지운다 */
const wipe = (seat: Seat, ch: ChapterNo, round: "after" | null) =>
  rpcV2("village_restart", {
    p_code: seat.code,
    p_chapter: ch,
    p_device: seat.device,
    p_round: round,
  });

/** 같은 수업에서 처음부터 다시 하면 이 기기가 그 장에 낸 표를 지운다 */
export const restart = (seat: Seat, ch: ChapterNo) => enqueue(() => wipe(seat, ch, null));

/** 토론 전 답, 토론 후 답을 순서대로 보낸다. 여러 번 보내도 결과가 같다. 없는 수업이면 false. */
export function send(seat: Seat, ch: ChapterNo, first: Answer, last: Answer | undefined) {
  const run = async () => {
    for (const [round, a] of [
      ["before", first],
      ["after", last],
    ] as const) {
      if (!a) continue;
      const ok = await rpc("village_vote", {
        p_code: seat.code,
        p_chapter: ch,
        p_round: round,
        p_device: seat.device,
        p_choice: a.choice,
        p_reason: a.reason,
      });
      if (ok !== true) return false;
    }
    // 아직 토론 전이면, 이 기기가 예전에 낸 토론 후 표가 남아 있지 않게 지운다
    if (!last) await wipe(seat, ch, "after");
    return true;
  };
  return enqueue(run);
}

// ── 선생님 ──

export interface Room {
  code: string;
  key: string;
}
export interface LiveTally extends Tally {
  moved: number;
}
const ROOM_KEY = "blink-village-room";

export function loadRoom(): Room | null {
  const r = read(ROOM_KEY) as Room | null;
  return r && isCode(r.code) && typeof r.key === "string" ? r : null;
}
/** 다른 탭에서 이미 새 수업을 열었으면 그 열쇠는 남긴다 */
export const closeRoom = (room: Room) => {
  if (loadRoom()?.code === room.code) write(ROOM_KEY, null);
};
/** 선생님이 떠난 수업을 닫는다. 남은 학생에게는 “수업을 찾을 수 없어요”가 뜬다. 실패해도 30일 뒤 지워진다. */
export const endRoom = (room: Room) =>
  rpcV2("village_close", { p_code: room.code, p_key: room.key }).catch(() => undefined);
export const saveRoom = (room: Room) => write(ROOM_KEY, room);
/** 학생이 코드만 넣어도 이 장으로 열리게, 수업에 지금 하는 장을 적어 둔다 */
export const setRoomChapter = (room: Room, ch: ChapterNo) =>
  rpc("village_set_chapter", { p_code: room.code, p_key: room.key, p_chapter: ch });

export async function openRoom(): Promise<Room> {
  const r = (await rpc("village_open")) as Room;
  if (!isCode(r?.code) || !r.key) throw new Error("수업 코드를 받지 못했다");
  // 저장은 부른 쪽이 지금도 이 수업을 원할 때만 한다(saveRoom)
  return { code: r.code, key: r.key };
}

/** 30일이 지나 지워진 수업이면 null */
export function parseLive(v: unknown): LiveTally | null {
  if (!v) return null;
  const raw = v as Record<"before" | "after", Record<string, number>> & { moved: number };
  const t = emptyTally();
  for (const round of ["before", "after"] as const)
    for (const r of REASON_IDS) t[round][r] = Number(raw[round]?.[r] ?? 0);
  return { ...t, moved: Number(raw.moved ?? 0) };
}
export const fetchTally = async (room: Room, ch: ChapterNo) =>
  parseLive(await rpc("village_tally", { p_code: room.code, p_key: room.key, p_chapter: ch }));
