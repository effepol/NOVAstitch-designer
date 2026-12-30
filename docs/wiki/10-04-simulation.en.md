# 10.4 Stitch-out simulation

The **stitch-out player** shows the embroidery forming stitch by stitch, in the order the machine sews it. Under the canvas a timeline opens with one row for each colour block, the trims, the thread changes and the stops.

It is for checking the sewing order before exporting, for finding a precise point of the design, for knowing how much time is left at a given point of the stitch-out, and for recording a video to show the customer.

## Opening the player

- The **Animate** button in the bottom bar («Animate the stitch-out, with a timeline of the colour blocks», [1.2](01-02-workspace.en.md#10-the-bottom-bar)).

The button is off if the design has no stitches. While the player is open the button is highlighted: another click closes it.

**Animate** opens the player and starts sewing straight away from the start of the design. If the canvas was in the **Vector** view, it switches to the **Realistic** view ([2.3](02-03-viewing.en.md#the-view-modes)).

## Step by step

1. Click **Animate**. The canvas shows only the stitches already sewn; a dot marks where the needle is.
2. Click **Pause** to stop, **Play** to start again.
3. To go to a precise point, click or drag on the timeline.
4. To go to the start of a colour block, click its name in the left column.
5. To close, click the × at the top right, press `Esc` or click **Animate** again.

A click on the canvas, with the player paused, also closes it.

## The top bar

From the left:

| Part | What it shows or does |
|---|---|
| **To the start (Home)** | Takes the needle to the first stitch |
| **Previous colour block (Shift+←)** | To the start of the colour block; if you are already there, to the start of the one before |
| **Play** / **Pause** | Starts or stops the stitch-out |
| **Next colour block (Shift+→)** | To the start of the next colour block |
| **To the end (End)** | Takes the needle to the last stitch |
| **Stitches** | «Stitches sewn so far», and after the slash the stitches of the whole design |
| **Percentage** | How much of the design is sewn |
| **Time** | The machine time up to that point, and after the slash the time of the whole design (minutes:seconds). It is the «Machine time at … spm, with trims and thread changes» |
| **Left** | How much time remains to the end: «… left» |
| **Current block** | The colour, number and name of the block being sewn |
| **Timeline zoom** | **Zoom out**, **Fit** («Fit the whole stitch-out»; when zoomed it shows the factor, for example 4×), **Zoom in**. With `Ctrl`+wheel on the timeline |
| **Speed** | «Playback speed (stitches per second)» |
| **Follow the needle** | «Follow the needle: keep it in view on the canvas» |
| **Video** | «Record a stitch-out video» |
| **×** | Closes the player |

The time uses the machine speed and the trim and thread-change times of the design's machine (**Design** tab, **Time estimates** section).

## The timeline

**On the left**, at the top, are how many colour blocks the design has («… blocks») and how many thread cuts («Thread cuts: trims and thread changes»). Below, one row per block: the colour, the number, the thread's name, the stitches and the time of the block. The block being sewn is highlighted. A click on the row takes the needle to the start of the block.

The colours of a gradient ([4.9](04-09-gradients.en.md)) have the gradient icon, and a bracket joins the neighbouring rows of the same gradient.

**On the right**, at the top is a ruler that counts the stitches, with a strip of the colours in sewing order: the part already sewn is in full colour. Below, each block is a bar, in its place in time:

- the thin marks on the bar are the trims;
- at the end of the bar an icon says what happens next: «Trim and change the thread», or «The machine stops»;
- a stop inside the block has its own icon: «The machine stops here»;
- the bar fills up while the block is being sewn.

When you move the pointer over the timeline, a label says how many stitches and how much time there are up to there. The vertical line is the needle.

The top edge of the panel can be dragged to change its height («Drag to resize»). The program remembers the height.

## The options

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Speed** | How many stitches per second the player sews. **Auto** sews the whole design in about 12 seconds, and never fewer than 300 stitches per second | Auto | **Auto**, or seven fixed speeds from 50 to 5000 stitches per second |
| **Follow the needle** | Keeps the needle in view: when it leaves the middle part of the canvas, the view follows it | off | on, off |

The program remembers the speed and **Follow the needle**.

## Keys

While the player is open:

| Action | How |
|---|---|
| One stitch forward, one stitch back | `→` and `←` |
| Next, previous colour block | `Shift+→` and `Shift+←` |
| To the start, to the end | `Home` and `End` |
| Close the player | `Esc` |
| Timeline zoom | `Ctrl`+wheel on the timeline |

`←`, `→`, `Home` and `End` stop the stitch-out. With the player open `←` and `→` do not move the selected objects; `↑` and `↓` move them as usual.

## Recording a video

1. Click **Video**: in the bottom bar, or in the top bar of the player.
2. The program says «Recording the stitch-out…» and sews the whole design from the start, at the chosen speed. If the canvas was in the **Vector** view, it switches to the **Realistic** view.
3. At the end choose where to save the video: a WebM file, or MP4 where WebM cannot be recorded.

The video records the canvas as you see it: before recording, choose the zoom and the view. A lower speed gives a longer video.

If the system cannot record video, the program says «Video recording is not supported here».

## Example: checking the colour order

![Animate at the second block, with the block column](images/10-04-esempio-ordine-colori.en.png)

1. Open a design with at least three colours.
2. Click **Animate** and choose the **Auto** speed.
3. Look at the left column: each row is a colour block. If the same thread appears in two rows, that colour is sewn in two goes.
4. Click the row of the second block: the needle goes to the start of the block, and on the canvas you see what is already sewn.
5. Press `→` a few times to move one stitch at a time.
6. Press `Esc` to close. To change the order use the **Sequence** ([8.1](08-01-sequence.en.md)) or **Optimise** ([8.3](08-03-order.en.md#optimising-the-order)).

## Common mistakes

- **«The Animate button is greyed out».** The design has no stitches.
- **«I press the arrows and the object does not move».** With the player open `←` and `→` move the needle. Close the player with `Esc`.
- **«I clicked on the canvas and the player closed».** When paused, a click on the canvas closes it. Open it again with **Animate**: it starts from the beginning.
- **«The player is too fast».** Choose a lower speed, for example 100/s.
- **«The needle goes off the screen».** Turn on **Follow the needle**.
- **«The time differs from my machine's».** The time depends on the speed and on the trim and thread-change times of the design's machine: check them in the **Design** tab, **Time estimates** section.
