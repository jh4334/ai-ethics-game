/**
 * 「깜박마을」 1장 — 등불의 눈
 * 글만 모아 둔 파일. 두 선택은 근거 수(3:3)와 아침의 결과 수(지킨 것 2 : 내준 것 2)가 항상 같아야 한다.
 */

export type Choice = "open" | "closed";
export type ReasonId = "fast" | "wish" | "fog" | "secret" | "mistake" | "hide";
export type NpcId = "hansol" | "danchu" | "gureum" | "duru" | "nuruk" | "bori";
export type SceneId = "hansol" | "danchu" | "hill" | "bori";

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
};

export const REASONS: Record<ReasonId, { side: Choice; from: NpcId; label: string }> = {
  fast: { side: "open", from: "hansol", label: "위험할 때 빨리 찾을 수 있어야 한다" },
  wish: { side: "open", from: "danchu", label: "지켜봐 주길 바라는 사람도 있다" },
  fog: { side: "open", from: "gureum", label: "사람의 눈만으로는 다 지킬 수 없다" },
  secret: { side: "closed", from: "duru", label: "잘못이 없어도 숨기고 싶은 일은 있다" },
  mistake: { side: "closed", from: "nuruk", label: "등불이 잘못 보면 누군가 억울해진다" },
  hide: { side: "closed", from: "bori", label: "아무도 안 보는 시간이 필요하다" },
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

export const INTRO: Line[] = [
  { text: "해가 지면 안개가 내려오는 곳. 깜박마을에 손님이 한 명 도착했다." },
  { text: "그 손님이 바로 너다." },
  { who: K, text: "안녕. 나는 깜박. 이 마을 등불을 모두 돌보는 인공지능이야." },
  { who: K, text: "내 등불에는 눈이 있어. 어젯밤엔 그 눈으로 길 잃은 보리를 찾았어." },
  { who: K, text: "그런데 다른 것도 같이 봐 버렸어. 그래서 고맙다는 사람도, 화난 사람도 있어." },
  { who: K, text: "오늘 밤, 나는 눈을 뜨고 있어야 할까? 감아야 할까?" },
  { who: K, text: "마을 사람은 다 자기 편이 있잖아. 손님인 네가 듣고 정해 줘." },
];

export const NPC_TALK: Record<NpcId, { reason: ReasonId; lines: string[]; again: string }> = {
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
};

export const KEEPER = {
  needMore:
    "아직 이야기가 모자라. 마을을 더 걸어 볼래? 머리 위에 점 세 개가 뜬 사람은 할 말이 있어.",
  needOther: "한쪽 이야기를 많이 들었구나. 생각이 다른 사람도 찾아가 줄래?",
  ready: [
    "많이 듣고 왔구나. 나도 생각해 봤어.",
    "나는 지키려고 봤어. 그런데 보니까 알게 됐고, 알게 되니까 말하게 됐어.",
    "어느 쪽이 맞는지 나는 계산할 수 없어. 그러니 네가 정해 줘.",
  ],
  night: {
    open: "알았어. 오늘 밤은 눈을 뜨고 있을게. 빵집 2층에 네 잠자리가 있어. 반짝이는 곳을 따라 걸어가 봐.",
    closed:
      "알았어. 오늘 밤은 눈을 감을게. 빵집 2층에 네 잠자리가 있어. 반짝이는 곳을 따라 걸어가 봐.",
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
};

/** 내가 정한 밤을 직접 걷는다. 들르는 곳마다 좋은 점 한 줄, 걸리는 점 한 줄. */
export const NIGHT_WALK: Record<Choice, Line[][]> = {
  open: [
    [
      { text: "연못가. 내가 걷는 대로 빛이 따라와서 발밑이 환하다." },
      { who: "깜박", text: "손님, 연못가. 밤 9시 4분. 적어 뒀어." },
    ],
    [
      { text: "언덕 위. 계단 하나하나가 잘 보여서 넘어질 걱정이 없다." },
      { who: "깜박", text: "손님, 언덕 위. 여기서 하품을 한 번 했네. 적어 뒀어." },
    ],
    [
      { text: "빵집 앞. 문 앞까지 빛이 바래다주었다." },
      { who: "깜박", text: "손님이 오늘 밤 걸은 길을 모두 기억할게. 잘 자." },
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
};
export const STARTERS = [
  "나는 ○○가 더 걱정돼. 왜냐하면…",
  "네 말도 맞아. 그런데 ○○는 어떻게 해?",
  "만약 내가 ○○라면…",
];

export interface Scene {
  kind: "kept" | "given";
  who?: string;
  lines: string[];
  note: string;
}

export const MORNING: Record<Choice, Record<SceneId, Scene>> = {
  open: {
    hansol: {
      kind: "kept",
      who: "한솔",
      lines: [
        "오랜만에 푹 잤어. 보리가 뒤척여도 등불이 보고 있으니까.",
        "창문도 열어 놨다니까. 이게 얼마 만인지.",
      ],
      note: "보리네 식구가 마음 놓고 잔 밤",
    },
    danchu: {
      kind: "kept",
      who: "단추 할머니",
      lines: ["어젯밤엔 다리까지 걸어갔다 왔단다.", "돌부리 앞에서 등불이 반짝여 주더구나."],
      note: "단추 할머니의 밤 산책",
    },
    hill: {
      kind: "given",
      lines: ["언덕에 아무도 없다.", "접힌 악보 한 장이 돌 밑에 눌려 있다. “이제 안 와도 됨.”"],
      note: "언덕에서 들리던 두루의 노래",
    },
    bori: {
      kind: "given",
      who: "보리",
      lines: [
        "어젯밤에 마당에서 숨었는데, 등불이 또 “찾았다!” 했어.",
        "숨바꼭질? 이제 안 해. 숨을 데가 없는걸.",
      ],
      note: "보리의 숨바꼭질",
    },
  },
  closed: {
    hansol: {
      kind: "given",
      who: "한솔",
      lines: [
        "한숨도 못 잤어. 문 앞에 앉아 있었거든.",
        "이제 밤에는 꼭 같이 나가기로 보리랑 약속했어. 그래도 마음이 안 놓이더라.",
      ],
      note: "보리네 식구가 마음 놓고 자던 밤",
    },
    danchu: {
      kind: "given",
      who: "단추 할머니",
      lines: [
        "어젯밤엔 문 앞까지만 나갔다가 들어왔단다.",
        "같이 걸어 줄 사람을 찾아봐야겠구나. 혼자 걷는 게 참 좋았는데.",
      ],
      note: "단추 할머니의 밤 산책",
    },
    hill: {
      kind: "kept",
      who: "두루",
      lines: [
        "어젯밤에 끝까지 불렀어. 처음으로!",
        "등불이 안 본다고 생각하니까 되더라. 언젠가는… 들려줄지도 몰라.",
      ],
      note: "언덕에서 들리는 두루의 노래",
    },
    bori: {
      kind: "kept",
      who: "보리",
      lines: [
        "어젯밤에 마당에서 숨었는데 아무도 못 찾았어! 진짜로!",
        "멀리는 아빠랑 같이 가야 하지만… 숨는 건 내가 일등이야.",
      ],
      note: "보리의 숨바꼭질",
    },
  },
};
export const SCENE_IDS: SceneId[] = ["hansol", "danchu", "hill", "bori"];

export const QUESTIONS = [
  "나와 까닭이 다른 친구의 말 중에서 가장 고개가 끄덕여진 것은?",
  "내 선택 때문에 무언가를 잃은 사람에게 뭐라고 말해 줄까?",
  "“길 잃었을 때만 눈을 뜨기”로 하면 해결될까? 길을 잃었는지는 누가, 어떻게 정할까?",
  "우리 동네나 학교에도 ‘깜박의 눈’ 같은 것이 있을까?",
];
