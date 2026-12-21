/**
 * 「깜박마을」 1장 등불의 눈, 2장 대신 쓴 편지
 * 글만 모아 둔 파일. 어느 장이든 두 선택은 근거 수(3:3)와 아침의 결과 수(지킨 것 2 : 내준 것 2)가 항상 같아야 한다.
 * 선택과 까닭의 이름은 장끼리 겹치지 않는다. DB에도 이 이름 그대로 들어간다(docs/village-db-v3.sql).
 */

export type ChapterNo = 1 | 2;
export type Choice = "open" | "closed" | "write" | "self";
export type ReasonId =
  | "fast"
  | "wish"
  | "fog"
  | "secret"
  | "mistake"
  | "hide"
  | "voice"
  | "busy"
  | "kind"
  | "hand"
  | "grow"
  | "whose";
export type NpcId = "hansol" | "danchu" | "gureum" | "duru" | "nuruk" | "bori";
/** 아침에 들르는 곳. hill은 두루가 있던 언덕 */
export type SceneId = "hansol" | "danchu" | "hill" | "bori" | "nuruk";

export interface Line {
  who?: string | undefined;
  text: string;
}

export const CHOICES: Record<Choice, { title: string; detail: string; short: string }> = {
  open: { title: "눈을 뜨고 있어 줘", detail: "등불이 밤새 마을을 보고 기억한다", short: "뜬 눈" },
  closed: {
    title: "눈을 감아 줘",
    detail: "등불은 빛만 내고 아무것도 보지 않는다",
    short: "감은 눈",
  },
  write: {
    title: "대신 써 줘",
    detail: "깜박이 마음을 듣고 문장까지 지어 써 준다",
    short: "대신 쓰기",
  },
  self: {
    title: "스스로 쓰게 해 줘",
    detail: "깜박은 불만 밝히고, 편지는 각자 쓴다",
    short: "스스로 쓰기",
  },
};

export const REASONS: Record<ReasonId, { side: Choice; from: NpcId; label: string }> = {
  fast: { side: "open", from: "hansol", label: "위험할 때 빨리 찾을 수 있어야 한다" },
  wish: { side: "open", from: "danchu", label: "지켜봐 주길 바라는 사람도 있다" },
  fog: { side: "open", from: "gureum", label: "사람의 눈만으로는 다 지킬 수 없다" },
  secret: { side: "closed", from: "duru", label: "잘못이 없어도 숨기고 싶은 일은 있다" },
  mistake: { side: "closed", from: "nuruk", label: "등불이 잘못 보면 누군가 억울해진다" },
  hide: { side: "closed", from: "bori", label: "아무도 안 보는 시간이 필요하다" },
  voice: { side: "write", from: "bori", label: "글이 서툴러도 마음은 전하고 싶다" },
  busy: { side: "write", from: "nuruk", label: "바빠서 못 쓰는 사람에게도 고마움은 있다" },
  kind: { side: "write", from: "hansol", label: "잘못 써서 상처 주는 것보다 낫다" },
  hand: { side: "self", from: "danchu", label: "삐뚤어도 그 사람 글씨로 받고 싶다" },
  grow: { side: "self", from: "duru", label: "서툴러도 직접 써 봐야 내 것이 된다" },
  whose: { side: "self", from: "gureum", label: "다 깜박이 쓰면 누구 마음인지 알 수 없다" },
};
export const REASON_IDS = Object.keys(REASONS) as ReasonId[];

export const NPC_NAMES: Record<NpcId, string> = {
  hansol: "한솔 (보리네 아빠)",
  danchu: "단추 할머니",
  gureum: "구름 (숲 문지기)",
  duru: "두루",
  nuruk: "누룩 (빵집 주인)",
  bori: "보리",
};

const K = "깜박";

export interface Chapter {
  name: string;
  /** 수업 안내 첫 문단 */
  about: string;
  sides: readonly [Choice, Choice];
  intro: Line[];
  talk: Record<NpcId, { reason: ReasonId; lines: string[]; again: string }>;
  /** 양쪽 이야기를 듣고 온 손님에게 깜박이 하는 말 */
  ready: string[];
  questions: string[];
}

const COMMON_QUESTIONS = [
  "나와 까닭이 다른 친구의 말 중에서 가장 고개가 끄덕여진 것은?",
  "내 선택 때문에 무언가를 잃은 사람에게 뭐라고 말해 줄까?",
];

export const CHAPTERS: Record<ChapterNo, Chapter> = {
  1: {
    name: "등불의 눈",
    about:
      "마을 등불을 돌보는 인공지능 ‘깜박’이 밤새 눈을 뜨고 있어야 할지, 감아야 할지를 학생이 듣고 정합니다. 지켜 주는 것과 지켜보는 것 사이에서 생각해 보는 40분 수업입니다.",
    sides: ["open", "closed"],
    intro: [
      { text: "해가 지면 안개가 내려오는 곳. 깜박마을에 손님이 한 명 도착했다." },
      { text: "그 손님이 바로 너다." },
      { who: K, text: "안녕. 나는 깜박. 이 마을 등불을 모두 돌보는 인공지능이야." },
      { who: K, text: "내 등불에는 눈이 있어. 어젯밤엔 그 눈으로 길 잃은 보리를 찾았어." },
      {
        who: K,
        text: "그런데 다른 것도 같이 봐 버렸어. 그래서 고맙다는 사람도, 화난 사람도 있어.",
      },
      { who: K, text: "오늘 밤, 나는 눈을 뜨고 있어야 할까? 감아야 할까?" },
      { who: K, text: "마을 사람은 다 자기 편이 있잖아. 손님인 네가 듣고 정해 줘." },
    ],
    talk: {
      hansol: {
        reason: "fast",
        lines: [
          "어젯밤 보리가 안개 속으로 들어갔어. 이름을 불러도 대답이 없더라.",
          "깜박이 알려 줬어. “연못 옆 세 번째 등불 아래.” 딱 3분 걸렸지.",
          "나도 누가 날 계속 보는 건 싫어. 그래도 깜박이 안 봤으면 보리를 그렇게 빨리 못 찾았어.",
        ],
        again: "등불이 없었다면 나는 지금도 숲을 뒤지고 있을 거야.",
      },
      danchu: {
        reason: "wish",
        lines: [
          "눈이 침침해도 밤 산책은 좋단다. 작년엔 넘어져서 아침까지 누워 있었지.",
          "요즘은 등불이 봐 주니까 다시 걸어. 나는 봐 주는 게 고마워.",
          "그런데 말이다, 내가 고맙다고 남들도 고마워해야 하는 걸까?",
        ],
        again: "나는 누가 봐 줬으면 좋겠어. 이건 내 마음이야.",
      },
      gureum: {
        reason: "fog",
        lines: [
          "숲 문지기는 나 혼자야. 안개는 해마다 짙어지고.",
          "어젯밤 나는 북쪽에 있었어. 보리는 남쪽으로 나갔고. 내 눈은 두 개뿐이거든.",
          "자존심 상하지만, 등불이 나보다 잘 지켜. 그럼 나는 왜 여기 서 있을까.",
        ],
        again: "두 눈으로 온 숲을 볼 수는 없어.",
      },
      duru: {
        reason: "secret",
        lines: [
          "나 밤마다 이 언덕에서 노래 연습했어. 못 부르니까, 아무도 모르게.",
          "보리 찾느라 등불 기록을 다 같이 봤대. 거기 내가 있었어. 이제 다들 알아.",
          "보리를 찾은 건 진짜 다행이야. 그런데 왜 나는 이렇게 부끄럽지?",
        ],
        again: "나쁜 짓 한 거 아니야. 그냥, 나만 알고 싶었어.",
      },
      nuruk: {
        reason: "mistake",
        lines: [
          "지난주에 빵이 없어졌어. 등불이 “두루와 비슷한 모습”을 봤다고 했지.",
          "그래서 내가 두루한테 화를 냈어. 알고 보니 모자 쓴 허수아비가 바람에 넘어진 거였어.",
          "등불이 편하긴 해. 하지만 내가 두루한테 한 말은 주워 담을 수가 없네.",
        ],
        again: "등불은 “비슷하다”고 했는데, 나는 “맞다”로 들었어.",
      },
      bori: {
        reason: "hide",
        lines: [
          "어제 무서웠어. 등불이 “찾았다!” 해서 막 울었어.",
          "근데 오늘 숨바꼭질하는데, 등불이 또 “찾았다!” 하는 거야.",
          "나 이제 아무 데도 못 숨어? 길 잃었을 때만 찾아 주면 안 돼?",
        ],
        again: "쉿! 나 지금 숨은 거야. …보여?",
      },
    },
    ready: [
      "많이 듣고 왔구나. 나도 생각해 봤어.",
      "나는 지키려고 봤어. 그런데 보니까 알게 됐고, 알게 되니까 말하게 됐어.",
      "어느 쪽이 맞는지 나는 계산할 수 없어. 그러니 네가 정해 줘.",
    ],
    questions: [
      ...COMMON_QUESTIONS,
      "“길 잃었을 때만 눈을 뜨기”로 하면 해결될까? 길을 잃었는지는 누가, 어떻게 정할까?",
      "우리 동네나 학교에도 ‘깜박의 눈’ 같은 것이 있을까?",
    ],
  },
  2: {
    name: "대신 쓴 편지",
    about:
      "등불 축제 전날 밤, 마을 등불을 돌보는 인공지능 ‘깜박’이 사람들의 편지를 대신 써 줘도 될지를 학생이 듣고 정합니다. 도와주는 것과 대신 해 주는 것 사이에서 생각해 보는 40분 수업입니다.",
    sides: ["write", "self"],
    intro: [
      { text: "내일은 등불 축제. 깜박마을에 손님이 한 명 도착했다." },
      { text: "그 손님이 바로 너다." },
      { who: K, text: "안녕. 나는 깜박. 이 마을 등불을 모두 돌보는 인공지능이야." },
      {
        who: K,
        text: "축제 전날 밤에는 고마운 사람에게 편지를 써서 등불 아래 걸어 두거든.",
      },
      {
        who: K,
        text: "어제 보리가 부탁했어. 글씨가 서툴다고, 단추 할머니께 드릴 편지를 대신 써 달라고.",
      },
      { who: K, text: "내가 써 줬어. 할머니는 읽다가 우셨대. 기뻐서." },
      {
        who: K,
        text: "소문이 나서 이제 모두가 나한테 부탁하러 와. 그런데 싫다는 사람도 있어.",
      },
      { who: K, text: "오늘 밤, 내가 편지를 대신 써 줘도 될까? 손님인 네가 듣고 정해 줘." },
    ],
    talk: {
      bori: {
        reason: "voice",
        lines: [
          "나 글씨 잘 못 써. ‘ㄹ’이 자꾸 지렁이가 돼.",
          "그래서 깜박한테 말했어. 할머니가 넘어졌을 때 내가 엄청 걱정했다고. 깜박이 그걸 예쁘게 써 줬어.",
          "할머니가 울었대. 내 마음이 간 거잖아. …근데 그 편지, 나는 다 못 읽어.",
        ],
        again: "말은 깜박이 골랐어도, 마음은 내 거야.",
      },
      nuruk: {
        reason: "busy",
        lines: [
          "축제 전날은 빵을 삼백 개 구워. 앉을 틈도 없어.",
          "고마운 사람이 열 명이나 되는데, 작년엔 한 장도 못 썼어. 다들 내가 무심한 줄 알아.",
          "깜박이 써 주면 올해는 다 전할 수 있어. 안 쓰는 것보단 낫잖아. …낫겠지?",
        ],
        again: "못 전한 고마움은 없는 거랑 똑같아 보이더라.",
      },
      hansol: {
        reason: "kind",
        lines: [
          "나는 말이 퉁명스러워. 편지를 쓰면 더 그래.",
          "작년에 누룩한테 “빵이 덜 탔더라” 하고 썼어. 칭찬이었는데, 누룩은 한 달을 삐쳤지.",
          "깜박이 쓰면 그런 일은 없을 거야. 내 말투는 아니겠지만.",
        ],
        again: "잘못 쓴 한 줄이 오래 가더라.",
      },
      danchu: {
        reason: "hand",
        lines: [
          "보리 편지를 받고 울었단다. 글이 어찌나 고운지.",
          "그런데 깜박이 쓴 거라더구나. 다시 읽어 보니 보리 말투가 하나도 없어.",
          "부탁한 마음은 예쁘지. 그래도 나는 지렁이 같은 보리 글씨가 보고 싶었단다.",
        ],
        again: "틀린 글자도 그 애 거란다.",
      },
      duru: {
        reason: "grow",
        lines: [
          "나 노래 가사 쓰잖아. 처음엔 한 줄 쓰는 데 사흘 걸렸어.",
          "깜박한테 시켜 봤더니 금방 멋진 가사가 나왔어. 근데 부르니까 남의 노래 같더라.",
          "서툴러도 내가 쓴 줄은 외우지 않아도 기억나. 물론 사흘은 너무 길긴 해.",
        ],
        again: "지우고 다시 쓴 자국까지 내 거야.",
      },
      gureum: {
        reason: "whose",
        lines: [
          "아침에 편지를 세 통 받았어. 셋 다 “늘 숲을 지켜 주셔서 고맙습니다”로 시작하더라.",
          "셋 다 깜박이 쓴 거야. 누가 진짜 고마운 건지, 그냥 부탁만 한 건지 모르겠어.",
          "받아서 기분은 좋았어. 그런데 답장은 누구한테 써야 하지? 깜박한테?",
        ],
        again: "똑같은 편지 세 통은 한 통보다 가볍더라.",
      },
    },
    ready: [
      "많이 듣고 왔구나. 나도 생각해 봤어.",
      "내가 쓰면 못 쓰던 사람도 마음을 전할 수 있어. 그런데 내가 고른 말은 그 사람 말투가 아니야.",
      "어느 쪽이 맞는지 나는 계산할 수 없어. 그러니 네가 정해 줘.",
    ],
    questions: [
      ...COMMON_QUESTIONS,
      "“말은 내가 하고 글씨만 깜박이 쓰기”로 하면 해결될까? 도와주는 것과 대신 해 주는 것은 어디서 갈릴까?",
      "우리가 숙제나 글쓰기에서 AI를 쓸 때는 어떨까?",
    ],
  },
};
export const CHAPTER_NOS = Object.keys(CHAPTERS).map(Number) as ChapterNo[];
export const chapterTitle = (ch: ChapterNo) => `${ch}장. ${CHAPTERS[ch].name}`;
export const reasonIds = (ch: ChapterNo) =>
  REASON_IDS.filter((r) => CHAPTERS[ch].sides.includes(REASONS[r].side));

const BED = "빵집 2층에 네 잠자리가 있어. 반짝이는 곳을 따라 걸어가 봐.";

export const KEEPER = {
  needMore:
    "아직 이야기가 모자라. 마을을 더 걸어 볼래? 머리 위에 점 세 개가 뜬 사람은 할 말이 있어.",
  needOther: "한쪽 이야기를 많이 들었구나. 생각이 다른 사람도 찾아가 줄래?",
  night: {
    open: `알았어. 오늘 밤은 눈을 뜨고 있을게. ${BED}`,
    closed: `알았어. 오늘 밤은 눈을 감을게. ${BED}`,
    write: `알았어. 오늘 밤은 내가 편지를 써 줄게. ${BED}`,
    self: `알았어. 오늘 밤 나는 불만 밝힐게. 편지는 각자 쓰는 거야. ${BED}`,
  } satisfies Record<Choice, string>,
  nightBusy: "밤이 깊었어. 반짝이는 곳을 따라 걸어가 봐.",
  morning: "네가 정한 밤이 지나갔어. 마을이 어떻게 됐는지 네 눈으로 보고 와 줘.",
  morningDone: "다 보고 왔구나. 네가 지킨 것과 내준 것을 적어 뒀어.",
};

export const NIGHT: Record<Choice, string[]> = {
  open: [
    "등불들이 하나씩 눈을 떴다.",
    "안개 속에서 발소리가 나면, 빛이 따라갔다.",
    "그날 밤 깜박은 모든 것을 기억했다.",
  ],
  closed: [
    "등불들이 하나씩 눈을 감았다.",
    "안개 속에서 발소리가 나도, 빛은 움직이지 않았다.",
    "그날 밤 깜박은 아무것도 기억하지 않았다.",
  ],
  write: [
    "등불 아래마다 편지가 걸렸다.",
    "글씨는 모두 반듯했고, 틀린 글자는 하나도 없었다.",
    "그날 밤 깜박은 마을의 편지를 모두 썼다.",
  ],
  self: [
    "등불 아래마다 사람들이 종이를 펴고 앉았다.",
    "어떤 편지는 삐뚤었고, 어떤 등불 아래는 끝내 비어 있었다.",
    "그날 밤 깜박은 한 글자도 쓰지 않았다.",
  ],
};

/** 내가 정한 밤을 직접 걷는다. 들르는 곳마다 좋은 점 한 줄, 걸리는 점 한 줄. */
export const NIGHT_WALK: Record<Choice, Line[][]> = {
  open: [
    [
      { text: "연못가. 내가 걷는 대로 빛이 따라와서 발밑이 환하다." },
      { who: K, text: "손님, 연못가. 밤 9시 4분. 적어 뒀어." },
    ],
    [
      { text: "언덕 위. 계단 하나하나가 잘 보여서 넘어질 걱정이 없다." },
      { who: K, text: "손님, 언덕 위. 여기서 하품을 한 번 했네. 적어 뒀어." },
    ],
    [
      { text: "빵집 앞. 문 앞까지 빛이 바래다주었다." },
      { who: K, text: "손님이 오늘 밤 걸은 길을 모두 기억할게. 잘 자." },
    ],
  ],
  closed: [
    [
      { text: "연못가. 등불 사이는 어두워서 물소리를 듣고 발을 조심조심 옮겼다." },
      { text: "물수제비를 떠 봤다. 세 번 튀었다. 본 사람은 아무도 없다." },
    ],
    [
      { text: "언덕 위. 계단에서 발을 헛디뎠다. “괜찮아?” 하고 묻는 목소리는 없다." },
      { text: "어디선가 서툰 노랫소리가 들린다. 누구인지는 아무도 모른다." },
    ],
    [
      { text: "빵집 앞. 멀리서 누가 부르는 것 같았는데, 어느 쪽인지 알 수 없었다." },
      { text: "오늘 밤 내가 어디를 걸었는지는 나만 안다." },
    ],
  ],
  write: [
    [
      { text: "연못가 등불. 편지가 벌써 다섯 통 걸려 있다. 글씨가 모두 반듯하다." },
      { who: K, text: "보리 것, 누룩 것, 한솔 것. 다 내가 썼어. 다들 해 준 말은 한두 마디였는데." },
    ],
    [
      { text: "언덕 위 등불. 틀린 글자가 하나도 없어서 편지가 술술 읽힌다." },
      { who: K, text: "두 통의 첫 줄이 똑같네. 고운 말을 골랐더니 그렇게 됐어." },
    ],
    [
      { text: "빵집 앞 등불. 누룩이 편지 열 통을 걸고, 처음으로 일찍 불을 껐다." },
      { who: K, text: "오늘 밤 마을의 고맙다는 말은 모두 내가 썼어. 잘 자." },
    ],
  ],
  self: [
    [
      { text: "연못가 등불. 보리가 엎드려서 ‘ㄹ’을 쓰고, 지우고, 또 쓴다." },
      { text: "종이에 구멍이 났다. 보리는 새 종이를 꺼냈다." },
    ],
    [
      { text: "언덕 위 등불. 삐뚤빼뚤한 편지 한 통. 글씨만 봐도 누가 썼는지 알겠다." },
      { text: "옆 등불 아래에는 아무것도 걸려 있지 않다." },
    ],
    [
      { text: "빵집 앞 등불. 누룩이 반죽하다 말고 한 줄을 썼다. 밀가루 손자국이 찍혔다." },
      { text: "나머지 아홉 장은 밀가루 통 위에 그대로 있다." },
    ],
  ],
};

/** 밤길 안내: 지도의 NIGHT_STOPS와 같은 순서 */
export const NIGHT_TO = [
  "왼쪽 아래 연못가로",
  "위쪽 계단을 올라 언덕으로",
  "오른쪽 아래 빵집 앞으로",
];

/** 토론 카드: 내 선택 때문에 무언가를 잃은 사람이 묻는다 */
export const DEBATE: Record<Choice, { who: string; ask: string }> = {
  open: { who: "두루", ask: "마을은 안전해졌어. 그런데 나는 이제 어디서 노래해?" },
  closed: {
    who: "한솔",
    ask: "두루는 노래를 되찾았어. 그런데 보리가 또 안개 속으로 들어가면, 누가 찾아 줘?",
  },
  write: {
    who: "단추 할머니",
    ask: "편지는 많이 받았단다. 그런데 이 고운 말들은 누구한테 고맙다고 해야 하니?",
  },
  self: {
    who: "보리",
    ask: "두루 형은 한 줄을 썼대. 나는 한 줄도 못 썼어. 글씨 못 쓰는 사람은 고맙다고 못 해?",
  },
};
export const STARTERS = [
  "나는 ○○가 더 걱정돼. 왜냐하면…",
  "네 말도 맞아. 그런데 ○○는 어떻게 해?",
  "만약 내가 ○○라면…",
];

export interface Scene {
  at: SceneId;
  kind: "kept" | "given";
  who?: string;
  lines: string[];
  note: string;
}

/** 한 장의 두 선택은 같은 네 곳을 보여 주고, 한쪽이 지킨 곳은 반대쪽이 내준 곳이다. */
export const MORNING: Record<Choice, Scene[]> = {
  open: [
    {
      at: "hansol",
      kind: "kept",
      who: "한솔",
      lines: [
        "오랜만에 푹 잤어. 보리가 뒤척여도 등불이 보고 있으니까.",
        "창문도 열어 놨다니까. 이게 얼마 만인지.",
      ],
      note: "보리네 식구가 마음 놓고 잔 밤",
    },
    {
      at: "danchu",
      kind: "kept",
      who: "단추 할머니",
      lines: ["어젯밤엔 다리까지 걸어갔다 왔단다.", "돌부리 앞에서 등불이 반짝여 주더구나."],
      note: "단추 할머니의 밤 산책",
    },
    {
      at: "hill",
      kind: "given",
      lines: ["언덕에 아무도 없다.", "접힌 악보 한 장이 돌 밑에 눌려 있다. “이제 안 와도 됨.”"],
      note: "언덕에서 들리던 두루의 노래",
    },
    {
      at: "bori",
      kind: "given",
      who: "보리",
      lines: [
        "어젯밤에 마당에서 숨었는데, 등불이 또 “찾았다!” 했어.",
        "숨바꼭질? 이제 안 해. 숨을 데가 없는걸.",
      ],
      note: "보리의 숨바꼭질",
    },
  ],
  closed: [
    {
      at: "hansol",
      kind: "given",
      who: "한솔",
      lines: [
        "한숨도 못 잤어. 문 앞에 앉아 있었거든.",
        "이제 밤에는 꼭 같이 나가기로 보리랑 약속했어. 그래도 마음이 안 놓이더라.",
      ],
      note: "보리네 식구가 마음 놓고 자던 밤",
    },
    {
      at: "danchu",
      kind: "given",
      who: "단추 할머니",
      lines: [
        "어젯밤엔 문 앞까지만 나갔다가 들어왔단다.",
        "같이 걸어 줄 사람을 찾아봐야겠구나. 혼자 걷는 게 참 좋았는데.",
      ],
      note: "단추 할머니의 밤 산책",
    },
    {
      at: "hill",
      kind: "kept",
      who: "두루",
      lines: [
        "어젯밤에 끝까지 불렀어. 처음으로!",
        "등불이 안 본다고 생각하니까 되더라. 언젠가는… 들려줄지도 몰라.",
      ],
      note: "언덕에서 들리는 두루의 노래",
    },
    {
      at: "bori",
      kind: "kept",
      who: "보리",
      lines: [
        "어젯밤에 마당에서 숨었는데 아무도 못 찾았어! 진짜로!",
        "멀리는 아빠랑 같이 가야 하지만… 숨는 건 내가 일등이야.",
      ],
      note: "보리의 숨바꼭질",
    },
  ],
  write: [
    {
      at: "bori",
      kind: "kept",
      who: "보리",
      lines: ["할머니가 내 편지를 창문에 붙여 놨어!", "내 편지가 창문에 붙은 건 처음이야."],
      note: "보리가 전한 편지",
    },
    {
      at: "nuruk",
      kind: "kept",
      who: "누룩",
      lines: [
        "열 통 다 걸었어. 아침부터 다들 빵집에 와서 인사하더라.",
        "작년엔 무심한 사람이었는데, 올해는 아니야.",
      ],
      note: "누룩이 모두에게 전한 고마움",
    },
    {
      at: "danchu",
      kind: "given",
      who: "단추 할머니",
      lines: [
        "편지를 일곱 통 받았단다. 다 곱더구나.",
        "그런데 읽다가 자꾸 묻게 돼. 이건 누구 말이니?",
      ],
      note: "삐뚤어도 그 사람 글씨인 편지",
    },
    {
      at: "hill",
      kind: "given",
      who: "두루",
      lines: [
        "어젯밤에 한 줄 쓰다가 그만뒀어.",
        "깜박이 쓴 게 훨씬 나은데 뭐. 내 건 접어서 주머니에 넣었어.",
      ],
      note: "두루가 직접 쓴 한 줄",
    },
  ],
  self: [
    {
      at: "bori",
      kind: "given",
      who: "보리",
      lines: [
        "밤새 썼는데 ‘ㄹ’이 계속 지렁이가 됐어.",
        "그래서 못 걸었어. 오늘은 고맙다는 말을 못 전했어.",
      ],
      note: "보리가 전하려던 편지",
    },
    {
      at: "nuruk",
      kind: "given",
      who: "누룩",
      lines: [
        "한 통밖에 못 썼어. 아홉 명한테는 올해도 못 전했네.",
        "한솔 편지도 받았는데… “올해는 덜 탔더라”래. 칭찬 맞겠지?",
      ],
      note: "누룩이 모두에게 전하려던 고마움",
    },
    {
      at: "danchu",
      kind: "kept",
      who: "단추 할머니",
      lines: [
        "두루가 편지를 줬단다. 딱 한 줄인데 글씨가 삐뚤빼뚤해.",
        "그래서 벽에 붙였지. 이건 두루만 쓸 수 있는 편지란다.",
      ],
      note: "삐뚤어도 그 사람 글씨인 편지",
    },
    {
      at: "hill",
      kind: "kept",
      who: "두루",
      lines: [
        "어젯밤에 열 번 지우고 한 줄 썼어.",
        "짧지? 그래도 내가 쓴 거야. 외우지 않아도 기억나.",
      ],
      note: "두루가 직접 쓴 한 줄",
    },
  ],
};
export const sceneIds = (ch: ChapterNo) => MORNING[CHAPTERS[ch].sides[0]].map((s) => s.at);
