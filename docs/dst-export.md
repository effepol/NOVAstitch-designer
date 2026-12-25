# DST export

How NOVAstitch Designer writes a Tajima DST file. The editor's export dialog
and the command line (`novastitch convert design.nsd design.dst`) write the
same file, byte for byte: both use the same engine (`crates/core/src/io.rs`
`export_with`, then `crates/formats/src/dst.rs`). The test
`ui/src/nova/core/cliConvert.test.ts` checks it on a design with a satin over
foam, a layered 3D, a join link, a jump link and lock stitches.

The engine's stitch plan is in millimetres with y pointing down (as on the
canvas). The DST writer turns it into the format's records.

## The file

- **Header**: 512 bytes of text (`LA:` the design's name, at most 16 ASCII
  characters, «Untitled» when empty; `ST:` the number of records; `CO:` colour
  changes and stops together; `+X -X +Y -Y` the extent; `AX AY` the last
  position), then the records, then the end mark `00 00 F3`.
- **Records**: 3 bytes each, a movement relative to the previous point in
  balanced ternary, and its kind (stitch, jump, colour change, end).

## Units and directions

- **0.1 mm**: every position is rounded to a tenth of a millimetre.
- **y up**: DST's y axis points up, the plan's down: the writer flips y
  (`encode_record`). A design looks the same on the machine as in the editor.
- **Origin**: the centre of the design, unless the design sets its own origin
  (`options.origin`, a point in mm): then that point is (0, 0).

## Longest movement: 12.1 mm

One record moves at most 121 units (12.1 mm) in x and in y. Longer
movements are split into equal pieces:

- a **stitch** longer than 12.1 mm becomes several stitches (as Ink/Stitch's
  `sew_to`), so the thread lies along the same line;
- a **jump** longer than 12.1 mm becomes several jumps, and the last one lands
  exactly on the target (Ink/Stitch's `full_jump`).

Before writing, the machine settings' *maximum stitch* (12.1 mm by default)
splits longer stitches and jumps of the plan the same way (`export_plan`).

## Trim = 3 jumps

DST has no trim command. A trim is written as three jumps that leave the needle
where it was: (+0.2, +0.2), (−0.4, −0.4), (+0.2, +0.2) mm. Machines with a
thread cutter recognise them and cut; on reading, three jumps in a row are read
back as a trim (pystitch's `trim_at = 3`).

## Stop = colour change

DST has one command for both: a **colour change** (`00 00 C3`). A machine stop
(*stop after* on an object, the steps of an appliqué, the stop before a foam
satin to lay the foam) is written the same way; the machine stops and waits as
it does for a new thread. The header's `CO:` counts both.

A colour change cuts the thread by itself: no trim is written right before it.
When the design sets a *stop position* (`options.stopPosition`), the frame
moves out to it before every stop and comes back after.

## When the thread is cut

Between two stitch runs (within an object or from one object to the next):

- a gap **longer than the trim distance** (machine settings, 10 mm by
  default; an object can set its own minimum jump) is cut: lock, trim, jump,
  lock;
- a gap up to the **sew-through length** (machine settings `sewThrough`, 3 mm
  by default) is **sewn through**;
- a gap between the two, from one object to the next, is sewn through when
  what is sewn later covers it, and cut when it would show;
- **inside a letter** (NOVAstitch): between two pieces of one letter of a
  lettering, not all in satin, a way nobody chose with more than 0.5 mm out of
  what is sewn later is not sewn: up to the sew-through length it is a locked jump, longer it is
  cut. The letters all in satin, and the ways between two letters, follow the
  rules above;
- **jumps without trim** (NOVAstitch, machine settings `jumpUpTo`, off by
  default): a connection from one object to the next that would be cut is a
  jump without a trim up to `jumpUpTo`, also over the trim distance; up to
  `jumpLockOver` it has no locks, a longer one is locked before and after.
  Within an object, and a link chosen by hand, nothing changes;
- after a **force lock**, the next connection follows the same rules (if it
  is cut, the forced lock is its only lock);
- **trim after** / **stop after** on an object: always cut after it (and stop);
- **link join** (NOVAstitch): sewn through whatever the distance, in running
  stitches of 2.5 mm, without locks;
- **one stitch up to 5 mm** (NOVAstitch): a straight way sewn from one object to
  the next, 5 mm long at most, is a single stitch when a needle point between
  its ends would fall on bare fabric; on what the design sews it keeps the
  stitches of 2.5 mm. The same holds between two nodes of a passage written by
  Optimize, with the passage's own stitch length. When to cut does not change;
- **link jump** (NOVAstitch): locked, a jump, locked; no trim;
- the **end** of the design: lock, a last trim, the end mark.

*trim after* and *stop after* win over a link.

## A satin in several visits (NOVAstitch)

A satin column can be sewn in several visits, each one an object in the sewing
order: a copy of the column with `span` (`from`, `to`: points, taken onto the
column's centre) and `visitOf` (the column's id).

- The cover rows are those of the whole column, plotted as when it is sewn in
  one go; a visit sews the rows whose middle lies between `from` and `to`, from
  `from` to `to`, either way. The visits of one column, end to end, sew every
  stitch of it once: no hole and no stitch twice at a joint.
- `underlay: "own"`: first the column's underlay under the stretch only, out
  from `from` and back to it. With the automatic underlay, none on a column
  under 1.2 mm (the underlay threshold); an underlay chosen by hand stays under
  every visit, as under the whole column. `"none"`: only the cover.
- A visit from end to end along the column is the column as before.
- The column's trim after, stop after and force lock act after its last visit
  in the sewing order only, as at the end of the whole column.
- A visit joined to what follows ends on its last row at the point nearest
  where that leaves (as a joined satin, rule (c)): the way on does not cross
  the column just sewn.
- On a ring (the O of a letter) a visit does not cross the seam (where the
  ring starts and ends): a visit to the seam goes on to the ring's end, one
  from it starts at its start. In one visit, `from` = `to`: the whole ring from
  that point round back to it, its own underlay out and back on either side;
  the row where the ring closes is sewn once.
- `from` and `to` are taken onto the centre between its samples: an end a
  hair inside a ring's seam says which way the visit goes.
- The engine gives its centre of a column and the place of each cover row
  along it (`satinCentre(doc, id)` in the wasm engine: `points`, `s`, `total`,
  `ring`, `rows`), for a tour to put `from` and `to` between two rows.
- Not for several columns in one object, foam or a bisatin: those are sewn
  whole.

## Where a fill starts and ends (NOVAstitch)

A fill with a start chosen for it (S, by the user or by a tour) is entered at
S and left at its end (E), as the tour arrives and leaves (rule 1922):

- S counts when it is in the shape or on its outline, within 0.001 mm of it,
  on every side and corner, at any angle of the rows. The first stitch is S.
- E: the last stitch is on it, or a step from it (≤ 0.2 mm).
- With E, the part sewn last (the only one, or the last island) is sewn by
  sections, as Ink/Stitch's path: a road from S toward E under rows not yet
  sewn, then the rows, the last one ending beside E. The needle reaches E
  within one stitch of the last row and never travels over sewn rows for
  more than 1 mm, S and E on the same side included (rule 1922, rev 1952).
  A fill without E is sewn as before, stitch for stitch.
- A start further out is only a hint, as before. The cross stitch keeps its
  own rule (the nearest cross first).

## Lock stitches (ties)

- **On by default** (machine settings `ties`): a tie-in where the needle starts
  after a cut, a jump or a colour change, a tie-off before them.
- **Default shape**: *half stitch* at the start and at the end (Ink/Stitch's
  default), 100 % size; the back-and-forth lock is 0.7 mm long.
- An object can choose its own (`ties`: both, start, end, none; `lock`: the
  shape, size and length at each end), and *force lock* locks the end even
  when no cut follows.
- A sew-through connection and a link join have no locks.

## Shortest stitch

Stitches shorter than the **minimum stitch** (machine settings, 0.3 mm by
default; an object can set its own) are dropped when they change nothing: the
run always lands on its last point and keeps every turn (a fill's step to the
next row).

## Where the values live

| What | Default | Where |
|---|---|---|
| Unit, y flip, 12.1 mm per record | fixed by the format | `crates/formats/src/dst.rs` |
| Trim as 3 jumps | fixed (`TRIM_AT = 3`) | `crates/formats/src/dst.rs` |
| Trim distance | 10 mm | machine settings `trimDistance`, object `minJump`; for new designs, the user's base values |
| Sew-through length | 3 mm | machine settings `sewThrough`; for new designs, the user's base values |
| Inside a letter, uncovered up to | 0.5 mm; jump up to the sew-through length | `crates/core/src/assemble.rs` `LETTER_UNCOVERED` |
| Jumps without trim | off (0) | machine settings `jumpUpTo`, `jumpLockOver` |
| Link join stitch | 2.5 mm | `crates/core/src/sewn.rs` `JOIN_STITCH` |
| One stitch over bare fabric | up to 5 mm | `crates/core/src/sewn.rs` `ONE_STITCH` |
| Lock stitches | on, half stitch, 100 %, 0.7 mm | machine settings `ties`, `lockStart`, `lockEnd`, `lockScale`, `lockLength` |
| Minimum stitch | 0.3 mm | machine settings `minStitch`, object `minStitch` |
| Maximum stitch | 12.1 mm | machine settings `maxStitch` |

## Changes

Every change to the DST export (the writer, the plan's trims, ties, jumps or
stitch lengths, the defaults above) is written down here, with its date and
pull request, in the same change that makes it (Architect, 25/11).

| Date | Change | Pull request |
|---|---|---|
| 25/11/2026 | This document: the conventions as they are | #95 |
| 07/12/2026 | A joined satin starts where its link arrives and ends on its last cover row, a step (≤ 0.2 mm) from the next link | #311, #315 |
| 07/12/2026 | After a force lock the next connection follows the automatic rule: a long one is trimmed, with no second lock | #316 |
| 07/12/2026 | Thresholds: sewn through up to 3 mm (`sewThrough`, new); 3–10 mm sewn when covered, trimmed when visible; trimmed over 10 mm (`trimDistance` 10 by default, was 3; values saved in a design are kept); a sewn connection over the sew-through length is sewn in running stitches of 2.5 mm, and the rule holds within an object too | #318 |
| 07/12/2026 | New designs take the user's base values for `sewThrough` and `trimDistance` (Machine section ▸ «Use as the base for new designs»), over the machine chosen for new designs; saved designs keep their own | #332 |
| 08/12/2026 | A satin in several visits (`span`, `visitOf`, new): the visits cut the whole column's cover at the rows; without them nothing changes | #337 |
| 08/12/2026 | A fill's start on its outline counts on every side (before: only the top and left edges); elsewhere nothing changes | #340 |
| 09/12/2026 | A fill with E is sewn by sections, as Ink/Stitch's path, its last row ending beside E (before: all rows from S, then a travel to E over them, up to 31 mm on a 30×20 rectangle); a fill without E is unchanged | #345 |
| 11/12/2026 | Jumps without trim between objects, off by default (`jumpUpTo`, `jumpLockOver`, new; nothing changes while they are 0) | #335 |
| 25/12/2026 | A straight way of up to 5 mm between two objects, or between two nodes of a passage written by Optimize, is one stitch where a needle point between its ends would fall on bare fabric (before: stitches of 2.5 mm, or of the passage's length); trims are unchanged. Designs already saved change too when they are opened | contract rev 2469, 2522 |
| 25/12/2026 | Inside a letter not all in satin, a way nobody chose with more than 0.5 mm uncovered is a locked jump up to the sew-through length and a trim beyond (before: sewn up to 3 mm, and beyond with up to 1 mm uncovered). Designs already saved change too when they are opened, where the link is not written in the file | #549 |
