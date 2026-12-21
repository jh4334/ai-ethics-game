import { useEffect, useState } from "react";

import { send, type Seat } from "./room";
import type { Answer } from "./state";
import type { ChapterNo } from "./story";

export type SendState = "idle" | "sending" | "sent" | "retry" | "gone";

/** 답이 바뀔 때마다 보내고, 실패하면 5초마다 다시 보낸다. */
export function useSend(
  seat: Seat | null,
  ch: ChapterNo,
  first: Answer | undefined,
  last: Answer | undefined,
): SendState {
  const [state, setState] = useState<SendState>("idle");
  useEffect(() => {
    if (!seat || !first) {
      setState("idle");
      return;
    }
    let off = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setState("sending");
    const attempt = async () => {
      try {
        const ok = await send(seat, ch, first, last);
        if (!off) setState(ok ? "sent" : "gone");
      } catch {
        if (off) return;
        setState("retry");
        timer = setTimeout(attempt, 5000);
      }
    };
    void attempt();
    return () => {
      off = true;
      clearTimeout(timer);
    };
  }, [seat, ch, first, last]);
  return state;
}

export const SEND_TEXT: Record<SendState, string> = {
  idle: "",
  sending: "선생님 화면으로 보내는 중…",
  sent: "선생님 화면으로 보냈어요.",
  retry: "아직 못 보냈어요. 인터넷이 이어지면 다시 보낼게요.",
  gone: "수업을 찾을 수 없어요. 선생님께 손을 들어 알려 주세요.",
};
