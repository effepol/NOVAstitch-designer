# 11.3 Printing and the thread list

NOVAstitch Designer does not print straight to the printer: it makes **PDF files**, which you open and print with your PDF reader. There are two: the work sheet for the embroiderer and the list of keys.

The **thread list** is a text file with the threads of the embroidery, block by block. It is for the embroiderer, and for software that reads a file without colours, such as a DST.

## Printing the work sheet

1. Choose **File ▸ Print / PDF…** (`Ctrl+P`).
2. Choose where to save the PDF. The program says «Work sheet saved: …».
3. Open the PDF and print it on an A4 sheet.

What is on the sheet, and how to have it made at every export, is explained in [11.2](11-02-worksheet.en.md).

## Printing the keys

**Help ▸ Keyboard shortcuts (PDF)** saves the program's keys as a PDF, to keep next to the computer. The file has the keys in English and then in Italian, each starting on its own page, on A4 sheets: 2 to 4 pages. The suggested name is `NOVAstitch-shortcuts.pdf`.

## Keys

| Action | How |
|---|---|
| Save the work sheet as PDF | `Ctrl+P` |

## The thread list

### From the menu

1. Choose **Threads ▸ Thread list ▸ Export (TXT)…**. The item is grey when the design is empty.
2. Choose where to save. The file takes the design's name, with the `.txt` extension.
3. The program says «Exported name.txt».

### What is in it

It is the thread list as Ink/Stitch writes it, in English:

- **Design Details**: the design's name (Title), its size in mm (Size), the stitches (Stitches) and how many different colours (Colors);
- **Thread Order**: one line for each colour block, in sewing order, with the block's number;
- **Thread Used**: each thread once.

Each thread is written like this: `name #code - brand (#colour)`, with the colour in hexadecimal, for example `(#ff0000)` for red.

### From the Export window

In the **Export** window ([11.1](11-01-export.en.md)), the **Thread lists & stitch data** section has the files for people and software, not for the machine:

| Button | Next to the button | What it holds |
|---|---|---|
| **.CSV** | Stitch list (spreadsheet) | Every stitch and command as a spreadsheet, for checking |
| **.TXT** | Stitch list (text) | Every stitch and command as plain text, for checking |
| **.COL** | Thread colours (text) | Only the thread colours, one per colour block |
| **.EDR** | Thread colours (Embird) | Only the thread colours, one per colour block |
| **.INF** | Thread colours (Viking, Pfaff) | Only the threads (colour, name, chart), one per colour block |
| **.TXT** | Thread list (Ink/Stitch) | The same file as **Threads ▸ Thread list ▸ Export (TXT)…** |

There are two **.TXT** buttons: look at the text underneath. COL, EDR and INF go next to the stitch file, under the same name, so software shows the right threads.

With **Several · ZIP** the thread list goes into the archive as `name_threadlist.txt`, next to the machine file.

### Reading a thread list back

A thread list is applied to a design with **Threads ▸ Thread list ▸ Apply (TXT, COL, EDR, INF)…**: see [9.2](09-02-match-threads.en.md#applying-a-thread-list).

## Example: a DST with its thread list

1. Press `Ctrl+E` and choose **Several · ZIP**.
2. Keep **.DST** and **.TXT** «Thread list (Ink/Stitch)» chosen; remove the others.
3. On the right check the list: `crest.dst` and `crest_threadlist.txt`.
4. Click **Export crest.zip**.
5. Send the ZIP to the embroiderer: the DST for the machine, the thread list to know which spools to load.
6. Press `Ctrl+P` and save the work sheet too, to print.

## Common mistakes

- **«I am looking for the print window and it is not there».** The program only makes PDFs: open the PDF and print it from the reader.
- **«The thread list is in English».** It is Ink/Stitch's thread list: the program always writes it that way, in any language.
- **«The DST opens with the wrong colours in other software».** Save a COL, an EDR or an INF with the same name next to the DST.
- **«Threads ▸ Thread list ▸ Export (TXT)… is grey».** The design is empty.
- **«I exported the wrong TXT».** The first **.TXT** is the stitch list, the second the thread list.
