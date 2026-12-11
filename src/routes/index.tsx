import { createFileRoute, redirect } from "@tanstack/react-router";

// 이 저장소의 게임은 깜박마을 하나다. 주소만 쳐도 바로 열리게 한다.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/village" });
  },
});
