# 1.1 Installing and first start

## Where to download it

NOVAstitch Designer 1.0 is for **Windows** and **Linux**. There is no version for macOS.

The program's versions are on the project's [Releases](https://github.com/effepol/novastitch-designer/releases) page. Every version has the installation files for:

| System | File | Which one to choose |
|---|---|---|
| Windows | `.exe` | the normal installation |
| Windows | `.msi` | for those who install with Windows Installer tools |
| Linux | `.deb` | Debian, Ubuntu, Linux Mint and derivatives |
| Linux | `.AppImage` | any other distribution: a single file, no installation |

The program is not code-signed: **Windows warns that the publisher is unknown**.

## Installing

**Windows**

1. Download the `.exe` file.
2. Double-click it. If Windows shows the unknown-publisher warning, choose to run it anyway.
3. Follow the installation steps. At the end NOVAstitch Designer is in the Start menu.

**Linux, `.deb` file**

1. Download the `.deb` file.
2. Install it with the package manager, for example from the terminal: `sudo apt install ./file-name.deb`.
3. The program appears among the applications, in the graphics category.

**Linux, `.AppImage` file**

1. Download the `.AppImage` file.
2. Make it executable: from the terminal `chmod +x file-name.AppImage`, or from the file's properties in the file manager.
3. Double-click it.

**The `novastitch` command**

The `novastitch` command is for working from the command line and for connecting Claude for desktop or Claude Code to Assisted ([13.1](13-01-assisted.en.md)). On Windows it is installed with the program, next to it (`novastitch.exe`). On Linux it is a separate file, in the release whose name starts with `cli-`, on the [Releases](https://github.com/effepol/novastitch-designer/releases) page.

## The files the program opens

The Windows installation teaches the system to open with NOVAstitch Designer:

- `.nsd` projects, NOVAstitch Designer's format;
- the most common embroidery files: `.pes`, `.dst`, `.jef`, `.exp`, `.vp3`, `.xxx`, `.pec`, `.u01`, `.tbf`, `.sew`, `.hus`, `.shv`, `.pcs`, `.dsb`, `.dsz`, `.ksm`, `.phb`, `.phc`, `.zxy`, `.zhs`, `.emd`, `.stx`, `.jpx`.

Double-clicking one of these files opens the program with that file. If the program had a design with unsaved changes, it first asks whether you want to lose them.

## The first start

At the first start the canvas is empty: start drawing, or open or import a file ([1.4](01-04-files.en.md)).

At the following starts the program reopens the design you were working on, even if you had not saved it to a file: the **autosave** keeps it (see below).

## The language

The program speaks Italian or English. At the first start it takes the system's language: Italian if the system is in Italian, otherwise English.

To change it:

1. Open the **Edit** menu.
2. At the bottom of the menu choose **Language: Italian** or **Language: English**. The chosen language has a tick.

![The Edit menu with the language choice](images/01-01-lingua.en.png)

The language changes at once, without restarting, and the program remembers it at the next starts.

## The autosave

While you work, the program keeps a copy of the design in its own storage and restores it at the next start. It does not replace saving: for a real file use **File ▸ Save** (see [1.4 Opening, saving, importing](01-04-files.en.md)).

The autosave is set in **Edit ▸ Preferences… ▸ Files & data**:

- **Autosave**: on or off (it is on at first).
- **Clear the autosaved design**: removes the copy, so it does not come back at the next start.

If the autosave is off and you close the window with unsaved changes, the program asks before closing.

## Common mistakes

- **«The program always reopens the old design».** That is the autosave: it is the design you were working on. To start from scratch use **File ▸ New design** (`Ctrl+N`).
- **«I lost my work after clearing the autosaved design».** The automatic copy is not a file. Always save your work with `Ctrl+S`.
- **«The program is in Italian».** The system is in Italian: change the language with **Modifica ▸ Lingua: inglese**.
