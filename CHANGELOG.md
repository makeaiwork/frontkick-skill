# Changelog

What is new in each FrontKick release. The panel reads this file to show "What is new", and the
GitHub release text is printed from it by `node frontkick.mjs notes <version>`.

Keep the format: a heading `## <version> — <YYYY-MM-DD>`, then `### en` and `### ru`, then one line
per change: `- **Title.** One or two sentences.` Plain text only, no links or code. Newest first.

## 0.2.1 — 2026-12-08

### en

- **What is new, in the panel.** "What is new" in the view menu opens a window with the notes of every version you skipped. After an update a message offers the same notes, and the view menu keeps them.
- **Check for updates by hand.** A round arrow next to the version in the view menu.
- **Send with questions left.** The panel asks whether to go back to the questions or send anyway. Where there is no answer, the agent takes its own recommendation.
- **Send from the collapsed panel.** An arrow under the counters.
- **Only screens in the mockup.** Options, pros and cons are compared in the panel. The agent gets a warning when an option of a question has no screen.
- **The agent rule refreshes itself.** After an update the rule in CLAUDE.md, AGENTS.md and GEMINI.md is rewritten with your saved answers.

### ru

- **«Что нового» в панели.** «Что нового» в меню вида открывает окно с заметками по каждой пропущенной версии. После обновления те же заметки предлагает сообщение, а потом они остаются в меню вида.
- **Проверка обновлений вручную.** Круглая стрелка рядом с версией в меню вида.
- **Отправка без части ответов.** Панель спросит, вернуться к вопросам или отправить так. Где ответа нет, агент берёт свою рекомендацию.
- **Отправка из свёрнутой панели.** Стрелка под счётчиками.
- **В макете только экраны.** Варианты, плюсы и минусы сравниваются в панели. Агент получает предупреждение, если у варианта из вопроса нет экрана.
- **Правило для агентов обновляется само.** После обновления правило в CLAUDE.md, AGENTS.md и GEMINI.md переписывается по вашим сохранённым ответам.

## 0.2.0 — 2026-12-08

### en

- **Updates in the panel.** Once a day FrontKick checks for a new release. The view menu shows the new version with Update, and the tab reloads by itself with your unsent answers kept.
- **All questions expanded.** A switch in the view menu shows every question with its options at once.
- **Real screen on a computer.** The screen menu draws the macOS menu bar, the Chrome window and the Dock around the page, so you see the mockup cut off where your users will.
- **Note numbers stand aside.** They no longer cover the text you edit or comment on.

### ru

- **Обновления в панели.** Раз в день FrontKick проверяет, вышла ли новая версия. Меню вида показывает её с кнопкой «Обновить», вкладка перезагружается сама, неотправленные ответы остаются.
- **Все вопросы раскрыты.** Переключатель в меню вида показывает все вопросы с вариантами сразу.
- **Настоящий экран компьютера.** Меню экрана рисует вокруг страницы строку меню macOS, окно Chrome и Dock: макет обрезан там же, где у ваших пользователей.
- **Номера комментариев стоят сбоку.** Они больше не закрывают текст, который вы правите или комментируете.

## 0.1.0 — 2026-12-08

### en

- **First release.** Design review in the browser: the agent's questions with options, comments pinned to places, outlined areas, text edits in place, rounds until accepted.

### ru

- **Первый выпуск.** Ревью дизайна в браузере: вопросы агента с вариантами, комментарии к местам, рамки, правка текста на месте, круги до принятия.
