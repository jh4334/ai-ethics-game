import { createFileRoute, Link } from "@tanstack/react-router";
import jsQR from "jsqr";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { HARU_HEAD_LINKS } from "@/haru/head";
import { decodeRaise, type RaiseResult } from "@/haru/raise/code";
import { AI_ENDINGS, HARU_ENDINGS, STATS, WEEKS } from "@/haru/raise/data";
import { SAMPLE_RESULTS } from "@/haru/raise/sample";

export const Route = createFileRoute("/haru/teacher")({
  head: () => ({
    meta: [{ title: "하루와 사라진 이름 · 선생님 화면" }],
    links: HARU_HEAD_LINKS,
  }),
  component: TeacherBoard,
});

const OLD_STORE = "haru-teacher-raise"; // 반 구분이 없던 예전 저장 형식
const STORE = "haru-teacher-raise-v2";
const DEFAULT_SESSION = "기본 수업";

/** 반·회차(수업)마다 결과를 따로 보관한다 */
type Store = { current: string; sessions: Record<string, RaiseResult[]> };

const QUESTIONS = [
  "같은 도트로 시작했는데 왜 반마다, 짝마다 전혀 다른 AI가 되었을까?",
  "'인터넷에서 아무거나 긁어오기'를 고른 짝과 고르지 않은 짝의 도트는 무엇이 달랐니?",
  "잠겨서 고를 수 없었던 선택지가 있었니? 그 선택지를 열려면 도트에게 무엇을 가르쳐야 했을까?",
  "5주차에 하루의 이름을 지운 게 도트였다는 걸 알았을 때, 책임은 누구에게 있을까? 도트, 도트를 키운 우리, 도트를 쓴 학교?",
];

function load(): Store {
  const empty: Store = { current: DEFAULT_SESSION, sessions: { [DEFAULT_SESSION]: [] } };
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) {
      const s = JSON.parse(raw) as Store;
      if (s.sessions && s.current && s.sessions[s.current]) return s;
    }
    // 예전 형식(반 구분 없는 배열)이 있으면 '기본 수업'으로 옮긴다
    const old = localStorage.getItem(OLD_STORE);
    if (old)
      return {
        current: DEFAULT_SESSION,
        sessions: { [DEFAULT_SESSION]: JSON.parse(old) as RaiseResult[] },
      };
  } catch {
    /* 읽기 실패 시 빈 저장소 */
  }
  return empty;
}

const haruShort = (id: string) => HARU_ENDINGS.find((e) => e.id === id)?.short ?? id;

function TeacherBoard() {
  const [store, setStore] = useState<Store>({
    current: DEFAULT_SESSION,
    sessions: { [DEFAULT_SESSION]: [] },
  });
  const [demo, setDemo] = useState(false);
  const [newName, setNewName] = useState("");
  const [saveError, setSaveError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [manual, setManual] = useState("");
  const [msg, setMsg] = useState("");
  const [scanning, setScanning] = useState(false);
  const [cmp, setCmp] = useState<[number | null, number | null]>([null, null]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setStore(load());
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(store));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, [store, loaded]);

  const real = store.sessions[store.current] ?? [];
  const results = demo ? SAMPLE_RESULTS : real;

  const accept = useCallback((code: string) => {
    const r = decodeRaise(code);
    if (!r) {
      setMsg("이 QR은 「도트 키우기」 결과가 아니에요.");
      return false;
    }
    setDemo(false); // 실제 결과가 들어오면 예시 화면을 닫는다
    setStore((s) => {
      const list = s.sessions[s.current] ?? [];
      const replaced = list.some((x) => x.team === r.team);
      setMsg(
        replaced
          ? `✅ ${r.team}번 짝 결과를 받았어요. (이 수업에 있던 ${r.team}번 짝 결과를 새 결과로 바꿨어요)`
          : `✅ ${r.team}번 짝 결과를 받았어요.`,
      );
      const next = [...list.filter((x) => x.team !== r.team), r].sort((a, b) => a.team - b.team);
      return { ...s, sessions: { ...s.sessions, [s.current]: next } };
    });
    return true;
  }, []);

  const addSession = () => {
    const name = newName.trim();
    if (!name) return;
    setStore((s) => ({
      current: name,
      sessions: s.sessions[name] ? s.sessions : { ...s.sessions, [name]: [] },
    }));
    setNewName("");
    setDemo(false);
    setCmp([null, null]);
    setMsg(`「${name}」 수업으로 바꿨어요. 이제 받는 결과는 여기에 모여요.`);
  };

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMsg("이 기기에서는 카메라를 쓸 수 없어요. 아래 칸에 결과 코드를 붙여 넣어 주세요.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setScanning(true);
      setMsg("학생 화면의 QR을 카메라에 비춰 주세요.");
    } catch {
      setMsg(
        "카메라 권한이 없어요. 브라우저 주소창에서 카메라를 허용하거나, 결과 코드를 붙여 넣어 주세요.",
      );
    }
  };

  useEffect(() => {
    if (!scanning) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;
    video.srcObject = streamRef.current;
    void video.play();
    let last = "";
    let lastAt = 0;
    const timer = window.setInterval(() => {
      if (video.readyState < 2) return;
      const w = video.videoWidth;
      const h = video.videoHeight;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, w, h);
      const hit = jsQR(ctx.getImageData(0, 0, w, h).data, w, h);
      if (hit?.data && (hit.data !== last || Date.now() - lastAt > 4000)) {
        last = hit.data;
        lastAt = Date.now();
        accept(hit.data);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [scanning, accept]);

  useEffect(() => stop, [stop]);

  const n = results.length;
  const stats = useMemo(() => {
    const count = (f: (r: RaiseResult) => boolean) => results.filter(f).length;
    return {
      ai: AI_ENDINGS.map((e) => ({ e, k: count((r) => r.ai === e.id) })),
      haru: HARU_ENDINGS.map((e) => ({ e, k: count((r) => r.haru === e.id) })),
      weeks: WEEKS.map((w, i) =>
        w.choices.map((c) => ({ c, k: count((r) => r.choices[i] === c.id) })),
      ),
      avg: STATS.map((s) =>
        n ? Math.round(results.reduce((t, r) => t + r.stats[s.k], 0) / n) : 0,
      ),
    };
  }, [results, n]);

  const Bar = ({
    label,
    k,
    total = n,
    color,
  }: {
    label: string;
    k: number;
    total?: number;
    color?: string;
  }) => (
    <div className="bar">
      <span className="lbl">{label}</span>
      <span className="track">
        <span
          className="fill"
          style={{
            width: `${total ? (k / total) * 100 : 0}%`,
            display: "block",
            background: color,
          }}
        />
      </span>
      <span className="val">
        {total === 100 ? k : `${k}짝 (${total ? Math.round((k / total) * 100) : 0}%)`}
      </span>
    </div>
  );

  const a = results.find((r) => r.team === cmp[0]);
  const b = results.find((r) => r.team === cmp[1]);

  return (
    <div className="haru">
      <main className="book">
        <header className="top">
          <span className="chip">선생님</span>
          <h1>도트 키우기 · 우리 반 결과 모으기</h1>
          <span className="goal">
            {demo ? "예시 데이터를 보는 중" : `${store.current} · ${n}짝 모임`}
          </span>
        </header>
        <section className="scene teach">
          <div className="col l">
            <div className="panel session" data-testid="session">
              <h3>지금 받는 수업</h3>
              <select
                value={store.current}
                onChange={(e) => {
                  const name = e.target.value;
                  setStore((s) => ({ ...s, current: name }));
                  setDemo(false);
                  setCmp([null, null]);
                }}
                aria-label="수업 고르기"
              >
                {Object.keys(store.sessions).map((name) => (
                  <option key={name} value={name}>
                    {name} ({store.sessions[name]?.length ?? 0}짝)
                  </option>
                ))}
              </select>
              <form
                className="newsession"
                onSubmit={(e) => {
                  e.preventDefault();
                  addSession();
                }}
              >
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="새 수업 이름 (예: 5-1 1차시)"
                  aria-label="새 수업 이름"
                  data-testid="new-session"
                />
                <button className="btn ghost" type="submit">
                  만들기
                </button>
              </form>
              <p className="muted">
                반이나 차시가 바뀌면 새 수업을 만드세요. 결과가 섞이지 않아요.
              </p>
            </div>
            {saveError && (
              <p className="warnline" role="alert">
                ⚠️ 이 기기에 결과를 저장하지 못했어요. 브라우저의 시크릿 모드나 저장 공간을 확인해
                주세요.
              </p>
            )}
            <div className="btnrow">
              {scanning ? (
                <button className="btn ghost" onClick={stop}>
                  카메라 끄기
                </button>
              ) : (
                <button className="btn" onClick={start}>
                  📷 QR 찍기 시작
                </button>
              )}
            </div>
            <video
              ref={videoRef}
              playsInline
              muted
              style={{ display: scanning ? "block" : "none" }}
            />
            <canvas ref={canvasRef} style={{ display: "none" }} />
            <p className="muted" role="status" data-testid="msg">
              {msg ||
                "학생 화면 결말의 QR을 찍으면 결과가 이 기기에만 모입니다. 서버로 보내지 않아요."}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (accept(manual)) setManual("");
              }}
            >
              <label className="muted" htmlFor="manual">
                카메라가 안 되면 결과 코드 붙여 넣기
              </label>
              <input
                id="manual"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                placeholder="HARU2.…"
                data-testid="manual"
              />
            </form>
            <div className="panel">
              <h3>받은 짝 ({n})</h3>
              {n ? (
                <table className="teams">
                  <thead>
                    <tr>
                      <th>짝</th>
                      <th>도트</th>
                      <th>하루</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r) => (
                      <tr key={r.team}>
                        <td>{r.team}</td>
                        <td>{AI_ENDINGS.find((e) => e.id === r.ai)?.title}</td>
                        <td>{haruShort(r.haru)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="muted">아직 받은 결과가 없어요.</p>
              )}
            </div>
            <div className="btnrow">
              <button
                className="btn ghost"
                onClick={() => {
                  setDemo((v) => !v);
                  setCmp([null, null]);
                }}
                data-testid="demo"
              >
                {demo ? "예시 닫고 실제 결과 보기" : "예시 데이터 보기"}
              </button>
              <button
                className="btn ghost"
                disabled={demo || real.length === 0}
                onClick={() => {
                  if (
                    window.confirm(
                      `「${store.current}」 수업에 모은 결과 ${real.length}건을 지울까요? 되돌릴 수 없어요.`,
                    )
                  ) {
                    setStore((s) => ({ ...s, sessions: { ...s.sessions, [s.current]: [] } }));
                    setCmp([null, null]);
                  }
                }}
              >
                이 수업 결과 지우기
              </button>
            </div>
            <Link to="/haru" className="muted">
              ← 학생 화면으로
            </Link>
          </div>

          <div className="col r">
            {demo && (
              <p className="demobanner" data-testid="demo-banner">
                👀 지금은 <b>예시 데이터</b>를 보고 있어요. 「{store.current}」에 모은 실제 결과{" "}
                {real.length}건은 그대로 저장되어 있어요.
              </p>
            )}
            <div className="panel">
              <h3>우리 반 도트들은 어떤 AI가 되었나</h3>
              {stats.ai.map(({ e, k }) => (
                <Bar key={e.id} label={`${e.emoji} ${e.title}`} k={k} />
              ))}
            </div>

            <div className="panel">
              <h3>하루는 어떻게 되었나</h3>
              {stats.haru.map(({ e, k }) => (
                <Bar key={e.id} label={e.short} k={k} color="var(--pencil)" />
              ))}
            </div>

            <div className="panel">
              <h3>주차별 갈림길 — 우리 반은 어디로 갔나</h3>
              <div className="path" data-testid="flow">
                {WEEKS.map((w, i) => (
                  <div key={w.n} className="pcol">
                    <span className="pw">
                      {w.n}주 · {w.title}
                    </span>
                    {stats.weeks[i]?.map(({ c, k }) => (
                      <span
                        key={c.id}
                        className={`pnode ${k ? "mine" : ""}`}
                        style={{ opacity: n ? 0.35 + 0.65 * (k / n) : 0.4 }}
                      >
                        <b>{n ? Math.round((k / n) * 100) : 0}%</b> {c.text}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <h3>도트 능력치 평균</h3>
              {STATS.map((s, i) => (
                <Bar
                  key={s.k}
                  label={`${s.icon} ${s.label}`}
                  k={stats.avg[i] ?? 0}
                  total={100}
                  color={s.color}
                />
              ))}
            </div>

            <div className="panel">
              <h3>두 짝의 도트 나란히 보기</h3>
              <div className="btnrow" style={{ alignItems: "center" }}>
                {[0, 1].map((side) => (
                  <select
                    key={side}
                    value={cmp[side] ?? ""}
                    onChange={(e) => {
                      const v = e.target.value ? Number(e.target.value) : null;
                      setCmp((c) => (side === 0 ? [v, c[1]] : [c[0], v]));
                    }}
                    style={{
                      font: "inherit",
                      padding: "6px 10px",
                      border: "2px solid var(--ink)",
                      borderRadius: 8,
                      minHeight: 40,
                    }}
                  >
                    <option value="">짝 고르기</option>
                    {results.map((r) => (
                      <option key={r.team} value={r.team}>
                        {r.team}번 짝
                      </option>
                    ))}
                  </select>
                ))}
              </div>
              {a && b ? (
                <div className="cmp" style={{ marginTop: 10 }}>
                  {[a, b].map((r) => (
                    <div key={r.team}>
                      <p style={{ margin: "0 0 6px", fontWeight: "bold" }}>
                        {r.team}번 짝 · {AI_ENDINGS.find((e) => e.id === r.ai)?.title}
                      </p>
                      {STATS.map((s) => (
                        <Bar
                          key={s.k}
                          label={s.label}
                          k={r.stats[s.k]}
                          total={100}
                          color={s.color}
                        />
                      ))}
                      <ol
                        className="muted"
                        style={{ margin: "6px 0 0", paddingLeft: 20, listStyle: "decimal" }}
                      >
                        {WEEKS.map((w, i) => (
                          <li key={w.n}>{w.choices.find((c) => c.id === r.choices[i])?.text}</li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted">
                  서로 다른 AI가 된 두 짝을 골라 화면에 띄우고, 두 도트의 길이 처음 갈라진 주차를
                  학생이 먼저 찾게 해 보세요.
                </p>
              )}
            </div>

            <div className="panel">
              <h3>토론 질문</h3>
              <ol style={{ margin: 0, paddingLeft: 22, lineHeight: 1.8, listStyle: "decimal" }}>
                {QUESTIONS.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
