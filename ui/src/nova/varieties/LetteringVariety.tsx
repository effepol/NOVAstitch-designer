// Module q (rev 2791): «Varietà» in the lettering's panel: the same fields as a shape's, for all the letters together.
// A font with both columns and fills has them twice, each kind its own.

import type { DesignObject } from "../../types";
import { Row } from "../../components/ui";
import { t as tFilum } from "../i18n/filum";
import { piecesOfKind } from "./lettering";
import { VarietyFields } from "./Panel";

const none = () => {};

export function LetteringVariety({ objects }: { objects: DesignObject[] }) {
  const kinds = (["satin", "tatami"] as const).map((kind) => ({ kind, pieces: piecesOfKind(objects, kind) })).filter(({ pieces }) => pieces.length);
  if (!kinds.length) return null;
  return (
    <fieldset data-nova="n" data-q-lettering-variety disabled={objects.some((o) => o.locked)} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
      {kinds.map(({ kind, pieces }) => (
        <div key={kind} data-kind={kind}>
          {kinds.length > 1 && (
            <Row label={tFilum(`filum.digitalizza.${kind}`)}>
              <span />
            </Row>
          )}
          <VarietyFields o={pieces[0]} targets={pieces.map((o) => o.id)} lettering up={none} live={none} begin={none} />
        </div>
      ))}
    </fieldset>
  );
}
