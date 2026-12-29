# 13.1 Assisted: working with Claude

With **Assisted**, Claude works on the design open in the program: it reads the design, creates and changes objects, optimises, exports. You decide, the model carries out. Every action of the model is one **Undo** step: `Ctrl+Z` removes it.

Assisted uses only **Claude**, by Anthropic.

## Two ways to use it

| Way | What you need | Where you talk to Claude |
|---|---|---|
| **Claude for desktop or Claude Code** | The Claude app you already have, with your subscription. No API key | In the Claude app, outside the program |
| **The chat in the program** | An Anthropic API key and an internet connection | In the **Chat** panel of NOVAstitch Designer |

Either way Claude uses the same program tools and the same instructions, those in the **ASSISTENTE** folder. Either way the same switch applies.

## Switching the assistant on

1. Open **Edit ▸ Preferences…** and choose the **Assisted** tab.
2. Switch on **Allow connection**. At first the switch is off: “Off: no chat app can connect.” When it is on, the tab says: “On: the program listens only on this computer, with a new key at each start.”
3. Under **ASSISTENTE folder** check the two instruction files for the model, `manuale-modelli.md` and `regole-digitalizzatore.md`: next to each one it says **present** or **missing**. If they are missing, press **Open folder** and put them there. The program never changes them.

The **ASSISTENTE** folder is in the program's data folder. The program creates it at the first start, with a `LEGGIMI.txt` file that says which files go in it.

![Preferences ▸ Assisted, switch off](images/13-01-preferenze.en.png)

## Permission at each start

At the first request after each start the program asks: “A chat app wants to connect to NOVAstitch Designer to work on the open design. Allow it?”

- **Allow**: Claude can work until the program is closed.
- **Deny**: Claude can do nothing until the next start, or until you switch the assistant off and on again.

## Connecting Claude for desktop

1. In **Preferences ▸ Assisted** press **Copy configuration for Claude**.
2. In Claude for desktop open **Settings ▸ Developer ▸ Edit Config** and open the file `claude_desktop_config.json` in a text editor.
3. If the file is empty, paste everything. If it already has an `mcpServers` section, add only the `"novastitch"` entry inside it.
4. Save, close Claude completely and open it again. **novastitch** appears among the chat's tools.

The connection goes through the command `novastitch mcp`: on Windows it is the file `novastitch.exe`, installed next to the program. On Linux the program does not know where the file is: the copied configuration contains a placeholder, and the tab tells you to replace it with the real path.

## Connecting Claude Code

1. In **Preferences ▸ Assisted** press **Copy line**.
2. Paste it into a terminal and run it.
3. Check with `claude mcp list`: `novastitch` must appear.

## The chat in the program

The **Chat in the program** section of the **Assisted** tab chooses the model the chat inside NOVAstitch Designer talks to.

| Row | What it does |
|---|---|
| **Model from** | **Claude (Anthropic, on the internet)** |
| **API key** | Paste the key and press **Save the key**. The key stays in the system's keychain (on Windows: Credential Manager): the program writes it in no file and never shows it again. **Forget the key** removes it |
| **Model** | The Claude model to use. The starting one is “The recommended model.” **Read the models** shows the ones your account can use |
| **Try** | Sends a test question. If it works: “It works: …” with the answer time |
| **Log the model's answers (for trials)** | Writes every answer to the file `registro-chat.jsonl` in the ASSISTENTE folder. Usually leave it off |

You create the API key in Anthropic's Console, under **API Keys**. Anthropic's API is a separate service from a Claude subscription and is paid for separately.

To open the chat press the **Chat** button in the corner of the tools column, or open the **Chat** panel from the **View** menu. Write what you want to do with the design and press `Enter` (`Shift+Enter` starts a new line). While the model works the chat says which tool it is using; **Stop** halts it after the tool in progress. **New chat** starts again from scratch.

## Point out: telling the model “there”

The **Point out** tool (`I`) marks a point or an area of the hoop for Claude: a click marks a point, dragging marks an area. `Esc` removes the mark. Then in the chat you can write, for example, “put the lettering here”.

## Importing an SVG

You can ask Claude to import an SVG drawing, for example «import my SVG logo and tell me which stitches you would use». Claude first asks you in the chat whether to import it; after your yes the program's window opens to choose the file, showing only SVG files. You choose the file: Claude never gives a path and never looks for files on the computer.

The shapes come in as paths without stitches, as with **File ▸ Import artwork or embroidery…** ([1.4](01-04-files.en.md#vector-artwork-svg)): they are shown but not stitched. Claude proposes the stitches to give them and changes them only after your yes. One `Ctrl+Z` takes the import away.

## Exporting

When Claude wants to export the design for the machine, the program asks: “The assistant wants to export … for the machine, as …. Do you want to choose where to save it?” With **Choose where** you choose the folder and the name; with **No** nothing is exported.

The file comes out as from the **Export** window:
- a PES comes out in the **PES version** you chose in **Export** ([11.1](11-01-export.en.md#the-options));
- in a VP3 or a SEW each stop becomes a colour change, and Claude tells you how many there are.

## If something goes wrong

- **“The assistant is off: switch it on in Preferences ▸ Assisted.”** Switch on **Allow connection**.
- **The user is dragging an object**: finish dragging, then Claude tries again.
- **“The API key is missing: paste it and save it.”** or **“The API key is not valid or has no permission.”**: check the key in Anthropic's Console.
- **“The account has no credit left.”**: add credit in Anthropic's Console.
- **“Anthropic's server does not answer: check the internet connection.”**
- **“The service is busy or there were too many requests: try again shortly.”**

Every refusal gives the reason, and the design stays as it was.
