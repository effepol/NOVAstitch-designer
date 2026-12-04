// NOVAstitch (correzioni della build 0.3.0-3, 04/12): «Reset preferences» puts back what its note
// promises — look, hints, snapping and arrow-key steps. Filum's button reset only the preferences
// record; the theme (its own key) and the smart guides (a view setting) stayed as they were.
import { DEFAULT_PREFS } from "../../lib/prefs";
import { useStore } from "../../store";

export function resetPreferences(): void {
  const s = useStore.getState();
  s.setPrefs(DEFAULT_PREFS);
  s.setTheme("light");
  s.setView({ smartGuides: true });
}
