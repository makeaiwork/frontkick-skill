<img src="assets/logo.svg" width="64" alt="FrontKick logo">

# FrontKick

FrontKick is a skill for Claude Code and Codex that runs a local design review in your browser. After the agent changes an interface (an HTML mockup, a screen of a running app, layout, styles or copy), it opens a review panel next to the result, asks you the questions that need your decision, and gets your answers back in the same session.

![The FrontKick panel next to a pricing page mockup: the agent's question with three options, the recommended one marked](assets/screenshots/questions.png)

## How it works

1. The agent opens the panel next to your mockup or running app. The panel lists what changed and the agent's questions, each with options and a recommended choice.
2. You answer the questions, pin comments to elements, outline areas, and edit text in place.
3. "Send to agent" returns your feedback into the agent session as text and JSON.
4. The agent makes changes and sends the next round to the same tab, until you accept the result. While it works, you can send a follow-up with more comments.

Answer the agent's questions. Each option can switch the mockup to show itself (the eye button), and the agent marks the option it recommends.

![A question about which billing to show first, with two comments already left on the page](assets/screenshots/review.png)

Pin a comment to any element or outline an area. Your comments are numbered on the page and listed in the panel.

![Pinning a comment to the Talk to sales button](assets/screenshots/comment.png)

## Install

Claude Code:

```sh
git clone https://github.com/makeaiwork/frontkick-skill ~/.claude/skills/frontkick
```

Codex:

```sh
git clone https://github.com/makeaiwork/frontkick-skill ~/.codex/skills/frontkick
```

Or, to share one copy between both, symlink the same folder:

```sh
ln -s ~/.claude/skills/frontkick ~/.codex/skills/frontkick
```

Then ask the agent to "open frontkick" or "review the design", or just let it open the panel after a noticeable interface change.

## Requirements

Node 18 or newer. No dependencies.

## Privacy and security

Everything stays on your machine. The server binds to `127.0.0.1` only (ports 4400–4499) and rejects requests with any other `Host` header. The files of a review live in `<project>/.frontkick/<id>/`; add `.frontkick/` to `.gitignore` (the `new` command does this for you in a git repository).

## Languages

The panel UI is available in Russian and English and follows the language you write to the agent in. The agent sets `"lang"` in `review.json`; without it the panel uses the browser language. For other languages the panel falls back to English, while the agent's questions stay in your language.

## CLI reference

The agent runs these commands; you normally do not need them.

| Command | What it does |
| --- | --- |
| `frontkick.mjs new <project root> <id>` | Create the review folder `<root>/.frontkick/<id>/`, kept out of git |
| `frontkick.mjs open <review.json> [--port N] [--no-browser] [--fresh]` | Start the review server and open the tab |
| `frontkick.mjs wait <review.json> [--timeout sec] [--again]` | Wait for "Send to agent", print the answers |
| `frontkick.mjs round <review.json> <round.json> [--amend]` | Next round: the agent's replies, new questions; `--amend` replaces the current round until the person sends it |
| `frontkick.mjs note <review.json> "text"` | A "what I'm doing now" line in the tab |
| `frontkick.mjs status <review.json>` | Where the review is now |
| `frontkick.mjs stop <review.json>` | Stop the server |
| `frontkick.mjs queue <project root> [--open] [--all]` | Project reviews waiting for the person or the agent |

The mockup and the panel share one address: the panel is at `/__review/`, everything else is the mockup itself (files from `target.root` or a proxy to `target.origin`). Nothing is injected into the mockup page. Full agent instructions are in [SKILL.md](SKILL.md).

## License

MIT, see [LICENSE](LICENSE).
