# 9.2 Fitting the design to your own threads

An imported design has its own colours, which often are not the spools you have in the workshop. The program can give each thread of the design the nearest spool **among those you own** (**My threads**) or among those of a thread chart.

The original colour of each thread is remembered: you can fit again, with another choice, or go back to the starting colours whenever you want.

How colours are chosen one by one is explained in [9.1](09-01-colours.en.md).

## My threads

**My threads** is your collection of spools. It stays in the program and applies to all designs.

It is in the **Thread colours** window (**Threads ▸ Thread colours…**), on the right, in the **My threads** tab. The number beside the name says how many spools you have. The tab has two views: **My collection** and **Add from charts**.

### Step by step: entering your spools

In the **My threads** tab click **Add from charts**, choose your brand's chart and click the colours you own: they get a check mark, another click takes it off. **My collection** shows the list.

### Other ways to fill the collection

At the top of the tab four buttons add the open design's threads, import or export a `.gpl` palette (to take the collection to another computer) and empty the collection, after a confirmation question.

### The collection

In **My collection** the spools are grouped by brand. The **Search … spools** field searches by brand, name, code or colour. A spool the design already uses has the **in design** mark. The **×** removes it from the collection.

If a thread is chosen in the list on the left, **Closest for …** appears at the top: the four spools of the collection nearest to that thread. A click on a spool, here or in the list, gives it to the chosen thread: «Give … this spool».

## Fitting the design

### The quick way

**Threads ▸ Fit design to My threads** gives each thread the nearest spool of your whole collection. The program says how many threads it fitted: «Fitted … threads to your spools», with how many are «sharing a spool» and how many are «without a close spool».

**Threads ▸ Match all to …** does the same with the thread chart used last (at the start **Madeira Rayon**): its name is written in the command.

If the collection is empty, the program says so and reminds you where to add the spools: **Thread colours…**, **My threads** tab.

### In the Thread colours window

Below the sequence strip there is the **Fit threads to** row.

1. In the **Fit threads to** list choose where to look for spools:
   - **All my threads (…)**;
   - a single brand of your threads, or a single product line;
   - **… (chart on the right)**: the chart chosen in the **Thread charts** tab.
2. The button beside it shows the matching options (see below). At the start it is **Faithful**.
3. Click **Fit all**: every unlocked thread takes a spool. To fit one thread only, choose it in the list and click **Fit selected**.

The whole fit is a single `Ctrl+Z` step.

### The report

After fitting, the window says how many threads were fitted, the average and worst ΔE, the **Merged colours** (different colours that ended up on the same spool: use **Distinct** or lock one) and the threads with **no close spool** (ΔE over 6). In the sequence strip, **Sewn** is the spool of each block and **Needs** the original colours it sews.

### Choosing a different spool for a thread

Click a thread in the list: above it the five best spools for that thread appear, with their ΔE. A click on a spool gives it to the thread.

### Locking a thread

The padlock of a row locks the thread: «Lock: fitting keeps this spool». A locked thread does not change with **Fit all** and is not merged by **Merge similar**. Use it for a colour the customer wants exact, for example the brand colour.

## The matching options

![The same design in its original colours and fitted to Madeira Rayon spools with Faithful](images/09-02-prima-dopo.en.png)

The button beside **Fit threads to** opens **Thread matching**. At the bottom is the preview: average ΔE, worst, spools, colours merged and how many «poor» (ΔE above 6). The design does not change until you click **Fit all**.

The ready choices: **Faithful** (the closest spool), **Keep hue**, **Vivid** (saturated colours), **Distinct** (every colour its own spool, light-to-dark order kept) and **Few spools** (the best 6). Changing an option, the ready choice no longer applies:

| Option | At the start | Values |
|---|---|---|
| **Lightness**, **Saturation**, **Hue**: how much they count | 1 | 0.25 to 3 |
| **Saturation boost** | 0 | 0 to 0.6 |
| **One spool each** | off | |
| **Min. distance** between fitted colours | 0 ΔE | 0 to 20 ΔE |
| **Light order**: shading stays shading | off | |
| **Neighbour contrast** | off | |
| **Spool budget** (0 = no limit) | 0 | 0 to 64 |
| **Prefer owned** / **Prefer brand**: in close calls | off / **Any** | |
| **Fabric aware**: avoids spools that almost match the fabric | on, 8 ΔE | 2 to 30 ΔE |

The program remembers the options and also uses them for **Threads ▸ Fit design to My threads** and **Threads ▸ Match all to …**; the ready choice is also in **Edit ▸ Preferences…**, **Threads** tab.

## Going back to the original colours

- **One thread**: in the list, the **Back to the original colour** button beside the ΔE.
- **All threads**: **Revert all** in the **Fit threads to** row: «All threads back to their original colours (also undoes merges)».
- **From the menu**: **Threads ▸ Revert fitted colours**. The program says how many threads went back to their original colours.

Every new fit always starts from the original colours, not from the result of the previous one. So you can try one brand's chart, then your threads, then another choice, without losing anything.

## Applying a thread list

DST and EXP files do not store colours ([1.4](01-04-files.en.md#embroidery-files-dst-pes)). They often come with a thread list: a TXT, COL, EDR or INF file. The program applies it to the design.

**Threads ▸ Thread list ▸ Apply (TXT, COL, EDR, INF)…**, or the list file opened directly ([1.4](01-04-files.en.md#opening)), opens **Apply thread list**: colour block 1 gets the first thread of the list, block 2 the second, and so on. If the list only has catalogue numbers, choose the chart in **Match numbers in**, then **Apply**. If the list is shorter or longer than the blocks, the program warns.

To save the design's thread list there is **Threads ▸ Thread list ▸ Export (TXT)…**.

## Example: a logo on the spools you have

![The design before and after Few spools, with the report](images/09-02-esempio-rocchetti.en.png)

1. Open **Threads ▸ Thread colours…** and click the **My threads** tab.
2. Click **Add from charts**, choose **Madeira Rayon** and click the colours you have in the workshop.
3. Open a design with its own colours, for example an imported embroidery file ([1.4](01-04-files.en.md)).
4. Go back to **Thread colours**. In **Fit threads to** choose **All my threads**, then click **Fit all**.
5. Read the report. One colour is under **No close spool**: click that thread and look at the strip of the five best spools; choose the one you like best.
6. The brand colour must stay as it is: click its padlock.
7. Open the options, choose **Few spools** and click **Fit all**: the design uses at most 6 spools, the locked thread does not change.
8. Not convinced: click **Revert all** and try again with **Faithful**.

## Common mistakes

- **«Two different colours became the same».** They have the same nearest spool. Choose **Distinct**, turn on **One spool each**, or lock one of the two.
- **«The white disappeared on the white T-shirt».** Turn on **Fabric aware**: the program avoids spools almost equal to the fabric.
- **«The thread list gave the wrong colours».** The list goes in colour block order: if you changed the sewing order, the blocks no longer match. Apply the list before reordering.
