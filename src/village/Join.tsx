import { useEffect, useState, type FormEvent } from "react";

import { cleanCode, join, leaveSeat, loadSeat, ONLINE, type Seat } from "./room";

/** 첫 화면의 수업 코드 칸. DB가 꺼져 있으면 아무것도 보이지 않는다. */
export function Join({
  seat,
  code,
  setCode,
  onBusy,
  onSeat,
}: {
  seat: Seat | null;
  /** 칸에 적힌 숫자. 시작 버튼도 적힌 코드로 먼저 들어가야 해서 밖에 둔다 */
  code: string;
  setCode: (code: string) => void;
  onBusy: (busy: boolean) => void;
  /** fresh: 이 기기가 처음 들어온 수업 */
  onSeat: (s: Seat | null, fresh: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  /** 주소의 코드는 들어간 다음이나 칸을 고칠 때 지운다. 확인 도중 새로고침해도 예전 수업으로 가지 않게. */
  const dropQr = () =>
    window.history.replaceState(window.history.state, "", window.location.pathname);
  const enter = async (value: string) => {
    if (value.length < 6) return setMsg("숫자 여섯 개를 모두 넣어 주세요.");
    setBusy(true);
    onBusy(true);
    setMsg("");
    try {
      const r = await join(value);
      if (r) {
        dropQr();
        onSeat(r.seat, r.fresh);
      } else {
        // 선생님이 닫은 수업이면 자리도 잊는다
        if (loadSeat()?.code === value) leaveSeat();
        setMsg("없는 코드예요. 숫자를 다시 확인해 주세요. 코드 없이 하려면 칸을 비워요.");
      }
    } catch {
      // 이미 들어와 있던 수업이면, 인터넷이 끊겨도 하던 것을 이어서 한다
      const old = loadSeat();
      if (old?.code === value) {
        dropQr();
        onSeat(old, false);
      } else
        setMsg(
          "인터넷 연결을 확인하고 다시 눌러 주세요. 칸을 비우고 시작하면 선생님 화면에는 답이 안 보여요.",
        );
    }
    setBusy(false);
    onBusy(false);
  };

  useEffect(() => {
    if (!ONLINE) return;
    const fromQr = cleanCode(new URLSearchParams(window.location.search).get("c") ?? "");
    const old = loadSeat();
    if (fromQr.length === 6) {
      setCode(fromQr);
      void enter(fromQr);
    } else {
      if (fromQr) dropQr();
      if (old) onSeat(old, false);
    }
    // 처음 열 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!ONLINE) return null;
  if (seat)
    return (
      <p className="bv-join">
        수업 {seat.code}에 들어왔어요.
        <button
          className="bv-text"
          onClick={() => {
            leaveSeat();
            setCode("");
            onSeat(null, false);
          }}
        >
          나가기
        </button>
      </p>
    );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void enter(code);
  };
  return (
    <form id="bv-join" className="bv-join" onSubmit={submit}>
      <label htmlFor="bv-code">수업 코드</label>
      <input
        id="bv-code"
        value={code}
        onChange={(e) => {
          dropQr();
          setCode(cleanCode(e.target.value));
        }}
        readOnly={busy}
        inputMode="numeric"
        autoComplete="off"
        placeholder="숫자 6개"
        aria-describedby="bv-join-msg"
      />
      <button disabled={busy}>{busy ? "확인 중" : "들어가기"}</button>
      <span id="bv-join-msg" role="status">
        {msg || "선생님이 알려 준 코드가 있으면 먼저 넣어요."}
      </span>
    </form>
  );
}
