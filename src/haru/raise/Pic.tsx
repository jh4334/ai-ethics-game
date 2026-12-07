import { useState, type CSSProperties, type ReactNode } from "react";

/** 그림이 없거나 못 불러오면 대신 보여 줄 것을 받는 이미지 */
export function Pic({
  src,
  alt,
  className,
  style,
  fallback,
}: {
  src?: string | undefined;
  alt: string;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  fallback?: ReactNode;
}) {
  const [bad, setBad] = useState<string | null>(null);
  if (!src || bad === src) return <>{fallback ?? null}</>;
  return (
    <img
      // 서버가 그린 화면에서는 onError가 붙기 전에 이미 실패했을 수 있어 한 번 더 확인한다
      ref={(el) => {
        if (el?.complete && el.naturalWidth === 0) setBad(src);
      }}
      src={src}
      alt={alt}
      className={className}
      style={style}
      onError={() => setBad(src)}
      draggable={false}
    />
  );
}
