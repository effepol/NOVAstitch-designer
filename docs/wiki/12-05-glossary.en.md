# 12.5 Glossary

The words the program and this manual use to talk about the needle path.

| Word | What it means | See |
|---|---|---|
| **Trim** | The machine cuts the thread and starts again further on. Every trim stops the machine and needs lock stitches. In a design not optimised, a jump longer than **Trim jumps over** ends with a trim; in an optimised design, every stretch in sight beyond **Sew through up to** | [8.2](08-02-start-end.en.md), [8.7](08-07-optimise-design.en.md) |
| **Jump** | The thread runs over the fabric from one point to another, with no stitches. A jump without a trim stays on the embroidery and is cut by hand | [8.1](08-01-sequence.en.md), [8.8](08-08-optimise-settings.en.md) |
| **Lock stitch** | A few small stitches at the start or end of a piece that lock the thread so it does not pull out. They are set in the **Sequence** or in the properties, **Commands** section | [4.1](04-01-properties.en.md), [8.1](08-01-sequence.en.md) |
| **Hidden passage** | A straight-stitch connection that runs **under what is sewn later**: a fill, a column, a running or triple stitch line. Once the next piece is sewn, the passage does not show | [8.7](08-07-optimise-design.en.md#hidden-passages) |
| **Sparse satin** | A sparse zigzag from one rail to the other, which **Optimise design** sews when the thread has to go back along a column already sewn in the same thread. Two points on the same rail are 0.9 mm apart. It is allowed | [8.7](08-07-optimise-design.en.md#sparse-satin-along-the-columns) |
| **Over the sewing** | A piece of thread running over stitches already made | [8.7](08-07-optimise-design.en.md#over-the-sewing-allowed-and-not-allowed) |
| **Allowed over the sewing** | Each continuous piece over the sewing stays within **Pieces over the sewing allowed up to** (1 mm by default): the thread disappears among the stitches. The exception is the stitch that joins two parts of the same column: over the sewing it is allowed up to 3 mm | [8.8](08-08-optimise-settings.en.md) |
| **Over the sewing not allowed** | A piece over the sewing longer than that value: the thread shows on top of the embroidery. **Optimise design** counts it as worse | [8.7](08-07-optimise-design.en.md#the-net-never-worse-than-before) |
| **Thread in sight** | Connecting straight stitch that nothing covers | [8.7](08-07-optimise-design.en.md#the-digitisers-criterion) |
| **Travel with the thread cut** | The needle's travel from each trim or colour change to the first stitch sewn after it. It is the last item **Optimise design** compares | [8.7](08-07-optimise-design.en.md#the-net-never-worse-than-before) |
| **De-optimise** | Brings the design back to how it was before **Optimise design**, in one `Ctrl+Z` step | [8.9](08-09-after-optimise.en.md#de-optimise) |
| **Fabric changed** | The notice that appears when the fabric of an optimised design is no longer the one it was optimised for | [8.9](08-09-after-optimise.en.md#fabric-changed) |
| **Locked object** | An object with the lock: it shows and is sewn, is not moved or changed, and **Optimise design** does not reorder it | [8.4](08-04-organize.en.md#locking) |
