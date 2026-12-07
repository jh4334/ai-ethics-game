import type { Choice } from "./data";
import { VISITS, visitFor, WEEK1, type VisitId } from "./story";

type Box = { key: string; x: number; y: number; w: number; label: string };

const W = 1080;
const H = 440;
const BH = 34;
const firsts = WEEK1["first"]?.opts ?? [];
const decides = WEEK1["decide"]?.opts ?? [];
const VISIT_IDS: VisitId[] = ["ticket", "sketch", "rumor"];

const colA: Box[] = firsts.map((o, i) => ({
  key: `first:${o.id}`,
  x: 130,
  y: 80 + i * 138,
  w: 120,
  label: o.word,
}));
const colB: (Box & { from: string })[] = firsts.flatMap((f, i) =>
  (WEEK1[f.to ?? ""]?.opts ?? []).map((o, j) => ({
    key: `${f.to}:${o.id}`,
    from: `first:${f.id}`,
    x: 320,
    y: 38 + i * 138 + j * 42,
    w: 170,
    label: o.word,
  })),
);
const colC: Box[] = decides.map((o, i) => ({
  key: `decide:${o.id}`,
  x: 620,
  y: 80 + i * 138,
  w: 140,
  label: o.word,
}));
const colD: Box[] = VISIT_IDS.map((v, i) => ({
  key: `visit:${v}`,
  x: 870,
  y: 80 + i * 138,
  w: 190,
  label: VISITS[v].title,
}));
const MERGE = { x: 555, y: 218 + BH / 2 };
const START = { x: 60, y: 218 + BH / 2 };

const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const m = (x1 + x2) / 2;
  return `M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2}`;
};
const mid = (b: Box) => b.y + BH / 2;

/** 결정 하나에서 이어질 수 있는 다음 사건들(마음의 크기에 따라 갈린다) */
const reach = (c: Choice["id"]): VisitId[] => [
  ...new Set([100, 50, 0].map((heart) => visitFor(c, heart))),
];

/** 1주차 흐름도: 지나온 길은 밝게, 가 보지 않은 길은 물음표로 보여 준다. */
export function Flow({ path, seen }: { path: string[]; seen: string[] }) {
  const on = (k: string) => path.includes(k);
  const edges: { d: string; on: boolean }[] = [
    ...colA.map((a) => ({ d: curve(START.x, START.y, a.x, mid(a)), on: on(a.key) })),
    ...colB.flatMap((b) => {
      const a = colA.find((x) => x.key === b.from);
      return a
        ? [
            { d: curve(a.x + a.w, mid(a), b.x, mid(b)), on: on(b.key) },
            { d: curve(b.x + b.w, mid(b), MERGE.x, MERGE.y), on: on(b.key) },
          ]
        : [];
    }),
    ...colC.map((c) => ({ d: curve(MERGE.x, MERGE.y, c.x, mid(c)), on: on(c.key) })),
    ...decides.flatMap((o, i) => {
      const c = colC[i];
      if (!c || !o.choice) return [];
      return reach(o.choice).flatMap((v) => {
        const d = colD.find((x) => x.key === `visit:${v}`);
        return d ? [{ d: curve(c.x + c.w, mid(c), d.x, mid(d)), on: on(c.key) && on(d.key) }] : [];
      });
    }),
  ];
  edges.sort((a, b) => Number(a.on) - Number(b.on));
  const heads: [number, string][] = [
    [190, "첫마디"],
    [405, "마주 본 순간"],
    [690, "결정"],
    [965, "다음 주"],
  ];
  return (
    <div className="flowwrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="flow" role="img" aria-label="1주차 흐름도">
        {heads.map(([x, t]) => (
          <text key={t} x={x} y={20} className="fhead">
            {t}
          </text>
        ))}
        {edges.map((e, i) => (
          <path key={i} d={e.d} className={e.on ? "on" : ""} pathLength={1} />
        ))}
        <circle cx={START.x} cy={START.y} r={22} className="fstart" />
        <text x={START.x} y={START.y + 5} className="fstartt">
          1주
        </text>
        <circle cx={MERGE.x} cy={MERGE.y} r={7} className="fmerge" />
        {[...colA, ...colB, ...colC, ...colD].map((b) => {
          const mine = on(b.key);
          const known = mine || seen.includes(b.key);
          return (
            <g key={b.key} className={`fnode ${mine ? "mine" : known ? "known" : ""}`}>
              <rect x={b.x} y={b.y} width={b.w} height={BH} rx={8} />
              <text x={b.x + b.w / 2} y={b.y + 23}>
                {known ? b.label : "?"}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
