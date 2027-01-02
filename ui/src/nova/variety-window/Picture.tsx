// Module q: a variety's picture, made when it comes into view.

import { useEffect, useRef, useState } from "react";
import type { Patch, VarietyKind } from "../varieties/varieties";
import { picture, pictureKey, pictureNow } from "./pictures";

export function Picture({ kind, data, width, height }: { kind: VarietyKind; data: Patch; width: number | "100%"; height: number }) {
  const box = useRef<HTMLSpanElement>(null);
  const key = pictureKey(kind, data);
  const [made, setMade] = useState<{ key: string; url: string } | null>(null);
  const url = pictureNow(key) ?? (made?.key === key ? made.url : undefined);
  useEffect(() => {
    if (pictureNow(key) || !box.current) return;
    let seen = false;
    let live = true;
    const watch = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting;
        if (seen)
          picture(kind, data, () => live && seen).then(
            (u) => live && u && setMade({ key, url: u }),
            (e) => console.error("nova: variety picture", e),
          );
      },
      { rootMargin: "150px" },
    );
    watch.observe(box.current);
    return () => {
      live = false;
      watch.disconnect();
    };
    // the key says all of kind and data
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const size = { width, height, display: "block", borderRadius: "var(--r-sm)" } as const;
  return (
    <span ref={box} data-q-picture={url ? "made" : "wait"} style={{ ...size, background: "var(--bg-2)", overflow: "hidden" }}>
      {url && <img src={url} alt="" draggable={false} style={{ ...size, objectFit: "cover" }} />}
    </span>
  );
}
