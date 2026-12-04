// NOVAstitch (correzioni della build 0.3.0-3, 04/12): the lettering's tools in the Tools menu, after
// Lettering — text on path, batch lettering (a section of the lettering's properties) and the font window.
import { openSection } from "../../components/ui";
import { useStore } from "../../store";

/** Show the properties panel at the selected lettering's section `title` (opened, scrolled to). */
export function showLetteringSection(title: string): void {
  const s = useStore.getState();
  s.setLayout({ showInspector: true });
  s.set({ inspectorTab: "selection" });
  const go = () => {
    openSection("selection", title);
    setTimeout(() => {
      if (typeof document === "undefined") return;
      const el = document.querySelector<HTMLElement>(`.section[data-depth="0"][data-section="${CSS.escape(title)}"]`);
      el?.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 60);
  };
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(go);
  else go();
}
