// Module q (rev 2632, 2782): a font's picture in the font window, made when it comes into view.

import { useEffect, useRef, useState } from "react";
import { FABRIC, fontPicture } from "./fontPictures";

export function FontPicture({ font, without }: { font: string; without: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [url, setUrl] = useState<string | null | undefined>();
  useEffect(() => {
    let [seen, live] = [false, true];
    const watch = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting;
        if (seen)
          fontPicture(font, () => live && seen).then(
            (u) => live && (u || seen) && setUrl(u),
            (e) => (console.warn("nova: font picture", e), live && setUrl(null)),
          );
      },
      { rootMargin: "100px" },
    );
    watch.observe(box.current!);
    return () => {
      live = false;
      watch.disconnect();
    };
  }, [font]);
  return (
    <span ref={box} className="nova-font-picture" style={url ? { background: FABRIC } : undefined} data-q-font-picture={url ? "made" : url === null ? "none" : "wait"}>
      {url ? <img src={url} alt="" draggable={false} /> : url === null ? without : null}
    </span>
  );
}
