import type { Stats } from "./data";

type Mood = "happy" | "calm" | "tired" | "worried";

/**
 * 키우는 AI '도트'. 능력치가 오르면 겉모습이 하나씩 달라진다(프린세스메이커식 성장 표시).
 * 똑똑함 → 안경, 공정함 → 저울 배지, 비밀지킴 → 자물쇠 목도리, 솔직함 → 머리 위 불빛, 친구신뢰 → 주변 반딧불
 */
export function Dot({ stats, mood, size = 220 }: { stats: Stats; mood: Mood; size?: number }) {
  const grown = (k: keyof Stats, t = 50) => stats[k] >= t;
  const body = mood === "tired" ? "#55608a" : "#1f2a4a";
  const eyeY = mood === "tired" ? 112 : 106;
  return (
    <svg
      viewBox="0 0 220 220"
      width={size}
      height={size}
      role="img"
      aria-label={`도트 (${moodLabel(mood)})`}
    >
      {/* 친구신뢰: 주변 반딧불 */}
      {grown("trust", 45) &&
        [
          [30, 60],
          [190, 70],
          [24, 150],
          [196, 160],
          [110, 20],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="5" fill="#f2c14e" opacity=".85">
            <animate
              attributeName="opacity"
              values=".2;.9;.2"
              dur={`${1.6 + i * 0.3}s`}
              repeatCount="indefinite"
            />
          </circle>
        ))}
      {/* 솔직함: 머리 위 불빛 */}
      {grown("honest", 45) && (
        <g>
          <circle cx="110" cy="38" r="12" fill="#ffe27a" />
          <circle cx="110" cy="38" r="20" fill="#ffe27a" opacity=".3" />
        </g>
      )}
      {/* 몸 */}
      <ellipse cx="110" cy="190" rx="52" ry="8" fill="#0003" />
      <circle cx="110" cy="115" r="66" fill={body} />
      <circle cx="86" cy="88" r="14" fill="#ffffff22" />
      {/* 눈 */}
      {mood === "tired" ? (
        <g stroke="#fff8e6" strokeWidth="4" strokeLinecap="round">
          <path d={`M78 ${eyeY} h18`} />
          <path d={`M124 ${eyeY} h18`} />
        </g>
      ) : (
        <g fill="#fff8e6">
          <circle cx="87" cy={eyeY} r="9" />
          <circle cx="133" cy={eyeY} r="9" />
          <circle cx="89" cy={eyeY - 2} r="3" fill={body} />
          <circle cx="135" cy={eyeY - 2} r="3" fill={body} />
        </g>
      )}
      {/* 입 */}
      {mood === "happy" && (
        <path
          d="M92 132 Q110 148 128 132"
          stroke="#f2c14e"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
      )}
      {mood === "calm" && (
        <path d="M96 136 h28" stroke="#f2c14e" strokeWidth="4" strokeLinecap="round" />
      )}
      {mood === "worried" && (
        <path
          d="M94 140 Q110 128 126 140"
          stroke="#f2c14e"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
      )}
      {mood === "tired" && <ellipse cx="110" cy="138" rx="6" ry="4" fill="#f2c14e" />}
      {/* 똑똑함: 안경 */}
      {grown("smart", 50) && (
        <g stroke="#f2c14e" strokeWidth="3" fill="none">
          <circle cx="87" cy={eyeY} r="15" />
          <circle cx="133" cy={eyeY} r="15" />
          <path d={`M102 ${eyeY} h16`} />
        </g>
      )}
      {/* 비밀지킴: 자물쇠 목도리 */}
      {grown("privacy", 45) && (
        <g>
          <path d="M60 158 Q110 182 160 158 L156 170 Q110 194 64 170 Z" fill="#8a5cc7" />
          <rect x="102" y="170" width="16" height="13" rx="3" fill="#f2c14e" />
          <path d="M105 170 v-5 a5 5 0 0 1 10 0 v5" stroke="#f2c14e" strokeWidth="3" fill="none" />
        </g>
      )}
      {/* 공정함: 저울 배지 */}
      {grown("fair", 45) && (
        <g transform="translate(150 70)">
          <circle r="17" fill="#2f9e72" />
          <path
            d="M-9 -3 h18 M0 -9 v14 M-11 2 l2 -5 l2 5 z M7 2 l2 -5 l2 5 z"
            stroke="#fff"
            strokeWidth="2"
            fill="#fff"
          />
        </g>
      )}
    </svg>
  );
}

function moodLabel(m: Mood) {
  return { happy: "기분 좋음", calm: "차분함", tired: "지침", worried: "걱정됨" }[m];
}
