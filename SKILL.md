---
name: frontkick
description: Local design review in the browser. After a noticeable interface change (HTML mockup, a screen of a running app, layout, styles, interface copy) the agent opens the FrontKick panel next to the mockup; the person answers the agent's questions, pins comments to places, outlines areas, edits text in place and presses "Send to agent"; the agent gets the answers and continues. Use after every noticeable design change, when choosing between design options, and when the user says "frontkick", "open frontkick", "design review", "review the design", "show me the design", «frontkick», «покажи в frontkick», «открой ревью», «открой накопленные ревью»; also "set up frontkick", «настрой frontkick» (the setup interview). Not for trifles (a typo, a single margin) and not for changes with no visible result.
---

# FrontKick: design review in the browser

You show the person your interface work in their browser and get the answers straight back into the session. On the left or full screen is the mockup or the running app, next to it a panel: what you did, your questions with options, their comments on places. The "Send to agent" button returns a text with the answers to you. The tab stays open: you make changes, send the next round, the person accepts or sends it back.

Everything lives in the folder of this file: `frontkick.mjs` (server and commands, Node 18+, no dependencies) and `app/` (the panel). Below, `FK` means the full path to `frontkick.mjs` in the folder of this file.

## Language

The panel UI is shown in the user's language.

- Write everything the person reads in the review in the language the user writes to you in: the review `title`, round `summary`, `changes`, `replies`, question titles, `text`, options, `note`, `pro`, `con`.
- When creating the review, set `"lang"` in `review.json` to that language's code, for example `"ru"` or `"en"`. Without `"lang"` the panel follows the browser language.
- Built-in UI languages: Russian and English. For other languages the panel chrome falls back to English, while your content stays in the user's language.
- The person's answers come back verbatim, in whatever language they wrote them. CLI output (tokens, headings of the feedback text, messages) is in English.

## Setup

Run it when `install`, `open` or `setup --status` prints `SETUP=none`, and when the person asks to "set up frontkick" or to change when it opens. If `SETUP=none` comes from `open`, finish the current review first, then ask.

1. Ask the person, in their language, in one go (use your question tool if you have one; your recommendation goes first):
   - **When should I open FrontKick?** "Always: after noticeable design changes and when you choose between design options" (recommended), or "Only when I ask".
   - **Where does this apply?** "All my projects" (recommended), or "Only this project".
   - **Where does your design live?** Several answers: "HTML mockups in the repository", "The running app", "Figma", "Other". FrontKick reviews HTML; for Figma you build an HTML mockup of the frame or open the running app.
2. Write the answer: `node FK setup --use always|ask --scope global|project [--root <project root>] --design html,app,figma`.
   - `global` writes the rule into the instruction files of the agents installed on this machine: `~/.claude/CLAUDE.md` (Claude Code), `~/.codex/AGENTS.md` (Codex), `~/.gemini/GEMINI.md` (Gemini CLI).
   - `project` writes it into `<root>/AGENTS.md` (Codex, Cursor and other agents that read it), and into `CLAUDE.md` and `GEMINI.md` of the project when they exist (a `CLAUDE.md` that already includes `@AGENTS.md` is skipped).
   - The rule sits between `<!-- frontkick:start -->` and `<!-- frontkick:end -->`, and the rest of each file stays as it was. Running `setup` again replaces the rule; moving it from global to project or back removes it from the old place. Do not edit the rule by hand.
   - The output lists each file (`WROTE=`, `UNCHANGED=`) and prints the rule for agents it does not know: tell the person where it went.
3. The rule's text comes with FrontKick. After an update `update`, and on every `open` and `install`, the rule is rewritten in place with the saved answers (the output says `RULE_UPDATED=<file>`); `node FK setup --refresh` does it by hand. Files from which the person removed the rule are not touched.
4. `node FK setup --status` shows the saved choice and where the rule is; `node FK setup --remove` takes the rule out (a file that held only the rule is deleted).

The choice is stored with the other preferences in `~/.config/frontkick/prefs.json`.

## When to open

- After every noticeable design change: a new or reworked screen, block, state, layout, interface copy.
- When there is a fork the person decides: layout options, behaviour, wording.
- When the person asks to show it, to open a review, or names frontkick.

Do not open it for a trifle (a typo, a single margin, renaming a class) or when there is no visible result. If the person chose "Only when I ask" in setup (`SETUP=ask`), open it only when they ask.

Ask as many questions per round as there are decisions that really belong to the person: there is no limit on their number (the tool owner's decision). When there are more than eight questions, give them a `group` by screen or topic.

## Mockup and panel

The mockup and the panel have separate jobs. Keep them apart:

- **The mockup shows only the product screens**, the way the finished product would look. Each option of a screen has its own address (`?v=a`, `?v=b`, `#modal`) and looks like a real screen, with no explanation that it is a mockup.
- **Every option you ask about is drawn.** Before writing a question, check that each of its options has a screen in the mockup; a question whose options exist only in words leaves the person nothing to judge.
- **Everything about the choice goes into `review.json`**: the question, the options, `pro` and `con`, the recommended option first, the `view` of each option. Do not put any of this into the mockup: no comparison cards, no pros-and-cons blocks, no "Recommendation" box, no option switcher, no captions like "Option A" or "Three options".
- **When another agent draws the mockup** (a subagent, Codex, a design agent), the agent that talks to the person writes `review.json` and opens the review. The drawing agent only builds the screens and returns, in its report, each option's address and its pros and cons as short phrases. Paste this into its brief:

  > Draw only the product screens, the way the finished product would look. Each option gets its own address (for example `?v=a`, `?v=b`, `?v=c`, a parameter for an open dialog). Inside the page: no pros and cons, no recommendation, no option switcher, no captions about the mockup. The options are compared in the FrontKick review panel, which I set up. In your report list each option's address, what it shows, and 2–3 pros and 2–3 cons, one short phrase each.

## Workflow

1. **Review folder.** `node FK new <project root> <id>`, where the id is in Latin letters and meaningful, for example `inbox-links-2`. The command creates `<root>/.frontkick/<id>/`, adds `.frontkick/` to `.gitignore` if git does not ignore it yet (then it prints `GITIGNORE=<path>  added the line .frontkick/`), and prints `REVIEW_JSON=<path>`. Do not commit the `.frontkick/` folder.
2. **Brief.** Write `review.json` at that path (format below). Before that, make sure every page from `view` opens and every selector from `areas` is found on it.
3. **Open.** `node FK open <REVIEW_JSON>` checks the file, starts the server on `127.0.0.1` (port from 4400) and opens a tab for the person. The address is printed as the line `REVIEW_URL=`.
   - **Give the person the review address in every reply that mentions the review**: when you opened it, when you sent a round, when you say you are waiting for answers. Put it as a link, for example `[Open the review](http://127.0.0.1:4400/__review/)`. The tab updates by itself, but the person may have closed it or lost it among others, and without the address they have nowhere to look. `open`, `round` and `status` print the address.
   - **`ERROR` lines and `NOT_OPENED=<n>` (exit code 5) mean nothing was opened and the person saw nothing**: fix every `ERROR` in `review.json` and run `open` again. An error is something that leaves the person nothing to look at: an option of a visual question without `view`, two options with the same `view`, a page that is not in the mockup folder, a repeated question `id`, a question with fewer than two options. `--force` opens the review as it is: use it only when the person asked for that.
   - `WARN` lines do not stop the review (a long title, a question without `areas`). Fix them too: before the person answers, send the corrected content with `round ... --amend`.
4. **Wait.** `node FK wait <REVIEW_JSON>` returns when the person presses "Send to agent", and prints their answers as text plus the line `FEEDBACK_JSON=<path>`.
   - Claude Code: run `wait` through Bash with `run_in_background: true`, briefly tell the person the review is open, and end your turn. When they send the answers, a notification arrives, and the answers are in the command output.
   - Codex and environments without background commands: `node FK wait <REVIEW_JSON> --timeout 540`. Exit code 3 (it prints `WAITING: the person has not sent the answers yet. Run wait again.`) means "not sent yet": run it again. While waiting, do not change anything in the mockup.
   - `wait --again` prints the answers of the current round once more, even if you already picked them up.
5. **Work on the answers.** While you make changes, write short progress lines to the person in the tab: `node FK note <REVIEW_JSON> "Moving the links to the header"`. One line per noticeable step (up to 200 characters).
   - **Follow-up.** While you work, the person keeps reviewing: adds new comments on places, answers questions that went without an answer, writes text, and presses "Send follow-up". The follow-up arrives as text with the line `EXTRA_JSON=<path>`; take it into account in the current work without waiting for the round. In `round-N.json`, reply to the follow-up comments in `replies` the same way as to the others.
   - Claude Code: right after getting the answers, start `wait` in the background again. It returns either with a follow-up (take it into account and start `wait` again) or already with the answers to the next round, so no second `wait` is needed after `round`.
   - Codex and environments without background commands: the follow-up is printed by `note` (after your progress line) and by `round`.
   - **Do not end your turn while the tab shows the agent working.** After the person sends a round, the tab spins until you send the next round or finish with `stop`; a `note` does not end the work. Even when there is nothing to change (a test send, a question), answer with a round: a short `summary` or `replies` is enough.
6. **Next round.** Write `round-N.json` next to `review.json` and send it: `node FK round <REVIEW_JSON> <round-N.json>`. On success it prints `ROUND=<n>  The tab has updated.` and the line `REVIEW_URL=`; the tab updates by itself. In your reply say that a new round is in the tab and give that address as a link. The round file is checked the same way as `review.json`: with `ERROR` lines it prints `ROUND=NOT_SENT` (exit code 5) and the person sees nothing new; fix the file and send it again. Run `wait` again if it is not already running. If the person managed to send a follow-up you have not seen, `round` does not send the round: it prints the follow-up and `ROUND=HOLD  Round not sent: take the follow-up into account and send the round again.` (exit code 4). Take the follow-up into account, fix the round file and send it again.
   **Amend a round** the person is still looking at (they asked for one more option, you found something to ask): `node FK round <REVIEW_JSON> <round-N.json> --amend`. The file replaces the current round entirely (put everything in it: both the previous and the new content), the person's answers and marks are kept, the tab pulls the round in by itself; the output says `Round amended; the person's answers are kept.` Once the person has sent the round, `--amend` is no longer accepted (`The person has already sent this round. Send a new round without --amend.`): send a new round.
7. **End.** The outcome "accepted as is" (in the answers: `Outcome: accepted as is`) ends the review: `node FK stop <REVIEW_JSON>`.
   - **`stop` means "I have finished", it does not lock the review.** The tab shows "The agent has finished" instead of the agent at work, and the field at the bottom stays: the person can still add a comment, pin a note or answer a skipped question, and that puts the review back to waiting for you. The command prints `REVIEW=FINISHED`; the server stays while the tab is open and stops by itself a minute after the person closes it.
   - Claude Code: leave the background `wait` running after `stop`. It returns with a follow-up (`EXTRA_JSON=`) if the person writes more: take it into account and answer with a round. When the person closes the tab it returns with `REVIEW=CLOSED`, and nothing more is needed.
   - Also use `stop` when the person wrote that everything is fine but left the outcome "to work" and asked for nothing.
   - `stop --now` stops the server at once, the tab shows "Review closed" and takes nothing more: only when the person asked to close the review or the port is needed. The outcome "to work, with changes" (`Outcome: to work, with changes`) means another round. The outcome "not accepted, redo" (`Outcome: not accepted, redo`) means the approach is wrong: reread the comments and change the solution instead of polishing the old one.

`node FK status <REVIEW_JSON>` shows the round and state (`round=<n> status=<review|working|approved> url=<address>`). If the server does not respond (reboot, closed terminal), `open` starts it again from the same place: rounds and answers live in the review folder. `open --fresh` throws away the person's progress (state and draft) and starts the review from round 1; `open --port N` picks the starting port, `open --no-browser` starts the server without opening a tab.

Errors print a message and exit with code 1; a wrong command or missing arguments exit with code 2; code 5 means the review or the round has `ERROR` lines and was not shown. When the server does not start, `open` prints the reason and the path to `server.log` in the review folder.

## review.json

```json
{
  "title": "Inbox: links to the email",
  "agent": "Claude",
  "lang": "en",
  "target": { "root": "../../design-prototype/redesign", "entry": "inbox.html?sc=review" },
  "summary": "One or two sentences: what is shown and what is needed from the person.",
  "changes": [
    { "title": "Links moved to the card header", "note": "they used to be in the footer", "view": "inbox.html?sc=review", "areas": [".d-top .links"], "state": "done" }
  ],
  "questions": [
    {
      "id": "links", "group": "Card", "title": "Where to open the email and deal?",
      "text": "An optional clarification in one sentence.",
      "view": "inbox.html?sc=review", "areas": [".d-top .links"],
      "options": [
        { "title": "In the header, as a row", "note": "What changes for the person.", "pro": ["Visible right away"], "con": ["Header one line taller"], "view": "inbox.html?sc=review&layout=row" },
        { "title": "In the \"More\" menu", "pro": ["Header does not grow"], "con": ["One extra click"], "view": "inbox.html?sc=review&layout=menu" }
      ]
    }
  ]
}
```

- `target.root`: the mockup folder, a path from the review folder (the project root is `../..` from there). Instead of it, `target.origin` for a running app: `"origin": "http://127.0.0.1:3000"`. `target.entry`: the page that opens first.
- `title`: the name of the review in the panel header, next to its buttons. **Up to 30 characters**: name the screen or the task in a few words (`Inbox: links to the email`), without the product name and without retelling the question; the rest goes to `summary`. A longer title wraps to a second line, and `open` prints a `WARN` line for it.
- `lang`: the language code of the user (see "Language").
- `view`: a page address relative to `root` or `origin`, with parameters and an anchor. Options of one screen differ by address: a parameter, an anchor or a separate file. The panel injects nothing into the page, so the mockup itself must draw the option.
- `areas`: CSS selectors of the places in question; the panel outlines them with a blue frame with the question number. A list item is a string, or `{ "sel": ["#exact", ".fallback"] }` (the first one found), or `{ "sel": ".row", "all": true }` (one common frame around everything found).
- `changes`: what was done, one line per change. `title` up to 50 characters, `note` a short clarification; with `view` or `areas` the person can open the screen of the change.
  - **A round without questions is a walk through `changes`.** The panel turns them into numbered "Take a look" cards in the main list: the first card opens by itself together with its screen, a "Next" button leads through the rest, a counter shows how many are seen, and each card takes a comment. So give every change its own `view` (the screen where the change is visible), `areas` and a `note` that says what to look at; order them the way the person should go through them. A change without `view` and `areas` is only a line of text.
  - In a round with questions the changes stay in the agent card, folded under a "Show N changes" button, each with an eye button.
- `questions`: real decisions, not "do you like it". Each has an `id` (Latin letters, does not change between rounds) and `options` with at least two options. **Every question has an option you recommend, and it goes first in `options`.** Do not ask a question without your own recommendation: first decide what you would advise yourself. You do not need to write the `recommended` field; if it names a different index, the panel moves that option to the top by itself. `pro` and `con`: one or two short phrases each. **If `open` or `round` prints `PROS=off`, the person has hidden pros and cons in the view menu: write options without `pro` and `con`, and put the one key trade-off into `note`.** **Every option of a question about something visible has its own `view`**, and the question outlines the place with `areas`: the person switches the mockup with the eye button next to the option and sees where to look. If the mockup does not draw an option yet, draw it first and only then ask. A question with nothing to show (agent behaviour, a rule, an order of steps) gets `"view": false`, and its `text` says what it is about and where it shows in the product. The frame is drawn only from the `areas` of the question itself, not of an option. `open` and `round` refuse to show a question whose option has no `view` or shares its `view` with another option (`ERROR`, see "Open"), and print a `WARN` line for a question without `areas`.
- **A question title fits one line: up to 36 characters.** Everything that does not fit (a condition, a clarification, an example) goes to `text`. An option title also fits one line: up to 30 characters, the rest goes to `note`. The `open` and `round` commands print `WARN` lines for longer titles (`WARN question <id>: title is N chars, one line fits up to 36; move the detail to text`, then `WARN=<count>`): shorten them. Wrapping to a second line is acceptable only when it cannot be said shorter.
- All texts in the user's language, short, without explaining the obvious.

## What comes back in the answers

`wait` prints text (also saved as `feedback-N.md` in the review folder) and the path to `feedback-N.json`.

The text starts with `# <title>: round N` and `Outcome: ...`, then, when present, `Overall: ...` and the sections `## Answers to questions`, `## Comments on what was done`, `## Replies to the agent and items sent back for rework`, `## Comments on the mockup`, and lines `Added after sending (n): ...`. A follow-up starts with `# <title>: round N, follow-up n` and has the sections `## Answers to skipped questions` and `## New comments on the mockup`.

- **Answers to questions.** The chosen option in bold and a mark whether it is the recommended one: `(recommended)` or `(not recommended; recommended was "...")`; a question may have a comment (`Comment: ...`) instead of a choice or together with it. A question with no answer and no comment (`no answer: take your recommendation "..." and say so in the next round`) is decided by your recommendation: the panel told the person exactly that when they sent the round. Do what the line says and name the decision in the next round's `summary` or `changes`; do not ask it again. The person can still answer it with a follow-up while you work.
- **Comments on places** (`notes`), each with an `id` (`n1`, `n2`...), page `view`, screen `device` (the device and the size the page had, for example `MacBook Air 13″ 1470×734`: on a computer the person can draw the macOS menu bar, the Chrome window and the Dock around the page, and they take height from it), selector `path`:
  - `pin` (in the text: `element`): a comment on an element, `quote` with its text;
  - `area` (in the text: `area`): a frame, `box` with the offset and size in pixels from the element `path`;
  - `text` (in the text: `text edit`): an in-place text edit, `before` and `after` (`Before: "..."`, `After: "..."`). Copy `after` into the source verbatim, unless the person wrote otherwise.
- **Comments on what was done** (`changeNotes`), from the "Take a look" cards of a round without questions: `c1`, `c2`... by the number of the change, with its `title`, `view` and the person's `comment`. Treat each like a comment on a place and reply to it in `replies` with `"to": "c2"`.
- **Overall** (`overall`) and the **outcome** (`verdict`: `changes`, `approve`, `reject`). `seen` lists the changes the person opened (numbers from 0).
- **Sent back** (`reopened`): the person's replies to your replies of the previous round, by note `id`.

Find the place in the source by `path` and `quote`, not by guessing. A comment on an element may refer to any state of the page: look at `view`.

## round-N.json

```json
{
  "summary": "What changed since the previous round, in one or two sentences.",
  "changes": [{ "title": "Links in the header, as a row", "view": "inbox.html?sc=review&layout=row", "areas": [".d-top .links"], "state": "done" }],
  "replies": [
    { "to": "n2", "state": "done", "text": "Margin reduced to 8 px.", "view": "inbox.html?sc=review", "areas": [".d-foot"] },
    { "to": "n3", "state": "question", "text": "Remove the button entirely or hide it in the menu?" }
  ],
  "questions": []
}
```

`replies` answer the notes of the previous round and the comments on what was done (`to`: `n2` or `c2`): `state` is one of `done` (done), `partly` (partly done, say what is left), `declined` (not done, say why), `question` (the person's answer is needed). Every note needs a substantive reply. The person accepts the reply or sends it back for rework; items sent back arrive in the next answers. `questions` in a new round are only new or re-asked ones.

## Running app

Start the dev server by the project's rules, and set `origin` and `entry` in `target`. FrontKick opens the app through itself at its own address: login, cookies and hot reload work, and the bans on showing it in a frame are lifted only for this tab. The person can log in and reach the needed state themselves; `view` in a note shows which page they were on. If the needed state cannot be reached by an address, describe in `summary` how to get there.

## Run without a person

If there is no person in the session (an autonomous task-queue run, a pipeline subagent, CI) or they said they stepped away:

- do steps 1 and 2 (the folder and `review.json`) and **do not open** the tab, do not start the server, do not run `wait`;
- close the task as usual, and name the path to `review.json` in one line of your report;
- changes from the person's future answers go as a separate task.

`node FK queue <project root>` prints the project's waiting reviews, one per line: `HUMAN` (waiting for the person), `ANSWERS` (the person answered, the agent has not picked up the answers; the path to `feedback-N.md` is in the line), `AGENT` (in progress), and finally `QUEUE=<n> human=<n> answers=<n>`. `queue --all` also lists accepted reviews (`DONE`). When the person asks to open the accumulated reviews, take the list and open them one at a time (`open`, `wait`, work on the answers, rounds until accepted), then the next one. `queue --open` opens all reviews waiting for the person at once, if they ask for that. Start reviews with the `ANSWERS` status by reading `feedback-N.md`.

## Updates

`open` prints `UPDATE=<version>` when a newer FrontKick release is out (checked once a day; the person can turn the check off). Tell the person once, in one line, that the panel's view menu has an Update button. Do not update on your own. When the person asks to update, run `node FK update`: `UPDATED=<old>→<new>` means done (review servers already running restart themselves with the new version within a few seconds, on the same address; answers, the draft and a running `wait` survive it, and the tab reloads by itself), `UPDATE_FAILED=dirty|not_git|failed` comes with the reason and the command to run by hand: pass them on. `node FK update --check` only checks.

The person reads what is new in the panel: the view menu opens a window with the notes of each version, taken from `CHANGELOG.md` in the folder of this file. When they ask you what changed, read that file (`node FK notes [version] [--lang ru]` prints one version).

## Limits

- One server per review, ports 4400–4499, only `127.0.0.1`. When done, finish it (`stop`): the server leaves by itself when the person closes the tab.
- One review per task; new changes to the same task go as rounds, not as a new review.
- The panel does not see pages from another address inside the mockup (a foreign iframe): frames and comments on places are unavailable there.
- The panel has no "before and after" comparison and no screenshots: show options by addresses.
- Do not touch the files `state.json`, `draft.json`, `server.json`, `server.log` in the review folder: the server maintains them.
