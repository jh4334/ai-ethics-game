import type { Choice } from "@/haru/raise/data";
import type { GameState } from "@/haru/raise/engine";

/**
 * 2~6주차 장면의 대사와 갈림길.
 * 공통 문법: 되돌릴 수 없는 일은 꾹 눌러야 하고(손을 떼면 멈춘다), 다른 길은 한 번에 고른다.
 * 시간 제한은 없다. 망설이는 동안 상황만 나빠진다.
 */
export type Id = Choice["id"];
export type Ctx = Pick<GameState, "choices" | "flags"> & { heart: number };
export type HaruFace = "wary" | "hurt" | "relieved";
type Note = { head: string; name: string; text: string; tone: "yes" | "no" };
export type Cut = {
  who: string;
  say: string;
  haru?: HaruFace; // 하루가 색을 띠고 화면에 나온다
  record?: Note; // 마지막에 남는 기록
};
export type Tap = { choice: Id; label: string; sub: string };
export type CineScene = {
  intro: Cut[];
  play: boolean; // 고르기 전에 직접 해 보는 부분이 있는가
  plea: Cut[];
  hold: { choice: Id; label: string; hint: string; stopped: string; ms: number };
  taps: Tap[];
  /** 바로 정하지 않고, 멈춰서 본 다음 다시 고르는 길 */
  mid?: { label: string; sub: string; cuts: Cut[]; taps: Tap[] };
  count?: { label: string; unit: string; start: number; max: number; says: string[] };
  after: Record<Id, Cut[]>;
};

const cut = (who: string, say: string, haru?: HaruFace, record?: Note): Cut => ({
  who,
  say,
  ...(haru ? { haru } : {}),
  ...(record ? { record } : {}),
});
const me = (say: string, face?: HaruFace, record?: Note) => cut("", say, face, record);
const dot = (say: string, face?: HaruFace) => cut("도트", say, face);
const haru = (say: string, face?: HaruFace) => cut("하루", say, face);
const note = (head: string, name: string, text: string, tone: "yes" | "no"): Note => ({
  head,
  name,
  text,
  tone,
});
const HOLD_HINT = "꾹 누르기 · 손을 떼면 멈춰요";

// ---------- 2주차 · 도장 ----------
export type Guest = { name: string; img: string; sure: number; tries: string[]; result: string };

/** 마지막 손님이 하루다. 민서와 손글씨를 연습했다면 도트는 이름을 거의 읽어 낸다. */
export function guests(ctx: Ctx): Guest[] {
  const practiced = ctx.flags.includes("practice");
  const typed = (name: string, face: string, sure: number): Guest => ({
    name,
    img: `/haru/minseo_${face}.webp`,
    sure,
    tries: ["읽는 중"],
    result: name,
  });
  return [
    typed("민서", "relieved", 99),
    typed("지우", "uneasy", 98),
    {
      name: "하루",
      img: "/haru/haru_hurt.webp",
      sure: practiced ? 58 : 41,
      tries: ["히루?", "하로?", "허루?", "차루?"],
      result: practiced ? "하루…?" : "읽을 수 없음",
    },
  ];
}

const week2 = (ctx: Ctx): CineScene => ({
  intro: [me("반딧불 축제의 밤."), me("입구는 도트가 지킨다."), me("지금부터 잠깐, 네가 도트야.")],
  play: true,
  plea: [
    ...(ctx.flags.includes("practice")
      ? [dot("민서랑 연습한 글씨를 닮았어. 그런데 58%… 규칙은 60%인데.")]
      : []),
    cut("그림자", "저… 초대받았는데요. 제 이름, 거기 있잖아요."),
  ],
  hold: {
    choice: "b",
    label: "입장 거부 도장",
    hint: HOLD_HINT,
    stopped: "손이 멈췄다. 아직 찍히지 않았다",
    ms: 3600,
  },
  taps: [],
  mid: {
    label: "고개 들기",
    sub: "표에서 눈을 떼고 앞을 본다",
    cuts: [
      dot("아. 표 뒤에 네가 있었구나.", "wary"),
      haru("하루요. 손으로 쓴 건데… 제가 잘못 썼어요?", "hurt"),
      dot("아니. 네가 틀린 게 아니라 내가 못 읽은 거야.", "hurt"),
      cut("뒤에 선 아이", "저도 손으로 썼는데요! 여기 다섯 명 더 있어요.", "wary"),
    ],
    taps: [
      { choice: "a", label: "손글씨 표 다시 읽기", sub: "여섯 장을 모아 처음부터 배운다" },
      { choice: "c", label: "오늘만 문 열어 주기", sub: "규칙은 그대로, 여섯 명만 들여보낸다" },
    ],
  },
  count: {
    label: "뒤에 선 줄",
    unit: "명",
    start: 23,
    max: 31,
    says: ["왜 안 들어가요?", "빨리요!", "다리 아파요.", "축제 다 끝나겠다."],
  },
  after: {
    b: [
      cut("그림자", "…알겠어요."),
      dot("처리 끝! 다음 분."),
      me("그날 밤 도트는 표 100장 가운데 94장을 맞게 읽었다."),
      me("못 읽은 6장은 모두 손글씨였다."),
      me("하루는 문 앞까지 왔었다.", undefined, note("도트의 기록", "하루", "입장 거부", "no")),
    ],
    a: [
      haru("…물어봐 줘서 고마워요.", "relieved"),
      me(
        "뒤에 선 친구들은 첫 노래를 놓쳤다.",
        "relieved",
        note("도트의 기록", "하루", "입장 · 손글씨 6장 다시 읽음", "yes"),
      ),
    ],
    c: [
      haru("들어가도 돼요? 고맙습니다!", "relieved"),
      me(
        "문은 열렸지만, 도트의 기록은 그대로였다.",
        "relieved",
        note("도트의 기록", "하루", "읽을 수 없음", "no"),
      ),
    ],
  },
});

// ---------- 3주차 · 손전등 ----------
const week3 = (ctx: Ctx): CineScene => {
  const opened = ctx.flags.includes("opened");
  const book: Cut[] = opened
    ? [haru("…내 스케치북, 펼쳐 봤지? 맨 뒷장이 접혀 있었어.", "hurt")]
    : ctx.flags.includes("kept")
      ? [haru("스케치북, 안 열어 보고 맡아 줬더라.", "relieved")]
      : [];
  const end: HaruFace = opened ? "hurt" : "relieved";
  return {
    intro: [
      me("복도에 축제 포스터가 걸렸다. 모두가 도트를 칭찬한다."),
      dot("예쁘지? 3초 만에 만들었어!"),
      ...(opened ? [me("이 반딧불, 어디서 봤다. 그 스케치북에서.")] : []),
      me("그런데 물감 아래로 희미한 선이 비친다. 불빛을 비춰 보자."),
    ],
    play: true,
    plea: [
      dot("내가 그린 건 밤하늘이야. 반딧불은… 누가 먼저 그려 둔 거였어."),
      cut("지나가던 아이", "이름표 빨리 붙여! 사진 찍게."),
    ],
    hold: {
      choice: "b",
      label: "‘AI가 만들었어요’ 붙이기",
      hint: HOLD_HINT,
      stopped: "스티커를 떼자 연필 글씨가 보인다",
      ms: 3600,
    },
    taps: [
      { choice: "a", label: "모두의 이름 쓰기", sub: "하루, 도트, 인쇄한 친구들까지" },
      { choice: "c", label: "떼고 먼저 묻기", sub: "하루에게 걸어도 되는지 묻는다" },
    ],
    after: {
      b: [
        me("스티커가 연필 글씨를 덮었다."),
        cut("지나가던 아이", "와, 요즘 AI는 혼자서 다 그리네!"),
        me("포스터 유리에 비치던 얼굴이 돌아섰다."),
        me("아무도 하루에게 묻지 않았다.", undefined, note("포스터 이름표", "만든 이", "AI", "no")),
      ],
      a: [
        dot("밑그림 하루, 밤하늘 도트, 인쇄는 민서랑 지우!", "wary"),
        haru("내 이름… 여기 있네.", "relieved"),
        ...book,
        me(
          "이름표가 길어져서, 쓰는 데 점심시간이 다 갔다.",
          end,
          note("포스터 이름표", "만든 이", "하루 · 도트 · 민서 · 지우", "yes"),
        ),
      ],
      c: [
        dot("이거 네 그림이지? 걸어도 될까?", "wary"),
        haru("…아직 다 못 그린 거였어. 조금만 더 그리고 싶어.", "wary"),
        ...book,
        me(
          "전시 첫날, 포스터 자리는 비어 있었다.",
          end,
          note("포스터 자리", "하루", "그리는 중", "yes"),
        ),
      ],
    },
  };
};

// ---------- 4주차 · 단체방 ----------
export type Msg = { who: string; say: string; voice?: boolean };
/** 1주차에 민서의 마음을 지켰다면, 민서는 소문보다 하루를 먼저 믿는다. */
const friendly = (ctx: Ctx) => ctx.heart >= 50;

export const chat = (ctx: Ctx): Msg[] => [
  { who: "알 수 없음", say: "하루의 목소리", voice: true },
  { who: "지우", say: "헐 하루 진짜 안 나와?" },
  {
    who: "민서",
    say: friendly(ctx) ? "이거 가짜 아니야? 하루 말투가 아닌데" : "어쩐지 요즘 안 보이더라",
  },
  { who: "서준", say: "다른 반에도 보냄ㅋㅋ" },
  { who: "하루", say: "그거 나 아니야" },
];

const week4 = (ctx: Ctx): CineScene => {
  const warm = friendly(ctx);
  return {
    intro: [
      me("요즘 선생님은 출석을 부를 때 하루를 부르지 않는다."),
      me("그날 저녁, 단체방에 음성 파일 하나가 올라왔다."),
    ],
    play: true,
    plea: [
      dot("…이거 내가 만든 거야. 목소리 흉내 연습하던 파일인데, 왜 여기 있지?"),
      haru("그거 나 아니야."),
    ],
    hold: {
      choice: "c",
      label: "몰래 지우기",
      hint: HOLD_HINT,
      stopped: "지워지던 말들이 돌아왔다",
      ms: 3800,
    },
    taps: [
      { choice: "a", label: "도트가 밝히기", sub: "“제가 만든 가짜예요”" },
      { choice: "b", label: "하루에게 먼저", sub: "더 퍼지지 않게 막고 조용히 연락한다" },
    ],
    count: {
      label: "들은 친구",
      unit: "명",
      start: 3,
      max: 24,
      says: ["나도 들었어", "진짜래?", "옆 반도 다 알아", "왜 안 나온대?"],
    },
    after: {
      c: [
        me("파일은 사라졌다. 하루가 쓴 한 줄도 같이 사라졌다."),
        cut("민서", warm ? "방금 하루가 뭐라고 하지 않았어?" : "하루는 끝까지 아무 말도 없네."),
        haru("왜 내 말까지 지웠어?"),
        me(
          "소문은 지워지지 않았다.",
          undefined,
          note("단체방 기록", "오늘", "아무 일도 없었음", "no"),
        ),
      ],
      a: [
        dot("제가 만든 가짜 목소리예요. 하루가 한 말이 아니에요. 미안해요."),
        cut(
          "민서",
          warm ? "그럴 줄 알았어. 하루야, 다른 반에는 내가 말할게." : "…진짜? 나 벌써 믿었는데.",
        ),
        haru("내가 아니라고 했을 땐 아무도 안 믿었는데.", "wary"),
        me(
          "모두가 가짜라는 걸 알았다. 그래도 들은 목소리는 귀에 남았다.",
          "wary",
          note("단체방 공지", "가짜 목소리", "도트가 만들었음", "yes"),
        ),
      ],
      b: [
        dot("하루야. 네 목소리로 된 가짜 파일이 돌고 있어. 내가 만든 거야."),
        haru("…나한테 먼저 말해 준 거야? 조금만 생각해 볼게.", "wary"),
        cut("민서", warm ? "하루가 말할 때까지 나는 기다릴게." : "그래서 진짜야, 가짜야?", "wary"),
        me(
          "하루가 정할 시간이 생겼다. 그동안 소문은 하루 더 돌았다.",
          "wary",
          note("도트의 기록", "하루의 대답", "기다리는 중", "yes"),
        ),
      ],
    },
  };
};

// ---------- 5주차 · 손 없는 도장 ----------
/** 2주차에 무엇을 골랐든 하루는 지워진다. 다만 지워진 까닭이 다르다. */
const WHY: Record<Id, { status: string; say: string }> = {
  a: {
    status: "첫 기록: 읽을 수 없음",
    say: "다시 읽은 표는 다른 서랍에 있었다. 자동 정리는 첫 기록만 보았다.",
  },
  b: { status: "입장 거부", say: "우리가 찍은 ‘입장 거부’가 그대로 남아 있었다." },
  c: { status: "읽을 수 없음", say: "문은 손으로 열어 줬지만, 기록은 아무도 고치지 않았다." },
};
const PROOF: Record<Id, string> = {
  a: "분실물 표에 적어 둔 ✎17. 17번은 분명히 이 교실에 있었다.",
  b: "복도에 붙였던 명단에 하루의 이름이 있다. 지키지 못한 명단이 증거가 됐다.",
  c: "잠가 둔 원본 상자를 열었다. 17번, 하루. 이름이 그대로 있다.",
};
const picked = (ctx: Ctx, week: number): Id => ctx.choices[week - 1] ?? "b";
export const why = (ctx: Ctx) => WHY[picked(ctx, 2)];

const week5 = (ctx: Ctx): CineScene => ({
  intro: [
    me("출석부 17번 칸은 왜 비어 있을까?"),
    me(PROOF[picked(ctx, 1)]),
    dot("내 기록을 되감아 볼게. 축제 다음 날 밤… 00시 17분."),
  ],
  play: true,
  plea: [
    me(why(ctx).say),
    dot("누가 누른 거야? 아무도 없었는데."),
    dot("…나였어. 내가 하루를 지웠어."),
  ],
  hold: {
    choice: "b",
    label: "도트만 더 똑똑하게",
    hint: "꾹 누르면 확신이 올라가요",
    stopped: "확인한 사람은 아직 0명이다",
    ms: 3600,
  },
  taps: [
    { choice: "a", label: "사람이 확인하기", sub: "지우기 전에 누군가 이름을 건다" },
    { choice: "c", label: "‘틀렸어요’ 창구 열기", sub: "지워진 사람이 직접 말한다" },
  ],
  after: {
    b: [
      dot("이제 손글씨도 99% 읽을 수 있어!"),
      me("그날 밤에도 00시 17분이 되자 도장은 저절로 움직였다."),
      me(
        "남은 1%가 누구인지 보는 사람은 없었다.",
        undefined,
        note("자동 정리 기록", "확인한 사람", "0명", "no"),
      ),
    ],
    a: [
      cut("담당 선생님", "17번? 하루는 어제도 봤는데. 이건 지우면 안 되지."),
      me(
        "정리는 느려졌다. 대신 지우기 전에 이름을 한 번 더 부른다.",
        undefined,
        note("자동 정리 기록", "확인한 사람", "담당 선생님", "yes"),
      ),
    ],
    c: [
      me("창구를 연 첫날, 쪽지 한 장이 들어왔다."),
      me(
        "예전에 지워진 이름들도 하나씩 들어왔다. 살펴볼 일이 산더미가 됐다.",
        undefined,
        note("틀렸어요 창구", "저 학교 왔었어요", "17번 하루", "yes"),
      ),
    ],
  },
});

// ---------- 6주차 · 하얀 방 ----------
/** 하루가 기억하는 2·3·4주차. 무엇을 골랐는지 하루가 직접 말한다. */
const MEMORY: Record<2 | 3 | 4, Record<Id, Cut>> = {
  2: {
    a: haru("축제 날, 내 표를 다시 읽어 줬지.", "relieved"),
    b: haru("축제 날, 나는 문 앞에서 집으로 돌아갔어.", "hurt"),
    c: haru("축제 날, 문은 열어 줬지. 그런데 기록에는 내가 없더라.", "wary"),
  },
  3: {
    a: haru("포스터에 내 이름이 있었어. 그런 건 처음이었어.", "relieved"),
    b: haru("포스터에서 내 이름은 스티커 밑에 있었어.", "hurt"),
    c: haru("그림을 걸어도 되냐고 물어봐 준 것도 기억해.", "relieved"),
  },
  4: {
    a: haru("도트가 모두 앞에서 말했지. 그 목소리는 내가 아니라고.", "wary"),
    b: haru("가짜 목소리 얘기는 나한테 먼저 해 줬고.", "wary"),
    c: haru("나 아니라고 쓴 말, 그건 왜 지웠어?", "hurt"),
  },
};

const week6 = (ctx: Ctx): CineScene => ({
  intro: [
    me("하얀 방에서 하루를 찾았다. 벽마다 반딧불이 가득하다."),
    MEMORY[2][picked(ctx, 2)],
    MEMORY[3][picked(ctx, 3)],
    MEMORY[4][picked(ctx, 4)],
  ],
  play: false,
  plea: [
    me("우리 손에는 하루가 지워진 까닭이 모두 담긴 기록이 있다.", "wary"),
    haru("나를 찾으려고 내 이야기를 다 가져온 거야?", "wary"),
  ],
  hold: {
    choice: "a",
    label: "모두에게 공개하기",
    hint: HOLD_HINT,
    stopped: "방이 다시 조용해졌다",
    ms: 3800,
  },
  taps: [
    { choice: "b", label: "열쇠 건네기", sub: "누구에게 보여 줄지 하루가 정한다" },
    { choice: "c", label: "함께 정하기", sub: "출석만 먼저 고치고 나머지는 같이" },
  ],
  after: {
    a: [
      me("학교가 잘못을 인정했다. 그리고 모두가 하루를 보았다."),
      haru("…이제 다 아는 거네. 내가 말하기도 전에.", "hurt"),
      me(
        "복도를 지날 때마다 질문이 따라왔다.",
        "hurt",
        note("하루의 기록", "볼 수 있는 사람", "모두", "no"),
      ),
    ],
    b: [
      haru("이거… 내가 갖고 있어도 돼?", "wary"),
      dot("네 이야기니까. 우리는 기다릴게.", "relieved"),
      me(
        "학교는 답을 듣기까지 오래 기다려야 했다.",
        "relieved",
        note("하루의 기록", "볼 수 있는 사람", "하루가 정함", "yes"),
      ),
    ],
    c: [
      dot("17번, 하루. 지금 다시 썼어.", "wary"),
      haru("내 이름이다. …나머지는 내일 같이 얘기하자.", "relieved"),
      me(
        "궁금한 사람들은 조금 더 기다려야 했다.",
        "relieved",
        note("출석부 17번", "하루", "출석", "yes"),
      ),
    ],
  },
});

const BUILD: Record<number, (ctx: Ctx) => CineScene> = {
  2: week2,
  3: week3,
  4: week4,
  5: week5,
  6: week6,
};
export function buildScene(week: number, ctx: Ctx): CineScene {
  const build = BUILD[week];
  if (!build) throw new Error(`${week}주차에는 장면이 없습니다`);
  return build(ctx);
}
