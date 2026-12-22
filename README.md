<img src="assets/logo.svg" width="64" alt="FrontKick logo">

# FrontKick

FrontKick is an agent skill for Claude Code, Codex and other coding agents that runs a local design review in your browser. After the agent changes an interface (an HTML mockup, a screen of a running app, layout, styles or copy), it opens a review panel next to the result, asks the questions that need your decision, and gets your answers back in the same session.

![The FrontKick panel next to a pricing page mockup: the agent's question with three options, the recommended one marked](assets/screenshots/questions.png)

## How it works

1. The agent opens the panel next to your mockup or running app. The panel lists what changed and the agent's questions, each with options and the agent's recommendation first.
2. You answer the questions, pin comments to elements, outline areas, and edit text in place.
3. The round arrow sends your feedback back into the agent session as text and JSON. Pick the outcome next to it: send to the agent, approve as is, or ask to redo from scratch.
4. The agent works on it and sends the next round to the same tab, until you approve the result. Sending to work needs feedback or a decision to delegate unanswered questions. Redo needs an explanation anywhere in the feedback. Approving ends input immediately. The waiting command closes FrontKick after collecting approval. For another task, ask the agent to open the same mockup in a new review folder.

Tabs for the same review share a draft. Open a same-site link in a new tab to check another page with its own device size. In a round without questions or remarks the grey approval button lets you check the remaining items or approve everything. Once all items have an OK, it turns green. Approval ends the review when the agent collects the answers.

An area comment automatically attaches a local PNG of the selection with a dashed outline and up to 24 CSS pixels of nearby content. That margin can include sensitive text. When available, the browser paints the same preview iframe directly into a temporary canvas without reloading it. On older browsers a labeled approximation uses layout and measured text from the page. No screen sharing or recording permission is requested. Fonts, images, embedded media and complex effects may differ from the live page. If capture fails, the location and comment remain available and you can retry. Opening a comment restores its page and scroll position where possible. The expanded comment always shows its saved picture. Click it to open the full image.

Each option can switch the mockup to show itself (the eye button). Questions you have not answered stay marked, and the arrow stays gray until you answer them or send anyway.

What the agent did comes as one list to go through, "Check what is done": its replies to your comments and the changes it made on its own. The first item is already open with its screen, the "OK, next" button accepts it and opens the following one, and a counter shows how many you have checked. Each item takes a remark, and the agent answers it in the next round. If the agent could not simply do what you asked, your comment comes back as a question with options.

![Round 2: the Check what is done list with the first item accepted and the second one open, the new headline framed on the page](assets/screenshots/done.png)

![A question about which billing to show first, with two comments already left on the page](assets/screenshots/review.png)

Pin a comment to any element or outline an area. Your comments are numbered on the page and listed in the panel. A comment stays with its place when the page scrolls, and on a multi-step form it shows only on the step where you left it. Attach images, PDF, Markdown, text or CSV files to any comment or answer: use the paperclip, drop the file or paste a screenshot. Outline an area and draw on it with a pencil, an arrow or a rectangle: the agent gets the drawing on the snapshot.

![Pinning a comment to the Talk to sales button](assets/screenshots/comment.png)

While the agent works, its steps appear above the field and a thin ring runs around the arrow. You can keep reviewing and send a follow-up: more comments, answers to skipped questions, or a line of text.

![The agent at work: its steps above the field, a follow-up already sent, and the next one being typed](assets/screenshots/working.png)

The screen menu (the arrow next to the desktop, tablet and phone icons) picks the device. For a computer it also draws what really takes the screen: the macOS menu bar, the Chrome window with its bookmarks bar, and the Dock. Each one takes height from the page, and the menu shows how much is left, so you see the mockup cut off where your users will. The browser and system are drawn in the panel's language.

![MacBook Air 13 picked in the screen menu: the pricing page drawn inside the macOS menu bar, a Chrome window with its bookmarks bar, and the Dock; switches for each, and the page height that is left](assets/screenshots/screen.png)

Phones and tablets show the mockup at their real size, so you review the mobile layout without leaving the panel.

![The same pricing page on an iPhone 16 next to the panel](assets/screenshots/phone.png)

The view menu (the FrontKick logo) puts the panel on the left or right, beside the mockup or over it, switches the panel theme, hides the pros and cons of options if you find them too long, shows all questions expanded with their options at once instead of one at a time, and lists the keyboard shortcuts (press `?`). When you hide pros and cons, the agent stops writing them.

![The view menu: a new version is out with an Update button, switches for pros and cons, all questions expanded and update checks](assets/screenshots/view-menu.png)

## Install

Clone the folder anywhere and run the installer:

```sh
git clone https://github.com/makeaiwork/frontkick-skill ~/frontkick-skill
node ~/frontkick-skill/frontkick.mjs install
```

`install` links the folder into the skills folders of the agents it finds: `~/.claude/skills/frontkick` for Claude Code and `~/.codex/skills/frontkick` for Codex. Then ask your agent to **"set up frontkick"**.

Other agents that support Agent Skills (`SKILL.md`): put or link the folder into that agent's skills folder. Agents without skills support follow the rule that setup writes into `AGENTS.md`: it points to the full path of `SKILL.md`.

## Updates

Once a day FrontKick asks GitHub whether a newer release is out. When one is, a dot appears on the FrontKick logo, and the view menu shows the new version with **Update** and **What is new**. Update runs `git pull` in the skill folder and restarts the review server on the same address: the tab reloads by itself, your unsent answers and comments stay, and an agent waiting for them keeps waiting. The same happens when the agent runs the update for you: a review server that is running notices the new version and restarts itself. From the terminal: `node ~/frontkick-skill/frontkick.mjs update`.

Update works when the folder is a git clone without local changes; otherwise FrontKick says so and prints the command to run by hand. Only releases count, not every commit. To stop checking, turn off **Check for updates** in the view menu.

**What is new** opens a window in the panel with the notes of every version you skipped, in the panel's language (English and Russian). After an update a message at the bottom offers the same notes and stays until you open them or close it; later they stay in the view menu as **What is new in <version>**. The notes live in [CHANGELOG.md](CHANGELOG.md).

## Setup

On the first run the agent asks you three questions:

- **When to open FrontKick:** always, after noticeable design changes and whenever you choose between design options, or only when you ask.
- **Where this applies:** all your projects, or only this one.
- **Where your design lives:** HTML mockups in the repository, the running app, Figma. FrontKick reviews HTML, so for Figma the agent builds an HTML mockup of the frame first.

It then writes a short rule into your agents' instruction files: `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md` and `~/.gemini/GEMINI.md` for all projects, or the project's `AGENTS.md` (and `CLAUDE.md` or `GEMINI.md` when present) for one project. The rule sits between `<!-- frontkick:start -->` and `<!-- frontkick:end -->`; the rest of the file is not touched. Ask the agent to set up FrontKick again to change your answers; `frontkick.mjs setup --remove` takes the rule out. After an update the rule is rewritten in place with your saved answers, so agents always get the current text.

## Requirements

Node 18 or newer. No dependencies.

## Privacy and security

FrontKick stores the review and cropped images locally. The agent receives their paths and can read them in the current session. FrontKick makes two kinds of requests to the internet. The first is the daily update check: one request to the GitHub releases API (`api.github.com/repos/makeaiwork/frontkick-skill/releases/latest`) with nothing about you or your project; turn it off with **Check for updates** in the view menu. The second happens only when a newer release is out and you open **What is new**: FrontKick reads `CHANGELOG.md` of this repository from `raw.githubusercontent.com`, again with nothing about you. The server binds to `127.0.0.1` only (ports 4400–4499) and rejects requests with any other `Host` header. The files of a review live in `<project>/.frontkick/<id>/`; add `.frontkick/` to `.gitignore` (the `new` command does this for you in a git repository). Your preferences are in `~/.config/frontkick/prefs.json`, the result of the last update check in `~/.config/frontkick/update.json`.

## Languages

The panel UI is available in English and Russian and follows the language you write to the agent in. The agent sets `"lang"` in `review.json`; without it the panel uses the browser language. For other languages the panel falls back to English, while the agent's questions stay in your language.

## CLI reference

The agent runs these commands. Most people only need `install` and `update`.

Interactive reviews wait automatically on open, amend and each round for every agent, regardless of the display name. Use `--wait` explicitly, including with `open --no-browser` when you need a headless listener. For scripts or an existing listener use `--no-wait`. Closing the last tab before submitting keeps the listener running. The agent must keep following the running command. The server cannot restart an interrupted agent turn. The review folder retains the history for resuming later.

Run `node --test test/*.test.mjs` to check the feedback lifecycle and draft merging with a temporary local server. To test snapshots, serve the repository on localhost and open `test/snapshot.html`. It checks cropping, price spacing, line breaks and the dashed outline.

| Command | What it does |
| --- | --- |
| `frontkick.mjs install` | Link the folder into the skills folders of Claude Code and Codex |
| `frontkick.mjs setup --status` | Show how FrontKick is set up and where the rule is |
| `frontkick.mjs setup --use always\|ask [--scope global\|project] [--root <dir>] [--design html,app,figma]` | Write the "when to open FrontKick" rule into the agents' instruction files |
| `frontkick.mjs setup --remove` | Take the rule out |
| `frontkick.mjs new <project root> <id>` | Create the review folder `<root>/.frontkick/<id>/`, kept out of git |
| `frontkick.mjs open <review.json> [--wait] [--port N] [--no-browser] [--fresh] [--force]` | Check the review file, start the review server and open the tab; with errors in the file nothing opens (exit code 5) unless `--force` |
| `frontkick.mjs wait <review.json> [--timeout sec] [--again]` | Wait for the person to send, print the answers |
| `frontkick.mjs round <review.json> <round.json> [--wait] [--amend] [--force]` | Next round: the agent's replies, new questions; `--amend` replaces the current round until the person sends it; a round with errors is not sent unless `--force` |
| `frontkick.mjs note <review.json> "text"` | A "what I'm doing now" line in the tab |
| `frontkick.mjs status <review.json>` | Where the review is now |
| `frontkick.mjs stop <review.json> [--now]` | Finish without approval. Use `--now` to close immediately. Picking up approval closes automatically |
| `frontkick.mjs queue <project root> [--open] [--all]` | Project reviews waiting for the person or the agent |
| `frontkick.mjs update [--check]` | Update the folder to the latest release (`git pull`); `--check` only asks whether one is out |
| `frontkick.mjs notes [version] [--lang ru]` | Print "what is new" of a version from `CHANGELOG.md`: the text of the GitHub release |

The mockup and the panel share one address: the panel is at `/__review/`, everything else is the mockup itself (files from `target.root` or a proxy to `target.origin`). Nothing is injected into the mockup page. Full agent instructions are in [SKILL.md](SKILL.md).

## License

MIT, see [LICENSE](LICENSE).
