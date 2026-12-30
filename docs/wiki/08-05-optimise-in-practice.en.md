# 8.5 Optimise in practice

Real designs, before and after **Optimise design**: the trims marked on the design, the measurements, the route of the needle and two lines on what it did. The measurements are the program's (Optimise); how to prepare a design of your own is in [8.6](08-06-before-optimise.en.md), how Optimise thinks in [8.7](08-07-optimise-design.en.md).

<!-- B99 second round: «File ▸ Open an example…» removed, because on the r-motore head 146b484d there is no such command. Put it back when the example designs are in the program. -->

## GRAND HOTEL

«GRAND HOTEL DE LA LUNEL» on four lines, in **Mattone**, letters 7.6 mm high, one thread. **Trims from 17 to 1**: before, almost every letter ends with a trim; after, the only trim is the final one, at the end of the E of LUNEL.

![GRAND HOTEL before and after Optimise: 17 trims and 2.2 mm of thread in sight before, 1 trim and 26.0 mm after](images/08-05-grand-hotel-coppia.en.png)

The price is the thread in sight, from 2.2 to 26.0 mm, in short pieces between the letters. The stitches go down from 3579 to 3419.

![The route of the needle in GRAND HOTEL, six panels in the order it sews](images/08-05-grand-hotel-percorso.en.png)

To go from one line to the next without trimming, Optimise leaves some letters half-sewn and finishes them on the way back: the E of DE and the A of LA are sewn in passes ([Columns sewn in parts](08-07-optimise-design.en.md#columns-sewn-in-parts), in 8.7).

![The E of DE, sewn in two passes](images/08-05-grand-hotel-lettera-e.en.png)

![The A of LA, sewn in two passes](images/08-05-grand-hotel-lettera-a.en.png)

## The flag

Five threads: white stripes, red stripes, blue field, white stars, gold border. **Trims from 29 to 1**: stripes, field and border run on, and the stars are sewn from one to the next without cutting.

![The flag before and after Optimise: 29 trims and 3.9 mm of thread in sight before, 1 trim and 77.8 mm after](images/08-05-bandiera-coppia.en.png)

The price of the 28 trims saved is the **white thread between star and star, which shows** on the blue: 77.8 mm in all, in pieces shorter than **Sew through up to** (3 mm). If you do not want it, lower that value: at 1.5 mm the thread in sight drops to 1.2 mm, with 28 trims.

![The route of the needle in the flag, one panel per thread](images/08-05-bandiera-percorso.en.png)

## Ten patches in one hoop

Ten satin frames, each with a tatami star, one thread, drawn one object after another. **Trims from 50 to 10**: each patch is sewn all in one go.

![The ten patches before and after Optimise (50 trims before, 10 after) and the route of the needle](images/08-05-dieci-patch-coppia.en.png)

Between one patch and the next there are 11 mm or more, beyond the 3 mm of **Sew through up to**: there it cuts, and rightly so. Inside each patch, between the star and the frame, about 2.7 mm of running stitch shows (26.8 mm in all) instead of a trim.

## A design already right

Four running-stitch lines, each starting where the one before ends: one trim only, at the end. Optimise finds no better route, says «No improvement found» and **leaves the design as it is. It is not an error.**

![The four lines before and after: 1 trim, nothing changes](images/08-05-gia-a-posto-coppia.en.png)

## Split and direct, then Optimise
<!-- B106.3, to switch on when m's «k» fix is merged (their B189, branch claude/m-k-angolo; not in r-motore 5ab58de1): replace the sentence below and the numbers, re-measured, with «Here Optimise hardly improves anything: the «k» split with Split and direct already sews well, with 1 trim and [n] mm of thread in sight before Optimise.» Today the numbers are 18.1 → 0.4 mm, so the sentence does not hold yet. -->

The «k» of [5.3](05-03-split-direct.en.md), 70 mm high, split with **Split and direct**. Optimise keeps the only trim, the final one, and hides the passages under the columns sewn later: **thread in sight from 18.1 to 0.4 mm**, pieces over the sewing beyond 1 mm from 3 to 0. It costs 22 more stitches.

![The «k» after Split and direct and after Optimise, and the route of the needle](images/08-05-dividi-e-dirigi-coppia.en.png)

## AUTO trasporti

Two words in **Trave** and a satin-column line between them, one thread. **Trims from 15 to 2**: the letters are sewn on, passing inside the columns and under the line. The thread in sight goes from 0.0 to 18.4 mm, in short pieces between the letters.

![AUTO trasporti before and after Optimise: 15 trims before, 2 after](images/08-05-auto-trasporti-coppia.en.png)

Two trims remain: the final one and one between the dot of the «i» and the line. The dot is 1 mm from the line, but the thread leaves from the bottom of the dot and the line starts from one end: the jump is 4.47 mm, beyond the 3 mm of **Sew through up to**.

![The route of the needle in AUTO trasporti, in three panels](images/08-05-auto-trasporti-percorso.en.png)

## Optimise and caps

**Optimise does not take caps into account.** A cap is sewn from the centre out to the sides and from the bottom up, so that the fabric does not move. **Optimise design** looks for the route with the fewest trims and does not look at that order. For a cap it is not the right tool: the order is still done by hand, in the **Sequence** ([8.1](08-01-sequence.en.md)). It is a limit of the tool, not a defect.
