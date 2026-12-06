import { createFileRoute, Link } from "@tanstack/react-router";
import jsQR from "jsqr";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { HARU_HEAD_LINKS } from "@/haru/head";
import { decodeRaise, type RaiseResult } from "@/haru/raise/code";
import { AI_ENDINGS, HARU_ENDINGS, STATS, WEEKS } from "@/haru/raise/data";

export const Route = createFileRoute("/haru/teacher")({
  head: () => ({
    meta: [{ title: "하루와 사라진 이름 · 선생님 화면" }],
    links: HARU_HEAD_LINKS,
  }),
  component: TeacherBoard,
});

const STORE = "haru-teacher-raise";

const QUESTIONS = [
  "같은 도트로 시작했는데 왜 반마다, 짝마다 전혀 다른 AI가 되었을까?",
  "'인터넷에서 아무거나 긁어오기'를 고른 짝과 고르지 않은 짝의 도트는 무엇이 달랐니?",
  "잠겨서 고를 수 없었던 선택지가 있었니? 그 선택지를 열려면 도트에게 무엇을 가르쳐야 했을까?",
  "5주차에 하루의 이름을 지운 게 도트였다는 걸 알았을 때, 책임은 누구에게 있을까? 도트, 도트를 키운 우리, 도트를 쓴 학교?",
];

function load(): RaiseResult[] {
  try {
    const raw = localStorage.getItem(STORE);
    return raw ? (JSON.parse(raw) as RaiseResult[]) : [];
  } catch {
    return [];
  }
}

function sample(): RaiseResult[] {
  const st = (smart: number, fair: number, privacy: number, honest: number, trust: number) => ({
    smart,
    fair,
    privacy,
    honest,
    trust,
  });
  return [
    { team: 1, ai: "librarian", haru: "home", choices: "aaacab", stats: st(58, 62, 66, 60, 71) },
    { team: 2, ai: "tower", haru: "spotlight", choices: "bbbcba", stats: st(88, 33, 12, 31, 22) },
    { team: 3, ai: "clumsy", haru: "home", choices: "ccabcb", stats: st(36, 55, 61, 58, 60) },
    { team: 4, ai: "scale", haru: "left", choices: "bbccbb", stats: st(70, 18, 24, 22, 14) },
    { team: 5, ai: "growing", haru: "blank", choices: "aacbab", stats: st(52, 48, 51, 47, 49) },
    { team: 6, ai: "liar", haru: "left", choices: "cbbcba", stats: st(66, 38, 35, 18, 20) },
  ];
}

function TeacherBoard() {
  const [results, setResults] = useState<RaiseResult[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [manual, setManual] = useState("");
  const [msg, setMsg] = useState("");
  const [scanning, setScanning] = useState(false);
  const [cmp, setCmp] = useState<[number | null, number | null]>([null, null]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setResults(load());
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(results));
    } catch {
      /* 저장 불가 */
    }
  }, [results, loaded]);

  const accept = useCallback((code: string) => {
    const r = decodeRaise(code);
    if (!r) {
      setMsg("이 QR은 「도트 키우기」 결과가 아니에요.");
      return false;
    }
    setResults((rs) => [...rs.filter((x) => x.team !== r.team), r].sort((a, b) => a.team - b.team));
    setMsg(`✅ ${r.team}번 짝 결과를 받았어요.`);
    return true;
  }, []);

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
          <span className="goal">{n}짝 모임</span>
        </header>
        <section className="scene teach">
          <div className="col l">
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
                        <td>{HARU_ENDINGS.find((e) => e.id === r.haru)?.title.split(",")[0]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="muted">아직 받은 결과가 없어요.</p>
              )}
            </div>
            <div className="btnrow">
              <button className="btn ghost" onClick={() => setResults(sample())}>
                예시 데이터 보기
              </button>
              <button
                className="btn ghost"
                onClick={() => {
                  if (window.confirm("모은 결과를 모두 지울까요? 되돌릴 수 없어요.")) {
                    setResults([]);
                    setCmp([null, null]);
                  }
                }}
              >
                모두 지우기
              </button>
            </div>
            <Link to="/haru" className="muted">
              ← 학생 화면으로
            </Link>
          </div>

          <div className="col r">
            <div className="panel">
              <h3>우리 반 도트들은 어떤 AI가 되었나</h3>
              {stats.ai.map(({ e, k }) => (
                <Bar key={e.id} label={`${e.emoji} ${e.title}`} k={k} />
              ))}
            </div>

            <div className="panel">
              <h3>하루는 어떻게 되었나</h3>
              {stats.haru.map(({ e, k }) => (
                <Bar
                  key={e.id}
                  label={e.title.split(",")[0] ?? e.title}
                  k={k}
                  color="var(--pencil)"
                />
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
