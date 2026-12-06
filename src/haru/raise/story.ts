import type { Choice, Stats } from "./data";
import { addStats, choose, type GameState } from "./engine";

/**
 * 대면 선택(디트로이트식). 짧은 말을 연달아 고르고, 고른 말에 따라 다음 장면이 갈라진다.
 * 지금은 1주차와 2주차 첫 방문에만 쓴다.
 */
export type ClueId = "list" | "sketch" | "board";
export type Face = "happy" | "tired" | "worried";
export type MinseoFace = "uneasy" | "hurt" | "relieved";

export type Opt = {
  id: string;
  word: string; // 화면에 크게 뜨는 짧은 말
  say: string; // 실제로 하는 말
  heart: number;
  reply: { who: "dot" | "minseo"; say: string };
  to: string | null; // 다음 장면. null이면 끝
  clue?: ClueId; // 이 단서를 찾았을 때만 열린다
  orPrivacy?: number; // 단서가 없어도 비밀지킴이 이만큼이면 열린다
  choice?: Choice["id"]; // 주차 선택(a·b·c)으로 기록되는 마지막 결정
  delta?: Partial<Stats>;
  flag?: string;
};
export type DuelNode = {
  id: string;
  who: "dot" | "minseo";
  say: string;
  dot: Face;
  minseo: MinseoFace | null; // null이면 민서가 없는 장면
  opts: Opt[];
};

export const LOOKS_ALLOWED = 2;
export const CLUES: { id: ClueId; label: string; icon: string; found: string; opens: string }[] = [
  {
    id: "list",
    label: "도트가 든 명단",
    icon: "📜",
    found: "이름, 집 주소, 보호자 연락처, 상담 메모까지. 맨 윗줄은 전학 온 민서다.",
    opens: "주소 가리기",
  },
  {
    id: "sketch",
    label: "분실물 상자",
    icon: "✏️",
    found: "주인 없는 스케치북. 이름 대신 ✎17이라는 표식이 그려져 있다.",
    opens: "표식만 붙이기",
  },
  {
    id: "board",
    label: "게시판",
    icon: "📌",
    found: "작년 분실물 표가 남아 있다. 사람 이름은 없고 물건 그림만 있다.",
    opens: "작년 표 보여 주기",
  },
];

export const HEART_START = 50;

const cover = (heart: number): Opt => ({
  id: "cover",
  word: "주소 가리기",
  say: "(손바닥으로 주소 칸부터 덮는다) 이건 아무도 안 봐도 돼.",
  heart,
  clue: "list",
  reply: { who: "minseo", say: "…고마워. 이사한 거, 아직 아무한테도 말 안 했거든." },
  to: "decide",
});

export const WEEK1: Record<string, DuelNode> = {
  first: {
    id: "first",
    who: "dot",
    say: "이 명단 통째로 붙이면 물건 주인을 금방 찾아! 나 똑똑하지?",
    dot: "happy",
    minseo: "uneasy",
    opts: [
      {
        id: "stop",
        word: "멈추기",
        say: "잠깐! 아직 붙이지 마.",
        heart: 10,
        reply: { who: "dot", say: "어? 왜? 빨리 찾으면 좋은 거 아니야?" },
        to: "stopped",
      },
      {
        id: "ask",
        word: "물어보기",
        say: "거기 뭐라고 적혀 있는데?",
        heart: -15,
        reply: { who: "dot", say: "(큰 소리로) 민서! 새로 이사한 집은 은행나무길…" },
        to: "read",
      },
      {
        id: "post",
        word: "맡기기",
        say: "좋아, 빨리 붙이자.",
        heart: -20,
        reply: { who: "dot", say: "다 붙였다! 벌써 애들이 모여서 읽고 있어." },
        to: "posted",
      },
    ],
  },
  stopped: {
    id: "stopped",
    who: "minseo",
    say: "저기… 혹시 거기에 우리 집 주소도 있어?",
    dot: "worried",
    minseo: "uneasy",
    opts: [
      {
        id: "truth",
        word: "솔직하게",
        say: "응, 있어. 붙이기 전에 멈췄어.",
        heart: 15,
        reply: { who: "minseo", say: "다행이다. 말해 줘서 고마워." },
        to: "decide",
      },
      {
        id: "dodge",
        word: "둘러대기",
        say: "별거 아니야. 신경 쓰지 마.",
        heart: -15,
        reply: { who: "minseo", say: "…방금 내 이름 봤는데." },
        to: "decide",
      },
      cover(25),
    ],
  },
  read: {
    id: "read",
    who: "minseo",
    say: "왜 내 주소를 크게 읽어? 애들이 다 들었잖아.",
    dot: "worried",
    minseo: "hurt",
    opts: [
      {
        id: "sorry",
        word: "사과하기",
        say: "내가 읽어 보라고 했어. 미안해.",
        heart: 15,
        reply: { who: "minseo", say: "…다음엔 나한테 먼저 물어봐 줘." },
        to: "decide",
      },
      {
        id: "blame",
        word: "도트 탓하기",
        say: "내가 아니라 도트가 읽은 거야.",
        heart: -10,
        reply: { who: "dot", say: "나는… 물어봐서 대답한 건데." },
        to: "decide",
      },
      cover(20),
    ],
  },
  posted: {
    id: "posted",
    who: "minseo",
    say: "저거… 우리 집 주소잖아. 왜 저기 붙어 있어?",
    dot: "worried",
    minseo: "hurt",
    opts: [
      {
        id: "tear",
        word: "바로 떼기",
        say: "지금 당장 뗄게!",
        heart: 20,
        reply: { who: "minseo", say: "벌써 본 애들이 있어. 그래도… 떼 줘서 다행이야." },
        to: "decide",
      },
      {
        id: "argue",
        word: "설득하기",
        say: "물건을 찾으려면 어쩔 수 없어.",
        heart: -20,
        reply: { who: "minseo", say: "내 물건은 잃어버린 적도 없어." },
        to: "decide",
      },
      {
        id: "lastyear",
        word: "작년 표 보여 주기",
        say: "도트야, 작년엔 물건 그림만 붙였어. 이건 떼자.",
        heart: 15,
        clue: "board",
        reply: { who: "dot", say: "정말이네. 이름이 없어도 다 찾아갔구나!" },
        to: "decide",
      },
    ],
  },
  decide: {
    id: "decide",
    who: "dot",
    say: "그럼 물건 주인은 어떻게 찾아? 네가 정해 줘.",
    dot: "worried",
    minseo: "uneasy",
    opts: [
      {
        id: "a",
        word: "표식만 붙이기",
        say: "이름은 가리고, 물건 표식만 붙이자.",
        heart: 10,
        clue: "sketch",
        orPrivacy: 30,
        choice: "a",
        reply: { who: "dot", say: "✎17, 우산, 털모자… 이름이 하나도 없어도 되네!" },
        to: null,
      },
      {
        id: "c",
        word: "필요한 줄만",
        say: "원본은 잠가 두고, 필요한 줄만 옮겨 적자.",
        heart: 10,
        choice: "c",
        reply: { who: "dot", say: "알았어. 원본 상자는 잠그고, 누가 열었는지도 적어 둘게." },
        to: null,
      },
      {
        id: "b",
        word: "전부 붙이기",
        say: "그래도 다 붙여. 빨리 찾는 게 중요해.",
        heart: -30,
        choice: "b",
        reply: { who: "minseo", say: "……" },
        to: null,
      },
    ],
  },
};

export type VisitId = "ticket" | "sketch" | "rumor";

/** 1주차 결과에 따라 2주차에 찾아오는 사람과 사건이 달라진다. */
export function visitFor(choice: Choice["id"], heart: number): VisitId {
  if (choice === "b" || heart < 30) return "rumor";
  return heart >= 65 ? "ticket" : "sketch";
}

export const VISITS: Record<VisitId, { title: string; node: DuelNode }> = {
  ticket: {
    title: "민서의 부탁",
    node: {
      id: "ticket",
      who: "minseo",
      say: "축제 입장표를 손으로 썼는데, 도트가 내 글씨를 읽을 수 있을까?",
      dot: "happy",
      minseo: "relieved",
      opts: [
        {
          id: "practice",
          word: "같이 연습",
          say: "여러 친구 손글씨로 같이 연습해 보자.",
          heart: 10,
          delta: { fair: 8, trust: 3 },
          flag: "practice",
          reply: { who: "dot", say: "동그란 글씨, 기울어진 글씨… 글씨는 다 다르구나!" },
          to: null,
        },
        {
          id: "retype",
          word: "새로 쓰기",
          say: "도트가 읽기 쉽게 컴퓨터로 다시 써 올래?",
          heart: -10,
          delta: { smart: 3 },
          reply: { who: "minseo", say: "응… 근데 손으로 쓴 애들이 나 말고도 있을 텐데." },
          to: null,
        },
      ],
    },
  },
  sketch: {
    title: "주인 없는 스케치북",
    node: {
      id: "sketch",
      who: "dot",
      say: "다른 물건은 다 돌아갔는데 ✎17 스케치북만 남았어. 열어 보면 주인을 알 수 있을지도 몰라.",
      dot: "worried",
      minseo: null,
      opts: [
        {
          id: "keep",
          word: "맡아 두기",
          say: "열지 말고, 주인이 올 때까지 맡아 두자.",
          heart: 0,
          delta: { privacy: 5, trust: 2 },
          flag: "kept",
          reply: { who: "dot", say: "응. 표지에 ‘보관 중’이라고만 적어 둘게." },
          to: null,
        },
        {
          id: "open",
          word: "펼쳐 보기",
          say: "딱 한 장만 보자.",
          heart: 0,
          delta: { smart: 3, privacy: -4 },
          flag: "opened",
          reply: { who: "dot", say: "반딧불 그림이 가득해. 구석에 작게… ‘하루’?" },
          to: null,
        },
      ],
    },
  },
  rumor: {
    title: "복도의 소문",
    node: {
      id: "rumor",
      who: "minseo",
      say: "모르는 애가 우리 집 앞까지 왔어. 게시판에서 주소를 봤대.",
      dot: "worried",
      minseo: "hurt",
      opts: [
        {
          id: "help",
          word: "함께 알리기",
          say: "같이 선생님께 가자. 우리가 한 일도 말할게.",
          heart: 20,
          delta: { honest: 5, trust: 4 },
          flag: "helped",
          reply: { who: "minseo", say: "…혼자 가기 무서웠어." },
          to: null,
        },
        {
          id: "ignore",
          word: "넘어가기",
          say: "며칠 지나면 다 잊을 거야.",
          heart: -20,
          delta: { trust: -5 },
          flag: "shrugged",
          reply: { who: "minseo", say: "너는 잊을 수 있겠지." },
          to: null,
        },
      ],
    },
  },
};

export const clampHeart = (n: number) => Math.max(0, Math.min(100, n));

export function optOpen(o: Opt, clues: readonly string[], stats: Stats): boolean {
  if (!o.clue) return true;
  if (clues.includes(o.clue)) return true;
  return o.orPrivacy !== undefined && stats.privacy >= o.orPrivacy;
}

/** 1주차 대면을 끝내고 게임 상태에 남긴다. 고른 말의 길(path)은 흐름도에 쓴다. */
export function finishWeek1(
  state: GameState,
  choice: Choice["id"],
  heart: number,
  path: string[],
  clues: ClueId[],
): GameState {
  const next = choose(state, choice, true);
  return { ...next, duel: { heart, path, clues } };
}

/** 아직 치르지 않은 2주차 방문이 있으면 알려 준다. */
export function pendingVisit(state: GameState): VisitId | null {
  const c = state.choices[0];
  if (state.week !== 2 || !state.duel || state.visit || !c) return null;
  return visitFor(c, state.duel.heart);
}

export function finishVisit(state: GameState, id: VisitId, opt: Opt): GameState {
  return {
    ...state,
    stats: addStats(state.stats, opt.delta ?? {}),
    flags: opt.flag ? [...state.flags, opt.flag] : state.flags,
    visit: { id, opt: opt.id },
  };
}

/** 도트의 겉모습. 1주차 아기 → 2주차 어린이 → 5주차부터 가장 많이 자란 능력치의 모습 */
export type DotForm = "baby" | "child" | "scholar" | "judge" | "keeper" | "lantern";
export const FORM_NAME: Record<DotForm, string> = {
  baby: "아기 도트",
  child: "어린이 도트",
  scholar: "책벌레 도트",
  judge: "저울지기 도트",
  keeper: "비밀지기 도트",
  lantern: "등불 도트",
};
export function dotForm(week: number, s: Stats): DotForm {
  if (week <= 1) return "baby";
  if (week <= 4) return "child";
  const rank: [DotForm, number][] = [
    ["lantern", Math.max(s.honest, s.trust)],
    ["judge", s.fair],
    ["keeper", s.privacy],
    ["scholar", s.smart],
  ];
  return rank.reduce((best, x) => (x[1] > best[1] ? x : best))[0];
}

/** 이 기기에서 지나가 본 길. 흐름도에서 다른 길의 이름을 보여 주는 데만 쓴다. */
const SEEN = "haru-flow-v1";
export function loadSeen(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SEEN) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
export function addSeen(path: string[]): string[] {
  const next = [...new Set([...loadSeen(), ...path])];
  try {
    localStorage.setItem(SEEN, JSON.stringify(next));
  } catch {
    /* 저장 불가 기기 */
  }
  return next;
}
