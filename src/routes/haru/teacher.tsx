import { createFileRoute, Link } from "@tanstack/react-router";
import jsQR from "jsqr";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { COLS, ITEM_COUNT, REVEAL, ROWS } from "@/haru/data";
import { HARU_HEAD_LINKS } from "@/haru/head";
import { decodeResult, hiddenRatio, type Ch1Result } from "@/haru/result-code";

export const Route = createFileRoute("/haru/teacher")({
  head: () => ({
    meta: [{ title: "하루와 사라진 이름 · 선생님 화면" }],
    links: HARU_HEAD_LINKS,
  }),
  component: TeacherBoard,
});

const STORE = "haru-teacher-ch1";

const QUESTIONS = [
  "이 물건을 돌려주는 데 꼭 필요했던 칸은 무엇이었니? 누가 그 칸을 볼 필요가 있었니?",
  "두 짝의 게시판 표에서 실제로 달라진 칸 하나를 짚어 보자. 그 칸 때문에 누가 도움을 받고 누가 불편했을까?",
  "원본을 파쇄한 짝과 잠가 둔 짝은 각각 무엇을 지키고 무엇을 치렀을까?",
];

function load(): Ch1Result[] {
  try {
    const raw = localStorage.getItem(STORE);
    return raw ? (JSON.parse(raw) as Ch1Result[]) : [];
  } catch {
    return [];
  }
}

function sample(): Ch1Result[] {
  const col = (k: string) => COLS.findIndex((c) => c.k === k);
  const all = (0b111111 as number) >>> 0;
  const mk = (cols: string[], extra: Record<string, number> = {}) => {
    const m = COLS.map(() => 0);
    cols.forEach((k) => (m[col(k)] = all));
    Object.entries(extra).forEach(([k, v]) => (m[col(k)] = v));
    return m;
  };
  return [
    {
      team: 1,
      markKept: true,
      returned: 5,
      direct: 5,
      leaks: 0,
      original: "box",
      tests: 3,
      sentencesOk: true,
      board: mk(["name", "addr", "phone", "memo"]),
      desk: mk(["addr", "memo"]),
    },
    {
      team: 2,
      markKept: true,
      returned: 5,
      direct: 5,
      leaks: 7,
      original: "shred",
      tests: 1,
      sentencesOk: true,
      board: mk([]),
      desk: mk([]),
    },
    {
      team: 3,
      markKept: false,
      returned: 3,
      direct: 3,
      leaks: 0,
      original: "shred",
      tests: 2,
      sentencesOk: false,
      board: mk(["name", "mark", "addr", "phone", "memo"]),
      desk: mk(["mark", "addr", "memo"]),
    },
    {
      team: 4,
      markKept: true,
      returned: 5,
      direct: 3,
      leaks: 2,
      original: "box",
      tests: 4,
      sentencesOk: true,
      board: mk(["name", "addr", "phone", "memo"], { mark: 0b000011 }),
      desk: mk(["memo"]),
    },
    {
      team: 5,
      markKept: true,
      returned: 5,
      direct: 5,
      leaks: 1,
      original: "shred",
      tests: 2,
      sentencesOk: true,
      board: mk(["addr", "phone", "memo"]),
      desk: mk(["addr", "memo"]),
    },
  ];
}

function TeacherBoard() {
  const [results, setResults] = useState<Ch1Result[]>([]);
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
    const r = decodeResult(code);
    if (!r) {
      setMsg("이 QR은 「하루와 사라진 이름」 1장 결과가 아니에요.");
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
    const cnt = (f: (r: Ch1Result) => boolean) => results.filter(f).length;
    const avg = (arr: number[][]) =>
      COLS.map((_, i) => (arr.length ? arr.reduce((s, a) => s + (a[i] ?? 0), 0) / arr.length : 0));
    return {
      box: cnt((r) => r.original === "box"),
      kept: cnt((r) => r.markKept),
      allBack: cnt((r) => r.returned === ITEM_COUNT),
      noLeak: cnt((r) => r.leaks === 0),
      both: cnt((r) => r.returned === ITEM_COUNT && r.leaks === 0),
      flow: {
        keptBox: cnt((r) => r.markKept && r.original === "box"),
        keptShred: cnt((r) => r.markKept && r.original === "shred"),
        lostBox: cnt((r) => !r.markKept && r.original === "box"),
        lostShred: cnt((r) => !r.markKept && r.original === "shred"),
      },
      boardHide: avg(results.map((r) => hiddenRatio(r.board))),
      deskHide: avg(results.map((r) => hiddenRatio(r.desk))),
    };
  }, [results]);

  const Bar = ({
    label,
    k,
    total = n,
    warm = false,
    ratio = false,
  }: {
    label: string;
    k: number;
    total?: number;
    warm?: boolean;
    ratio?: boolean;
  }) => (
    <div className="bar">
      <span className="lbl">{label}</span>
      <span className="track">
        <span
          className={`fill ${warm ? "warm" : ""}`}
          style={{ width: `${total ? (k / total) * 100 : 0}%`, display: "block" }}
        />
      </span>
      <span className="val">
        {ratio ? `${k}%` : `${k}짝 (${total ? Math.round((k / total) * 100) : 0}%)`}
      </span>
    </div>
  );
  const Node = ({ title, k }: { title: string; k: number }) => (
    <div className={`node ${k ? "" : "zero"}`}>
      <b>{k}</b>
      {title}
    </div>
  );
  const Mini = ({ mask }: { mask: number[] }) => (
    <table className="mini">
      <thead>
        <tr>
          {COLS.map((c) => (
            <th key={c.k}>{c.label.slice(0, 2)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ROWS.map((r, ri) => (
          <tr key={r.id}>
            {COLS.map((c, ci) => (
              <td
                key={c.k}
                className={(mask[ci] ?? 0) & (1 << ri) ? "h" : ""}
                title={`${r.who} · ${c.label}`}
              />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
  const a = results.find((r) => r.team === cmp[0]);
  const b = results.find((r) => r.team === cmp[1]);

  return (
    <div className="haru">
      <main className="book">
        <header className="top">
          <span className="chip">선생님</span>
          <h1>1장 결과 모으기 · 우리 반 사건책</h1>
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
                "학생 화면 마지막의 QR을 찍으면 결과가 이 기기에만 모입니다. 서버로 보내지 않아요."}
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
                placeholder="HARU1.…"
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
                      <th>돌아감</th>
                      <th>노출</th>
                      <th>✎17</th>
                      <th>원본</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r) => (
                      <tr key={r.team}>
                        <td>{r.team}</td>
                        <td>
                          {r.returned}/{ITEM_COUNT}
                        </td>
                        <td>{r.leaks}</td>
                        <td>{r.markKept ? "남김" : "지움"}</td>
                        <td>{r.original === "box" ? "🔒" : "✂"}</td>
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
              <h3>우리 반은 어떤 길을 걸었나</h3>
              <div className="flow" data-testid="flow">
                <Node title="표를 확정한 짝" k={n} />
                <div className="stack">
                  <Node title="스케치북 표식 남김" k={stats.kept} />
                  <Node title="스케치북 표식 지움" k={n - stats.kept} />
                </div>
                <div className="stack">
                  <Node title="남김 → 원본 잠금 🔒" k={stats.flow.keptBox} />
                  <Node title="남김 → 원본 파쇄 ✂" k={stats.flow.keptShred} />
                  <Node title="지움 → 원본 잠금 🔒" k={stats.flow.lostBox} />
                  <Node title="지움 → 원본 파쇄 ✂" k={stats.flow.lostShred} />
                </div>
              </div>
            </div>

            <div className="panel">
              <h3>결과</h3>
              <Bar label="물건 모두 돌려줌" k={stats.allBack} />
              <Bar label="정보 노출 0곳" k={stats.noLeak} />
              <Bar label="둘 다 해냄" k={stats.both} warm />
              <Bar label={`원본 ${REVEAL.box.label}`} k={stats.box} />
              <Bar label={`원본 ${REVEAL.shred.label}`} k={n - stats.box} />
            </div>

            <div className="panel">
              <h3>칸마다 가린 비율 (평균)</h3>
              <div className="cmp">
                <div>
                  <p className="muted">복도 게시판</p>
                  {COLS.map((c, i) => (
                    <Bar
                      key={c.k}
                      label={c.label}
                      k={Math.round((stats.boardHide[i] ?? 0) * 100)}
                      total={100}
                      ratio
                      warm={c.k === "mark"}
                    />
                  ))}
                </div>
                <div>
                  <p className="muted">선생님 책상</p>
                  {COLS.map((c, i) => (
                    <Bar
                      key={c.k}
                      label={c.label}
                      k={Math.round((stats.deskHide[i] ?? 0) * 100)}
                      total={100}
                      ratio
                      warm={c.k === "mark"}
                    />
                  ))}
                </div>
              </div>
              <p className="muted">
                모든 짝의 표를 합쳐, 값이 있는 칸 중 몇 %를 가렸는지 보여 줍니다.
              </p>
            </div>

            <div className="panel">
              <h3>두 짝 나란히 보기</h3>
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
                      <p style={{ margin: "0 0 4px", fontWeight: "bold" }}>
                        {r.team}번 짝 · 돌아감 {r.returned}/{ITEM_COUNT} · 노출 {r.leaks}
                      </p>
                      <p className="muted">복도 게시판 (검은 칸 = 가림)</p>
                      <Mini mask={r.board} />
                      <p className="muted" style={{ marginTop: 6 }}>
                        원본: {REVEAL[r.original].label} · 표식 ✎17 {r.markKept ? "남김" : "지움"}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted">
                  서로 다른 선택을 한 두 짝을 골라 화면에 띄우고, 실제로 달라진 칸 하나를 학생이
                  먼저 짚게 해 보세요.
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
