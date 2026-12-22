import { createFileRoute, Link } from "@tanstack/react-router";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { LessonFlow } from "@/village/LessonFlow";
import { Eye } from "@/village/parts";
import {
  closeRoom,
  endRoom,
  fetchTally,
  loadRoom,
  ONLINE,
  openRoom,
  saveRoom,
  setRoomChapter,
  type LiveTally,
  type Room,
} from "@/village/room";
import { keepChapter, loadChapter } from "@/village/state";
import {
  CHAPTER_NOS,
  CHAPTERS,
  chapterTitle,
  CHOICES,
  REASON_IDS,
  REASONS,
  type ChapterNo,
  type Choice,
} from "@/village/story";
import {
  add,
  emptyTally,
  parseTally,
  sideTotal,
  tallyKey,
  type Counts,
  type Tally,
} from "@/village/tally";
import villageCss from "@/village/village.css?url";

export const Route = createFileRoute("/village/teacher")({
  head: () => ({
    meta: [{ title: "깜박마을 · 선생님 화면" }],
    links: [{ rel: "stylesheet", href: villageCss }],
  }),
  component: Teacher,
});

type Sides = readonly [Choice, Choice];
/** 막대와 점의 색은 어느 장이든 첫째 선택, 둘째 선택 순서다 */
const tone = (i: number) => (i ? "bt-closed" : "bt-open");
const POLL_MS = 3000;

/** waiting: 집계를 아직 한 번도 못 받아서 0명인지 알 수 없다 */
function Bar({
  label,
  counts,
  waiting,
  sides,
}: {
  label: string;
  counts: Counts;
  waiting: boolean;
  sides: Sides;
}) {
  return (
    <>
      <h2>{label}</h2>
      <p className="bt-sum">
        {sides.map((s, i) => (
          <span key={s}>
            <i className={tone(i)} />
            {CHOICES[s].short} {waiting ? "–" : sideTotal(counts, s)}명
          </span>
        ))}
      </p>
      <div className="bt-bar" aria-hidden="true">
        {sides.map((s, i) => {
          const n = sideTotal(counts, s);
          return n > 0 && <div key={s} className={tone(i)} style={{ flex: `${n} 1 0` }} />;
        })}
      </div>
    </>
  );
}

/** 인쇄하거나 PDF로 저장할 때만 보이는 한 장. 수업을 닫으면 결과가 지워지므로 남겨 둘 수 있게 한다. */
function Record({
  ch,
  tally,
  waiting,
  moved,
  code,
  day,
}: {
  ch: ChapterNo;
  tally: Tally;
  /** 집계를 아직 못 받았다: 0명이 아니라 모르는 것이다 */
  waiting: boolean;
  moved: number | null;
  code: string | null;
  day: string;
}) {
  return (
    <section className="bt-record">
      <h1>깜박마을 {chapterTitle(ch)} · 우리 반의 기록</h1>
      <p>
        {day} · {code ? `수업 코드 ${code}` : "손들기로 셈"}
      </p>
      {waiting && <p>집계를 아직 받지 못해 아래 숫자는 비어 있습니다.</p>}
      <table>
        <thead>
          <tr>
            <th scope="col">고른 것과 까닭</th>
            <th scope="col">토론 전</th>
            <th scope="col">토론 후</th>
          </tr>
        </thead>
        {CHAPTERS[ch].sides.map((s) => (
          <tbody key={s}>
            <tr className="bt-side">
              <th scope="row">{CHOICES[s].title}</th>
              <td>{sideTotal(tally.before, s)}명</td>
              <td>{sideTotal(tally.after, s)}명</td>
            </tr>
            {REASON_IDS.filter((r) => REASONS[r].side === s).map((r) => (
              <tr key={r}>
                <th scope="row">{REASONS[r].label}</th>
                <td>{tally.before[r]}</td>
                <td>{tally.after[r]}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
      {moved !== null && <p>토론 뒤에 선택을 바꾼 사람 {moved}명</p>}
      <p>이름은 받지 않았고, 기기 한 대를 한 명으로 셌습니다.</p>
      <h2>수업 메모</h2>
      <div className="bt-memo" />
    </section>
  );
}

type LinkState = "ok" | "lost" | "gone";
type Sheet = { ch: ChapterNo; tally: Tally; moved: number | null };

function useLive(room: Room | null, ch: ChapterNo) {
  // 어느 수업, 어느 장의 숫자인지 함께 둔다
  const [live, setLive] = useState<{ of: string; tally: LiveTally } | null>(null);
  const of = room ? `${room.code}/${ch}` : "";
  const [link, setLink] = useState<LinkState>("ok");
  useEffect(() => {
    setLive(null);
    setLink("ok");
    if (!room) return;
    let off = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (!document.hidden) {
        try {
          const t = await fetchTally(room, ch);
          if (off) return;
          if (!t) {
            setLive(null);
            return setLink("gone");
          }
          setLive({ of, tally: t });
          setLink("ok");
        } catch {
          if (off) return;
          setLink("lost");
        }
      }
      timer = setTimeout(tick, POLL_MS);
    };
    void tick();
    return () => {
      off = true;
      clearTimeout(timer);
    };
    // of는 room과 ch로 정해진다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, ch]);
  // 수업이나 장이 바뀐 첫 화면에서 앞의 숫자를 보이지 않는다
  return { live: live && live.of === of ? live.tally : null, link };
}

function RoomSign({
  room,
  ch,
  link,
  waiting,
}: {
  room: Room;
  ch: ChapterNo;
  link: LinkState;
  waiting: boolean;
}) {
  // 어느 수업의 QR인지 함께 둔다. 수업이 바뀐 첫 화면에 앞 수업 QR이 보이지 않게.
  const [qr, setQr] = useState({ code: "", img: "" });
  const url = `${window.location.origin}/village?c=${room.code}&ch=${ch}`;
  useEffect(() => {
    let off = false;
    QRCode.toDataURL(url, { margin: 1, width: 360 }).then(
      (img) => !off && setQr({ code: room.code, img }),
      () => !off && setQr({ code: "", img: "" }),
    );
    return () => {
      off = true;
    };
  }, [url, room.code]);
  const img = qr.code === room.code ? qr.img : "";
  if (link === "gone")
    return (
      <section className="bt-room">
        <p role="status">지워진 수업입니다. 위의 ‘새 코드’를 눌러 새 수업을 열어 주세요.</p>
      </section>
    );
  return (
    <section className="bt-room">
      {img && <img src={img} alt="학생 화면으로 가는 QR 코드" />}
      <div>
        <h2>수업 코드</h2>
        <strong>
          {room.code.slice(0, 3)} {room.code.slice(3)}
        </strong>
        <p>학생이 QR을 찍거나 숫자를 넣으면 ‘{chapterTitle(ch)}’ 이야기가 열립니다.</p>
        <p role="status">
          {link === "lost" &&
            (waiting
              ? "연결이 끊겨 집계를 아직 받지 못했습니다. 다시 받는 중입니다."
              : "연결이 끊겼습니다. 아래는 마지막으로 받은 숫자입니다.")}
        </p>
      </div>
    </section>
  );
}

function Teacher() {
  const [ch, setCh] = useState<ChapterNo>(1);
  const { sides, questions } = CHAPTERS[ch];
  const [hand, setHand] = useState<Tally>(emptyTally);
  const [room, setRoom] = useState<Room | null>(null);
  const [round, setRound] = useState<keyof Tally>("before");
  const [q, setQ] = useState(0);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [day, setDay] = useState("");
  const { live, link } = useLive(room, ch);
  /** 수업 코드를 만드는 도중 손들기로 바꾸면, 늦게 온 코드는 버린다 */
  const ticket = useRef(0);
  useEffect(
    () => () => {
      ticket.current = -1;
    },
    [],
  );

  useEffect(() => {
    setCh(loadChapter());
    if (ONLINE) setRoom(loadRoom());
  }, []);
  // 학생이 코드만 넣어도 이 장으로 열리게, 수업에 지금 하는 장을 적어 둔다. 실패하면 다시 한다.
  useEffect(() => {
    if (!room) return;
    let off = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = () =>
      setRoomChapter(room, ch).catch(() => {
        if (!off) timer = setTimeout(attempt, 5000);
      });
    void attempt();
    return () => {
      off = true;
      clearTimeout(timer);
    };
  }, [room, ch]);
  // 손들기로 센 숫자는 장마다 따로다
  useEffect(() => {
    let kept = emptyTally();
    try {
      kept = parseTally(localStorage.getItem(tallyKey(ch)));
    } catch {
      // 저장이 막힌 브라우저
    }
    setHand(kept);
    setRound("before");
    setQ(0);
  }, [ch]);
  const save = (t: Tally) => {
    setHand(t);
    try {
      localStorage.setItem(tallyKey(ch), JSON.stringify(t));
    } catch {
      // 저장이 막혀도 이 화면에서는 셀 수 있다
    }
  };

  const open = async () => {
    if (
      room &&
      !window.confirm(
        "새 코드로 바꿀까요? 지금 수업은 닫히고 결과는 지워져요. 남기려면 먼저 ‘기록 저장’을 눌러 주세요.",
      )
    )
      return;
    if (ticket.current < 0) ticket.current = 0;
    const mine = ++ticket.current;
    setBusy(true);
    setMsg("");
    try {
      const r = await openRoom();
      if (mine !== ticket.current || ticket.current < 0) return;
      if (room) void endRoom(room);
      saveRoom(r);
      setRoom(r);
      setRound("before");
    } catch {
      if (mine !== ticket.current) return;
      setMsg("수업을 열지 못했습니다. 인터넷을 확인하거나 손들기로 세어 주세요.");
    }
    setBusy(false);
  };
  const toHand = () => {
    if (
      !window.confirm(
        "손들기로 바꿀까요? 지금 수업은 닫히고 결과는 지워져요. 남기려면 먼저 ‘기록 저장’을 눌러 주세요.",
      )
    )
      return;
    ticket.current++;
    setBusy(false);
    if (room) {
      void endRoom(room);
      closeRoom(room);
    }
    if (
      sides.some((s) => sideTotal(hand.before, s) + sideTotal(hand.after, s) > 0) &&
      window.confirm("예전에 손들기로 센 숫자가 남아 있어요. 지우고 0부터 셀까요?")
    )
      save(emptyTally());
    setRound("before");
    setRoom(null);
  };
  const resetHand = () => {
    if (!window.confirm("센 숫자를 모두 지울까요? 되돌릴 수 없어요.")) return;
    save(emptyTally());
    setRound("before");
  };

  const waiting = !!room && !live;
  const tally: Tally = room ? (live ?? emptyTally()) : hand;
  /** 같은 수업(또는 손들기)에서 다른 장도 했으면 그 기록도 함께 인쇄한다 */
  const [more, setMore] = useState<Sheet[]>([]);
  const print = async () => {
    const others: Sheet[] = [];
    setMsg("");
    for (const n of CHAPTER_NOS) {
      if (n === ch) continue;
      try {
        const t = room ? await fetchTally(room, n) : parseTally(localStorage.getItem(tallyKey(n)));
        if (!t) continue;
        const voted = CHAPTERS[n].sides.some(
          (s) => sideTotal(t.before, s) + sideTotal(t.after, s) > 0,
        );
        if (voted) others.push({ ch: n, tally: t, moved: room ? (t as LiveTally).moved : null });
      } catch {
        setMsg(`${chapterTitle(n)}의 기록은 받지 못해 빠졌습니다. 다시 눌러 주세요.`);
      }
    }
    // 인쇄 창이 뜨기 전에 날짜와 다른 장의 기록이 종이에 들어가 있어야 한다
    flushSync(() => {
      setDay(new Date().toLocaleDateString("ko-KR", { dateStyle: "long" }));
      setMore(others);
    });
    window.print();
  };

  return (
    <main className="bt">
      <header>
        <h1>우리 반의 밤</h1>
        <div className="bt-tools">
          <button aria-pressed={round === "before"} onClick={() => setRound("before")}>
            토론 전
          </button>
          <button aria-pressed={round === "after"} onClick={() => setRound("after")}>
            토론 후
          </button>
          {ONLINE && (
            <button onClick={open} disabled={busy}>
              {busy ? "여는 중" : room ? "새 코드" : "수업 코드 만들기"}
            </button>
          )}
          {room ? (
            <button onClick={toHand}>손들기로 세기</button>
          ) : (
            <button onClick={resetHand}>숫자 지우기</button>
          )}
          <button onClick={() => void print()} disabled={waiting}>
            기록 저장
          </button>
          <Link to="/village/guide">수업 안내</Link>
          <Link to="/village">학생 화면</Link>
        </div>
      </header>
      <div className="bt-tools bt-chapters" role="group" aria-label="이야기 고르기">
        {CHAPTER_NOS.map((n) => (
          <button
            key={n}
            aria-pressed={ch === n}
            onClick={() => {
              keepChapter(n);
              setCh(n);
            }}
          >
            {chapterTitle(n)}
          </button>
        ))}
      </div>
      {msg && <p role="alert">{msg}</p>}
      <Record
        ch={ch}
        tally={tally}
        waiting={waiting}
        moved={live ? live.moved : null}
        code={room?.code ?? null}
        day={day}
      />
      {more.map((m) => (
        <Record
          key={m.ch}
          ch={m.ch}
          tally={m.tally}
          waiting={false}
          moved={m.moved}
          code={room?.code ?? null}
          day={day}
        />
      ))}
      {room && <RoomSign room={room} ch={ch} link={link} waiting={waiting} />}

      <Bar label="토론 전" counts={tally.before} waiting={waiting} sides={sides} />
      {round === "after" && (
        <Bar label="토론 후" counts={tally.after} waiting={waiting} sides={sides} />
      )}
      {round === "after" && live && <p className="bt-moved">선택을 바꾼 사람 {live.moved}명</p>}

      <h2>{round === "before" ? "토론 전" : "토론 후"}에 고른 까닭</h2>
      <div className="bt-cols">
        {sides.map((s) => (
          <section key={s}>
            <h2>
              <Eye choice={s} />
              {CHOICES[s].title}
            </h2>
            {REASON_IDS.filter((r) => REASONS[r].side === s).map((r) => (
              <div className="bt-reason" key={r}>
                <span>{REASONS[r].label}</span>
                {!room && (
                  <button
                    aria-label={`${REASONS[r].label}: 한 명 빼기`}
                    disabled={!tally[round][r]}
                    onClick={() => save(add(tally, round, r, -1))}
                  >
                    −
                  </button>
                )}
                <output>{waiting ? "–" : tally[round][r]}</output>
                {!room && (
                  <button
                    aria-label={`${REASONS[r].label}: 한 명 더하기`}
                    onClick={() => save(add(tally, round, r, 1))}
                  >
                    +
                  </button>
                )}
              </div>
            ))}
          </section>
        ))}
      </div>

      <section className="bt-q">
        <h2>
          이야기 나눌 질문 {q + 1}/{questions.length}
        </h2>
        <p>{questions[q]}</p>
        <button onClick={() => setQ((q + 1) % questions.length)}>다음 질문</button>
      </section>

      <details>
        <summary>40분 수업 흐름</summary>
        <LessonFlow />
        <p>
          {ONLINE
            ? "수업 코드를 쓰면 기기 한 대가 한 표입니다. 이름은 받지 않고, 임의로 만든 기기 번호와 고른 답만 저장합니다. 30일이 지난 수업은 다음 수업을 열 때 지웁니다."
            : "학생의 이름이나 답은 전송되지 않습니다. 센 숫자는 이 기기에만 남습니다."}
        </p>
      </details>
    </main>
  );
}
