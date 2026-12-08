# Changelog

What is new in each FrontKick release. The panel reads this file to show "What is new", and the
GitHub release text is printed from it by `node frontkick.mjs notes <version>`.

Keep the format: a heading `## <version> — <YYYY-MM-DD>`, then `### en` and `### ru`, then one line
per change: `- **Title.** One or two sentences.` Plain text only, no links or code. Newest first.

## 0.2.5 — 2026-12-08

### en

- **A finished review is not locked.** When the agent has finished, the tab says so instead of showing it at work forever, and the field at the bottom stays. What you add goes back to the agent.
- **You can add something after accepting.** The field stays under the Accepted line too, and what you send reopens the review for the agent.
- **The tab knows when the review server is gone.** After ten seconds without a connection it says so and tells you to ask the agent to open the review again. When the server is back, the tab returns to normal by itself.

### ru

- **Завершённое ревью не запирается.** Когда агент закончил, вкладка так и пишет, а не показывает вечное «Агент работает», и поле внизу остаётся. То, что вы дописали, снова уходит агенту.
- **После «Принять» можно дописать.** Поле остаётся и под строкой «Принято»; отправленное возвращает ревью агенту.
- **Вкладка знает, что сервер ревью пропал.** Через десять секунд без связи она пишет об этом и подсказывает попросить агента открыть ревью снова. Когда сервер возвращается, вкладка сама приходит в обычное состояние.

## 0.2.4 — 2026-12-08

### en

- **Only the arrow spins while checking for updates.** The button around it used to spin too, as a square with a border.

### ru

- **При проверке обновлений крутится только стрелка.** Раньше вместе с ней вращалась и сама кнопка: квадрат с рамкой.

## 0.2.3 — 2026-12-08

### en

- **A round without questions is a list to go through.** What the agent did now comes as numbered Take a look cards, like questions. The first card is open with its screen, Next leads to the following one, and a counter shows how many you have seen.
- **Comment on a change right in its card.** The comment icon next to Next opens a field. The comment goes to the agent with the name of the change, and the agent replies to it in the next round.
- **What was done is easier to find in a round with questions.** The folded agent card now has a Show changes button, and every change with a screen has an eye button, the same as the options of a question.
- **The agent always gives the link to the review.** When it opens a review or sends a round, it puts the address into its reply, so a closed or lost tab is one click away.

### ru

- **Круг без вопросов — список, по которому идут.** Сделанное агентом теперь приходит карточками «Посмотрите» с номерами, как вопросы. Первая карточка раскрыта, её экран открыт, «Дальше» ведёт к следующей, счётчик показывает, сколько просмотрено.
- **Комментарий к пункту прямо в карточке.** Значок комментария рядом с «Дальше» открывает поле. Комментарий уходит агенту с названием пункта, агент отвечает на него в следующем круге.
- **Сделанное проще найти в круге с вопросами.** У свёрнутой карточки агента появилась кнопка «Показать изменения», а у каждого пункта с экраном — кнопка-глаз, та же, что у вариантов вопроса.
- **Агент всегда даёт ссылку на ревью.** Когда он открывает ревью или присылает круг, он пишет адрес в ответе: закрытая или потерянная вкладка открывается одним щелчком.

## 0.2.2 — 2026-12-08

### en

- **Updating loses nothing.** After an update the review server restarts itself with the new version, also when the agent ran the update. Your answers, comments and draft stay, and the tab reloads by itself.
- **An option without a screen stops the review.** A review does not open while an option has no screen, two options share one screen or a page is missing. The agent gets the list and fixes it before you see anything.
- **A round without questions shows what was done.** The list of changes opens by itself together with the first screen, instead of the page you were on.
- **Clear reason when a review does not open.** A broken review file or a missing mockup folder is named at once.
- **Your instruction files are safe.** The agent rule is not rewritten when its markers are damaged, and a file that cannot be written no longer stops a review from opening.
- **A manual update check keeps its result.** It stays on screen when automatic checks are off.

### ru

- **При обновлении ничего не теряется.** После обновления сервер ревью сам перезапускается новой версией, в том числе когда обновлял агент. Ответы, комментарии и черновик остаются, вкладка перезагружается сама.
- **Вариант без экрана останавливает ревью.** Ревью не откроется, пока у варианта нет экрана, у двух вариантов экран один или страницы нет. Агент получает список и исправляет его до того, как вы что-то увидите.
- **Круг без вопросов показывает сделанное.** Список сделанного раскрывается сам вместе с первым экраном, а не остаётся прежняя страница.
- **Понятная причина, если ревью не открылось.** Битый файл ревью или пропавшая папка макета называются сразу.
- **Ваши файлы инструкций в безопасности.** Правило для агентов не переписывается, если его маркеры повреждены, а файл, в который нельзя писать, больше не мешает открыть ревью.
- **Ручная проверка обновлений не теряет итог.** Он остаётся на экране и при выключенной автопроверке.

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
