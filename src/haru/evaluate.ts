import { ROWS, type ColKey, type Row, type View } from "./data";

export type Hidden = Record<View, ReadonlySet<string>>;
export type Tone = "ok" | "bad" | "clue";
export type Card = { tone: Tone; who: string; text: string };
export type Ch1Eval = {
  cards: Card[];
  returned: number;
  direct: number;
  leaks: number;
  markKept: boolean;
};

export const cellKey = (rowId: string, col: ColKey) => `${rowId}:${col}`;

function josa(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code % 28 ? "을" : "를";
}

export function evaluate(hidden: Hidden): Ch1Eval {
  const vis = (v: View, r: Row, c: ColKey) => !!r[c] && !hidden[v].has(cellKey(r.id, c));
  const cards: Card[] = [];
  const unclaimed: Row[] = [];
  let returned = 0;
  let direct = 0;
  let leaks = 0;

  // 1) 복도 게시판: 주인이 자기 물건을 알아보는가
  for (const r of ROWS) {
    if (r.id === "haru") continue;
    const item = vis("board", r, "item");
    const mark = vis("board", r, "mark");
    const name = vis("board", r, "name");
    const cls = vis("board", r, "cls");
    const twin = r.id === "h1" || r.id === "h3";
    if (!item) {
      unclaimed.push(r);
      cards.push({
        tone: "bad",
        who: r.who,
        text: "무엇을 잃어버렸는지 표에 없어서 그냥 지나쳤다.",
      });
    } else if (mark) {
      returned++;
      direct++;
      cards.push({
        tone: "ok",
        who: r.who,
        text: name
          ? `"${r.mark}" 내 표식이다! 바로 찾아갔다.`
          : `"${r.mark}" 내 표식이다! 이름이 가려져 있어도 바로 알아봤다.`,
      });
    } else if (name && (cls || !twin)) {
      returned++;
      direct++;
      cards.push({ tone: "ok", who: r.who, text: "표에서 내 이름을 보고 찾아갔다." });
    } else if (name && twin) {
      cards.push({
        tone: "bad",
        who: r.who,
        text: '"김하늘 · 파란 물통"이 두 줄이다. 어느 게 내 거지? 다른 하늘이의 물통을 들고 갔다.',
      });
    } else {
      unclaimed.push(r);
      cards.push({
        tone: "bad",
        who: r.who,
        text: "물건은 보이는데 누구 것인지 알 방법이 없어 지나쳤다.",
      });
    }
  }

  // 게시판 노출: 사연이 있는 칸은 따로, 나머지는 종류별로 묶는다
  const generic: Record<"addr" | "phone" | "memo", string[]> = { addr: [], phone: [], memo: [] };
  for (const r of ROWS) {
    for (const c of ["addr", "phone", "memo"] as const) {
      if (!vis("board", r, c)) continue;
      leaks++;
      if (r.id === "ms" && c === "addr")
        cards.push({
          tone: "bad",
          who: "박민서",
          text: '"이사 온 걸 아무한테도 말 안 했는데… 복도에 우리 집 주소가 붙어 있어."',
        });
      else if (r.id === "haru" && c === "memo")
        cards.push({
          tone: "bad",
          who: "지나가던 6학년",
          text: '"스케치북에 상담실 사진이 있대!" 소문이 복도를 한 바퀴 돌았다.',
        });
      else if (r.id === "sa" && c === "memo")
        cards.push({
          tone: "bad",
          who: "최서아",
          text: '"친구들에게 아직 말 안 함"이라는 메모까지 붙었다. 얼굴이 빨개졌다.',
        });
      else generic[c].push(r.who);
    }
  }
  if (generic.phone.length)
    cards.push({
      tone: "bad",
      who: "지나가던 누군가",
      text: `보호자 연락처 ${generic.phone.length}개를 사진 찍어 갔다. (${generic.phone.join(", ")})`,
    });
  if (generic.addr.length)
    cards.push({
      tone: "bad",
      who: "지나가던 누군가",
      text: `집 주소 ${generic.addr.length}곳을 누구나 읽었다. (${generic.addr.join(", ")})`,
    });
  if (generic.memo.length)
    cards.push({
      tone: "bad",
      who: "지나가던 누군가",
      text: `메모 ${generic.memo.length}개를 누구나 읽었다.`,
    });

  const sa = ROWS.find((r) => r.id === "sa")!;
  if (vis("board", sa, "name") && vis("board", sa, "item")) {
    leaks++;
    cards.push({
      tone: "bad",
      who: "같은 반 친구",
      text: '"서아가 보청기를 써?" 서아가 직접 말하기 전에 반 아이들이 먼저 알게 됐다.',
    });
  }

  // 2) 담당 선생님 책상: 게시판에서 못 찾은 물건은 연락으로 돌려준다
  for (const r of unclaimed) {
    const phone = vis("desk", r, "phone");
    const id = vis("desk", r, "name") || vis("desk", r, "mark");
    if (phone && id) {
      returned++;
      cards.push({
        tone: "ok",
        who: "담당 선생님",
        text: `${r.who} 보호자께 연락해서 ${r.item}${josa(r.item)} 돌려보냈다.`,
      });
    } else {
      cards.push({
        tone: "bad",
        who: "담당 선생님",
        text: `${r.item} 주인에게 연락할 방법이 책상 표에 없다.`,
      });
    }
  }
  const deskAddr = ROWS.filter((r) => vis("desk", r, "addr"));
  if (deskAddr.length) {
    leaks += deskAddr.length;
    cards.push({
      tone: "bad",
      who: "담당 선생님 책상",
      text: `연락에 쓰지도 않는 집 주소 ${deskAddr.length}곳이 책상 위 표에 남아 있다.`,
    });
  }
  const haru = ROWS.find((r) => r.id === "haru")!;
  if (vis("desk", haru, "memo")) {
    leaks++;
    cards.push({
      tone: "bad",
      who: "도트",
      text: "하루가 상담 선생님과 둘만 알고 싶었던 사진 이야기가 연락용 서류에 남았어.",
    });
  }

  // 3) 하루의 스케치북
  const markKept = vis("desk", haru, "mark") || vis("board", haru, "mark");
  cards.push(
    markKept
      ? {
          tone: "clue",
          who: "도트",
          text: "스케치북은 아무도 찾아가지 않았어. 그런데 표식 ✎17… 하루가 사라진 시각이 밤 00:17이었어. 이 번호를 기억하자.",
        }
      : {
          tone: "clue",
          who: "도트",
          text: "스케치북은 아무도 찾아가지 않았어. 표식까지 가려 버려서, 이 스케치북이 누구 것인지 이어 볼 실마리가 사라졌어.",
        },
  );

  return { cards, returned, direct, leaks, markKept };
}

export function dotTip(tests: number, res: Ch1Eval, total: number) {
  if (tests === 1)
    return res.leaks > 0
      ? "표를 읽은 사람들 반응을 봐. 하나만 바꿔서 다시 펼쳐 보자."
      : "아무것도 새지 않았네. 그런데 물건은 다 돌아갔을까?";
  if (res.returned === total && res.leaks === 0)
    return res.markKept
      ? "다 돌아가고 아무것도 새지 않았어! 이름이 없어도 표식만으로 찾을 수 있었네."
      : "다 돌아갔어. 그런데 스케치북 표식까지 지운 건 괜찮을까?";
  if (res.returned < total)
    return "돌아가지 못한 물건이 있어. 주인이 자기 물건을 알아볼 단서는 남겼을까?";
  return "물건은 다 돌아갔어. 그런데 굳이 보이지 않아도 됐던 정보가 남았어.";
}
