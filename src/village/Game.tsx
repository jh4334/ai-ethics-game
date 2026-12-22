import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";

import { drawFrame, pointerAt, renderGround, type Dir } from "./draw";
import { Join } from "./Join";
import {
  blocked,
  center,
  findPath,
  KEEPER_POS,
  NIGHT_STOPS,
  MH,
  MW,
  NPCS,
  SCENE_AT,
  START,
  TILE,
  toTile,
  type Pt,
} from "./map";
import { Card, Eye, Talk } from "./parts";
import { restart, type Seat } from "./room";
import {
  allSeen,
  dawn,
  decide,
  hear,
  newProgress,
  keepChapter,
  loadChapter,
  parseProgress,
  readiness,
  reasonsFor,
  saveKey,
  see,
  startDiscuss,
  stroll,
  strolled,
  NIGHT_LEN,
  type Progress,
} from "./state";
import {
  CHAPTER_NOS,
  CHAPTERS,
  chapterTitle,
  CHOICES,
  KEEPER,
  MORNING,
  NIGHT,
  NIGHT_TO,
  NIGHT_WALK,
  NPC_NAMES,
  reasonIds,
  REASONS,
  sceneIds,
  type ChapterNo,
  type Choice,
  type Line,
  type NpcId,
} from "./story";
import { SEND_TEXT, useSend } from "./useSend";

type Ui =
  | { kind: "title" | "walk" | "choose" | "notes" | "card" }
  | { kind: "talk"; lines: Line[]; next: () => void }
  | { kind: "reason" | "night"; choice: Choice };
type Spot = NpcId | "keeper";

const KEYS: Record<string, Dir> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};
const VEC: Record<Dir, Pt> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const SPEED = 82;
const REACH = 36;
const NPC_IDS = Object.keys(NPCS) as NpcId[];
const SPOTS: Spot[] = ["keeper", ...NPC_IDS];
const spotPos = (s: Spot): Pt =>
  s === "keeper" ? { x: (KEEPER_POS.x + 1) * TILE, y: KEEPER_POS.y * TILE + 9 } : center(NPCS[s]);
const far = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const facing = (from: Pt, to: Pt): Dir => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
};
const canStand = (x: number, y: number, night: boolean) =>
  [-5, 5].every((dx) =>
    [-3, 3].every(
      (dy) => !blocked(Math.floor((x + dx) / TILE), Math.floor((y + dy) / TILE), night),
    ),
  );
const readSave = (ch: ChapterNo) => {
  try {
    return parseProgress(localStorage.getItem(saveKey(ch)), ch);
  } catch {
    return null;
  }
};

export function Game() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ui, setUi] = useState<Ui>({ kind: "title" });
  const [ch, setCh] = useState<ChapterNo>(1);
  const [prog, setProg] = useState<Progress>(() => newProgress(1));
  const [saved, setSaved] = useState<Progress | null>(null);
  const [sound, setSound] = useState(true);
  const [seat, setSeat] = useState<Seat | null>(null);
  // 다른 수업에서 고른 답은 지금 수업으로 보내지 않는다
  const sendState = useSend(
    seat && prog.room === seat.code ? seat : null,
    prog.ch,
    prog.first,
    prog.last,
  );
  const world = useRef({
    pos: center(START),
    dir: "down" as Dir,
    keys: [] as Dir[],
    path: [] as Pt[],
    goal: null as Spot | null,
    /** 지금 화살표가 가리키는 칸 */
    lead: null as Pt | null,
    cam: { x: 0, y: 0 },
    scale: 3,
  });
  const audio = useRef<AudioContext | null>(null);
  const soundRef = useRef(sound);
  soundRef.current = sound;

  // 선생님 QR에 적힌 장, 없으면 이 기기에서 지난번에 고른 장으로 시작한다
  useEffect(() => {
    const n = loadChapter();
    keepChapter(n);
    setCh(n);
  }, []);
  // 장을 바꾸면 그 장의 기록을 읽는다. 다른 장에서 하던 것은 화면에서 비운다.
  useEffect(() => {
    setSaved(readSave(ch));
    setProg(newProgress(ch));
  }, [ch]);
  /** 답을 아직 못 보냈으면 장을 바꾸지 못한다. 바꾸면 다시 보내기가 멈춘다. */
  const unsent = sendState === "sending" || sendState === "retry";
  /** 들어가 있는 수업에서 선생님이 연 장. 수업에 들어오면 첫 화면은 그 장을 따른다. */
  const [classCh, setClassCh] = useState<ChapterNo | null>(null);
  useEffect(() => {
    if (!seat || !classCh || classCh === ch || unsent || ui.kind !== "title") return;
    keepChapter(classCh);
    setCh(classCh);
  }, [seat, classCh, ch, unsent, ui.kind]);
  /** 다른 수업에서(또는 코드 없이) 고른 답이 있는 기록은 이 수업에서 이어서 하지 않는다 */
  const elsewhere = !!(seat && saved?.first && saved.room !== seat.code);
  const resume = elsewhere ? null : saved;

  const update = (p: Progress) => {
    setProg(p);
    try {
      localStorage.setItem(saveKey(p.ch), JSON.stringify(p));
    } catch {
      // 저장이 막힌 브라우저에서도 게임은 계속된다
    }
  };

  const beep = useCallback((freq: number, len = 0.06) => {
    if (!soundRef.current) return;
    try {
      const a = (audio.current ??= new AudioContext());
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = "triangle";
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.06, a.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + len);
      o.connect(g).connect(a.destination);
      o.start();
      o.stop(a.currentTime + len);
    } catch {
      // 소리를 못 내는 기기
    }
  }, []);
  const blip = useCallback(() => beep(330 + Math.random() * 60, 0.03), [beep]);

  const walk = () => setUi({ kind: "walk" });
  const talk = (lines: Line[], next: () => void = walk) => setUi({ kind: "talk", lines, next });
  const toStart = (dir: Dir) =>
    Object.assign(world.current, { pos: center(START), dir, path: [], goal: null, keys: [] });

  const meetKeeper = () => {
    const say = (text: string, next?: () => void) => talk([{ who: "깜박", text }], next);
    if (prog.phase === "night") return say(KEEPER.nightBusy);
    if (prog.phase === "gather") {
      const r = readiness(prog);
      if (r === "more") say(KEEPER.needMore);
      else if (r === "other") say(KEEPER.needOther);
      else
        talk(
          CHAPTERS[prog.ch].ready.map((text) => ({ who: "깜박", text })),
          () => setUi({ kind: "choose" }),
        );
    } else if (prog.phase === "morning") {
      if (!allSeen(prog)) say(KEEPER.morning);
      else
        say(KEEPER.morningDone, () => {
          update(startDiscuss(prog));
          setUi({ kind: "card" });
        });
    } else setUi({ kind: "card" });
  };

  const interact = (s: Spot) => {
    beep(520);
    world.current.keys = [];
    if (s === "keeper") return meetKeeper();
    if (prog.phase === "night") return;
    const who = NPC_NAMES[s];
    const n = CHAPTERS[prog.ch].talk[s];
    if (prog.phase === "gather") {
      if (prog.heard.includes(n.reason)) return talk([{ who, text: n.again }]);
      return talk(
        [
          ...n.lines.map((text) => ({ who, text })),
          { text: `들은 이야기에 적었다.\n“${REASONS[n.reason].label}”` },
        ],
        () => {
          update(hear(prog, s));
          beep(780, 0.18);
          walk();
        },
      );
    }
    const sc = prog.first && MORNING[prog.first.choice].find((x) => SCENE_AT[x.at] === NPCS[s]);
    if (!sc) return talk([{ who, text: n.again }]);
    const mark = sc.kind === "kept" ? "지킨 것" : "내준 것";
    talk(
      [...sc.lines.map((text) => ({ who: sc.who, text })), { text: `${mark}: ${sc.note}` }],
      () => {
        update(see(prog, sc.at));
        walk();
      },
    );
  };

  /** 밤길의 다음 곳에 닿았다 */
  const arrive = () => {
    const choice = prog.first?.choice;
    const lines = choice && NIGHT_WALK[choice][strolled(prog)];
    if (!choice || !lines) return;
    beep(660, 0.2);
    Object.assign(world.current, { keys: [], path: [], goal: null });
    talk(lines, () => {
      const next = stroll(prog);
      update(next);
      if (strolled(next) >= NIGHT_LEN) setUi({ kind: "night", choice });
      else walk();
    });
  };

  // 루프는 한 번만 걸고, 매 프레임 최신 상태를 여기서 읽는다
  const live = useRef({ ui, prog, interact, arrive });
  live.current = { ui, prog, interact, arrive };

  useEffect(() => {
    const cv = canvas.current;
    const c = cv?.getContext("2d");
    if (!cv || !c) return;
    const base = renderGround();
    const w = world.current;
    const resize = () => {
      w.scale = Math.max(2, Math.round(Math.min(cv.clientWidth / 300, cv.clientHeight / 215)));
      cv.width = Math.ceil(cv.clientWidth / w.scale);
      cv.height = Math.ceil(cv.clientHeight / w.scale);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    /** 움직였으면 true */
    const move = (d: number): boolean => {
      const held = w.keys.at(-1);
      if (held) {
        w.path = [];
        w.goal = null;
        w.dir = held;
        const vx = w.keys.reduce((n, k) => n + VEC[k].x, 0);
        const vy = w.keys.reduce((n, k) => n + VEC[k].y, 0);
        const len = Math.hypot(vx, vy) || 1;
        const nx = w.pos.x + (vx / len) * d;
        const ny = w.pos.y + (vy / len) * d;
        const dark = live.current.prog.phase === "night";
        if (canStand(nx, w.pos.y, dark)) w.pos = { x: nx, y: w.pos.y };
        if (canStand(w.pos.x, ny, dark)) w.pos = { x: w.pos.x, y: ny };
        return vx !== 0 || vy !== 0;
      }
      const next = w.path[0];
      if (next) {
        const to = center(next);
        const dist = far(w.pos, to);
        if (dist > 1) w.dir = facing(w.pos, to);
        if (dist <= d) {
          w.pos = to;
          w.path = w.path.slice(1);
        } else
          w.pos = {
            x: w.pos.x + ((to.x - w.pos.x) / dist) * d,
            y: w.pos.y + ((to.y - w.pos.y) / dist) * d,
          };
        return true;
      }
      if (w.goal) {
        const g = w.goal;
        w.goal = null;
        if (far(spotPos(g), w.pos) < REACH) {
          w.dir = facing(w.pos, spotPos(g));
          live.current.interact(g);
        }
      }
      return false;
    };

    const clampCam = (v: number, view: number, size: number) =>
      Math.round(size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, v)));
    /** 화살표가 가리킬 자리. 절벽이나 집을 돌아가도록 실제 길을 따르고, 몇 걸음 안 남으면 없다. */
    const clear = (p: Pt, q: Pt) => {
      const n = Math.ceil(far(p, q) / 4) || 1;
      return Array.from({ length: n + 1 }, (_, i) => i / n).every((k) =>
        canStand(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k, true),
      );
    };
    let leadFor = "";
    let path: Pt[] = [];
    const leadTo = (to: Pt): Pt | null => {
      const at = toTile(w.pos);
      const key = [at.x, at.y, to.x, to.y].join();
      if (key !== leadFor) {
        leadFor = key;
        path = findPath(at, to, true);
      }
      if (path.length <= 3) return null;
      // 모서리에 걸려 있으면 먼저 지금 칸의 가운데로 비켜서게 한다
      return (
        path
          .slice(1, 5)
          .filter((p) => clear(w.pos, center(p)))
          .at(-1) ?? at
      );
    };
    let raf = 0;
    let last = performance.now();
    let walked = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      const moving = live.current.ui.kind === "walk" && move(SPEED * dt);
      walked = moving ? walked + dt : 0;
      w.cam = {
        x: clampCam(w.pos.x - cv.width / 2, cv.width, MW * TILE),
        y: clampCam(w.pos.y - 12 - cv.height / 2, cv.height, MH * TILE),
      };
      const { ui: u, prog: p } = live.current;
      const night = p.phase === "night";
      const morning = p.phase !== "gather" && !night;
      const walking = u.kind === "walk";
      const beacon = night ? (NIGHT_STOPS[strolled(p)] ?? null) : null;
      if (walking && beacon && far(center(beacon), w.pos) < 22) live.current.arrive();
      w.lead = walking && beacon ? leadTo(beacon) : null;
      const marks = night
        ? []
        : morning
          ? sceneIds(p.ch)
              .filter((s) => p.phase === "morning" && !p.seen.includes(s))
              .map((s) => SCENE_AT[s])
          : NPC_IDS.filter((n) => !p.heard.includes(CHAPTERS[p.ch].talk[n].reason)).map(
              (n) => NPCS[n],
            );
      drawFrame(c, base, {
        cam: w.cam,
        w: cv.width,
        h: cv.height,
        t: now / 1000,
        player: w.pos,
        dir: w.dir,
        step: moving ? 1 + (Math.floor(walked * 7) % 2) : 0,
        // 마을은 처음 정한 밤의 결과 그대로다
        eyes: p.first?.choice ?? null,
        morning,
        night,
        beacon: walking ? beacon : null,
        lead: w.lead,
        hillEmpty: morning && p.first?.choice === "open",
        marks: walking ? marks : [],
        keeperMark:
          walking &&
          !night &&
          (morning ? p.phase !== "morning" || allSeen(p) : readiness(p) === "ready"),
        target: w.path.at(-1) ?? null,
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const down = (e: KeyboardEvent) => {
      if (live.current.ui.kind !== "walk") return;
      const k = KEYS[e.code];
      if (k) {
        e.preventDefault();
        // 걷기 시작하면 아까 누른 버튼을 놓는다. 스페이스가 그 버튼을 또 누르지 않게.
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        if (!w.keys.includes(k)) w.keys.push(k);
        return;
      }
      if (!["Space", "Enter", "KeyZ"].includes(e.code) || e.repeat) return;
      if (e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      const near = [...SPOTS].sort((a, b) => far(spotPos(a), w.pos) - far(spotPos(b), w.pos))[0];
      if (near && far(spotPos(near), w.pos) < REACH) live.current.interact(near);
    };
    const up = (e: KeyboardEvent) => {
      w.keys = w.keys.filter((k) => k !== KEYS[e.code]);
    };
    const blur = () => {
      w.keys = [];
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  const tap = (e: PointerEvent<HTMLCanvasElement>) => {
    if (ui.kind !== "walk") return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const box = e.currentTarget.getBoundingClientRect();
    const w = world.current;
    const x = (e.clientX - box.left) / w.scale + w.cam.x;
    const y = (e.clientY - box.top) / w.scale + w.cam.y;
    // 밤에는 화살표가 깜박과 겹칠 수 있어서, 누른 곳으로 걷기만 한다
    const hit = (prog.phase === "night" ? [] : SPOTS).find((s) => {
      const q = spotPos(s);
      const [half, tall] = s === "keeper" ? [20, 96] : [14, 46];
      return Math.abs(x - q.x) < half && y > q.y - tall && y < q.y + 10;
    });
    const onArrow = w.lead && far(pointerAt(w.pos, w.lead), { x, y }) < 15 ? w.lead : null;
    const goal = onArrow ?? (!hit ? toTile({ x, y }) : hit === "keeper" ? KEEPER_POS : NPCS[hit]);
    w.path = findPath(toTile(w.pos), goal, prog.phase === "night");
    w.goal = hit ?? null;
  };

  const [startMsg, setStartMsg] = useState("");
  const [restarting, setRestarting] = useState(false);
  /** 수업 코드를 확인하는 동안 시작하면, 늦게 온 답이 하던 화면을 비워 버린다 */
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState("");
  /** 코드를 적어 놓고 시작 버튼을 누르면, 먼저 그 수업에 들어간다 */
  const startBy = (run: () => void) =>
    code && !seat ? { type: "submit" as const, form: "bv-join" } : { onClick: run };
  /** 같은 수업에서 처음부터 다시 하면, 예전 표를 지운 다음에 시작한다 */
  const startOver = async () => {
    const old = saved ?? prog;
    if (seat && old.first && old.room === seat.code) {
      // 예전 기록의 다시 보내기를 먼저 멈추고 기기 저장도 비운다.
      // 지우는 도중 화면을 나갔다 와도 지운 표가 되살아나지 않게.
      setProg(newProgress(ch));
      const keep = (v: Progress | null) => {
        try {
          if (v) localStorage.setItem(saveKey(ch), JSON.stringify(v));
          else localStorage.removeItem(saveKey(ch));
        } catch {
          // 저장이 막힌 브라우저
        }
      };
      keep(null);
      setRestarting(true);
      setStartMsg("예전 답을 지우는 중…");
      try {
        await restart(seat, ch);
      } catch {
        keep(old);
        setRestarting(false);
        setStartMsg("인터넷 연결을 확인하고 다시 눌러 주세요.");
        return;
      }
      setRestarting(false);
    }
    setStartMsg("");
    start(newProgress(ch));
  };

  const start = (p: Progress) => {
    toStart("up");
    update(p);
    if (p.phase === "gather" && !p.heard.length) talk(CHAPTERS[p.ch].intro);
    else if (p.phase === "discuss" || p.phase === "done") setUi({ kind: "card" });
    else if (p.phase === "night" && p.first && strolled(p) >= NIGHT_LEN)
      setUi({ kind: "night", choice: p.first.choice });
    else walk();
  };

  const objective = {
    gather: readiness(prog) === "ready" ? "광장의 깜박에게 가서 정하기" : "마을 사람들 이야기 듣기",
    night: `밤길 ${strolled(prog)}/${NIGHT_LEN} · ${NIGHT_TO[strolled(prog)] ?? ""}`,
    morning: allSeen(prog)
      ? "광장의 깜박에게 돌아가기"
      : `달라진 마을 둘러보기 ${prog.seen.length}/${sceneIds(prog.ch).length}`,
    discuss: "친구들과 이야기한 뒤 깜박에게 가기",
    done: "깜박에게 가면 내 기록을 볼 수 있다",
  }[prog.phase];

  return (
    <main className="bv">
      <canvas
        ref={canvas}
        className="bv-canvas"
        onPointerDown={tap}
        aria-label="깜박마을 지도. 가고 싶은 곳이나 사람을 누르면 걸어간다."
      />
      {ui.kind !== "title" && ui.kind !== "night" && (
        <header className="bv-hud">
          <p>{objective}</p>
          <div>
            <button onClick={() => setUi({ kind: "notes" })} disabled={ui.kind !== "walk"}>
              들은 이야기 {prog.heard.length}/{reasonIds(prog.ch).length}
            </button>
            <button onClick={() => setSound(!sound)}>소리 {sound ? "끄기" : "켜기"}</button>
          </div>
        </header>
      )}

      {ui.kind === "title" && (
        <section className="bv-title">
          <h1>깜박마을</h1>
          <div className="bv-chapters" role="group" aria-label="이야기 고르기">
            {CHAPTER_NOS.map((n) => (
              <button
                key={n}
                aria-pressed={ch === n}
                disabled={restarting || joining || ((unsent || !!(seat && classCh)) && ch !== n)}
                onClick={() => {
                  keepChapter(n);
                  setCh(n);
                  setStartMsg("");
                }}
              >
                {chapterTitle(n)}
              </button>
            ))}
          </div>
          <fieldset className="bv-lock" disabled={restarting}>
            <Join
              seat={seat}
              code={code}
              setCode={setCode}
              onBusy={setJoining}
              onSeat={setSeat}
              onChapter={setClassCh}
            />
          </fieldset>
          <div className="bv-row">
            {resume && (
              <button
                className="bv-main"
                disabled={restarting || joining}
                {...startBy(() => start(resume))}
              >
                이어서 하기
              </button>
            )}
            <button
              className={resume ? "" : "bv-main"}
              disabled={restarting || joining}
              {...startBy(() => void startOver())}
            >
              {resume ? "처음부터" : "마을로 들어가기"}
            </button>
          </div>
          {unsent && (
            <small role="status">
              답을 선생님 화면으로 보내는 중이에요. 다 보내면 다른 장을 고를 수 있어요.
            </small>
          )}
          {startMsg && <p role="status">{startMsg}</p>}
          {elsewhere && (
            <small>
              이 수업에 들어오기 전에 하던 기록이 있어요. 마을로 들어가면 지워지고 처음부터 해요.
            </small>
          )}
          <small>가고 싶은 곳을 누르면 걸어가요. 키보드는 방향키와 스페이스.</small>
          <Link to="/village/teacher">선생님 화면</Link>
        </section>
      )}

      {ui.kind === "talk" && (
        <Talk key={ui.lines[0]?.text} lines={ui.lines} onDone={ui.next} blip={blip} />
      )}

      {ui.kind === "choose" && (
        <section className="bv-panel" role="dialog" aria-label="선택">
          <h2>
            {prog.phase === "gather"
              ? "오늘 밤, 깜박에게 뭐라고 할까?"
              : "친구들 이야기를 듣고 난 지금은?"}
          </h2>
          <div className="bv-two">
            {CHAPTERS[prog.ch].sides.map((id) => (
              <button key={id} onClick={() => setUi({ kind: "reason", choice: id })}>
                <Eye choice={id} />
                <strong>{CHOICES[id].title}</strong>
                <span>{CHOICES[id].detail}</span>
              </button>
            ))}
          </div>
          <button
            className="bv-back"
            onClick={() => (prog.phase === "gather" ? walk() : setUi({ kind: "card" }))}
          >
            {prog.phase === "gather" ? "조금 더 듣고 올게" : "돌아가기"}
          </button>
        </section>
      )}

      {ui.kind === "reason" && (
        <section className="bv-panel" role="dialog" aria-label="까닭 고르기">
          <h2>
            “{CHOICES[ui.choice].title}”
            <br />
            가장 큰 까닭은?
          </h2>
          <div className="bv-list">
            {reasonsFor(prog, ui.choice).map((r) => (
              <button
                key={r}
                onClick={() => {
                  const { choice } = ui;
                  const first = prog.phase === "gather";
                  const next = decide(prog, { choice, reason: r });
                  update(first && seat ? { ...next, room: seat.code } : next);
                  beep(220, 0.5);
                  if (!first) return setUi({ kind: "card" });
                  toStart("down");
                  talk([{ who: "깜박", text: KEEPER.night[choice] }]);
                }}
              >
                <strong>{REASONS[r].label}</strong>
                <span>{NPC_NAMES[REASONS[r].from]}의 이야기</span>
              </button>
            ))}
          </div>
          <button className="bv-back" onClick={() => setUi({ kind: "choose" })}>
            다시 생각하기
          </button>
        </section>
      )}

      {ui.kind === "night" && (
        <button
          className="bv-night"
          autoFocus
          onClick={() => {
            update(dawn(prog));
            toStart("down");
            talk([{ who: "깜박", text: KEEPER.morning }]);
          }}
        >
          <Eye choice={ui.choice} />
          {NIGHT[ui.choice].map((l) => (
            <span key={l}>{l}</span>
          ))}
          <em>누르면 아침이 온다</em>
        </button>
      )}

      {ui.kind === "notes" && (
        <section className="bv-panel" role="dialog" aria-label="들은 이야기">
          <h2>들은 이야기</h2>
          {prog.heard.length === 0 && <p>아직 없다. 머리 위에 점 세 개가 뜬 사람을 찾아가 보자.</p>}
          <ul>
            {prog.heard.map((r) => (
              <li key={r}>
                <strong>{REASONS[r].label}</strong>
                <span>{NPC_NAMES[REASONS[r].from]}</span>
              </li>
            ))}
          </ul>
          <button className="bv-main" autoFocus onClick={walk}>
            마을로 돌아가기
          </button>
        </section>
      )}

      {ui.kind === "card" && prog.first && (
        <Card
          first={prog.first}
          last={prog.last}
          note={
            seat && prog.room !== seat.code
              ? "수업 코드를 넣기 전에 고른 답이라 선생님 화면으로 보내지 않았어요."
              : SEND_TEXT[sendState]
          }
          onAgain={() => setUi({ kind: "choose" })}
          onWalk={walk}
          onTitle={() => {
            setSaved(prog);
            setUi({ kind: "title" });
          }}
        />
      )}
    </main>
  );
}
