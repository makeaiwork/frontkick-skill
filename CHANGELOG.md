# Changelog

What is new in each FrontKick release. The panel reads this file to show "What is new", and the
GitHub release text is printed from it by `node frontkick.mjs notes <version>`.

Keep the format: a heading `## <version> — <YYYY-MM-DD>`, then `### en` and `### ru`, then one line
per change: `- **Title.** One or two sentences.` Plain text only, no links or code. Newest first.

## 0.4.1 — 2026-12-24

### en

- **Small design fixes.** Section headings in the panel sit closer to their own list. On a short screen the view menu now scrolls, so nothing is cut off.

### ru

- **Мелкие правки дизайна.** Заголовки разделов в панели стоят ближе к своим спискам. На низком экране меню вида теперь прокручивается, и ничего не обрезается.

## 0.4.0 — 2026-12-22

### en

- **Frames appear on the right screen.** In a multi-step form or an app with a login, the agent now names the screen its frame belongs to. On any other screen the card tells you where the place is and how to get there.
- **An area moves with the page.** The outline, your drawing and the comment window scroll together with the content, even if the outline touched a fixed header. Comments from one step of a form no longer show on the others.
- **Draw on the page.** Outline an area and use the pencil, arrow or rectangle right away, in one of five colors. The agent gets the drawing on the snapshot.
- **Attach files.** Add images, PDF, Markdown, text and CSV files to any comment or answer: click the paperclip, drop a file on the card or paste a screenshot.
- **Hints where you need them.** A handwritten arrow shows how to draw and attach a file. There is one hint at a time. It goes away for good once you try the feature, close the hint or see it three times.
- **Pictures open in a window.** Click an attached picture or a snapshot to see it larger and draw on it. The original is kept, so you can remove the marks later.
- **Easier text editing.** The cursor lands where you click and the frame hugs the words. You can also edit the hint inside a field.
- **Hints for the first review.** Newcomers see how to comment, look at an option, edit text, hide the blue frame and add something while the agent works.
- **A cleaner comment window.** It is more compact, the numbers on the page match the list, and your text stays if the page changes while you type.

### ru

- **Рамка стоит на нужном экране.** В анкете с шагами или приложении со входом агент теперь указывает, к какому экрану относится рамка. На другом экране карточка подскажет, где это место и как до него дойти.
- **Область едет вместе со страницей.** Рамка, рисунок и окно комментария прокручиваются вместе с содержимым, даже если область задела неподвижную шапку. Комментарии с одного шага анкеты больше не видны на других.
- **Рисуйте прямо на странице.** Обведите область и сразу берите карандаш, стрелку или рамку, на выбор пять цветов. Агент получит рисунок на снимке.
- **Прикладывайте файлы.** К любому комментарию или ответу можно добавить картинку, PDF, Markdown, текст или CSV: нажмите скрепку, перетащите файл на карточку или вставьте снимок из буфера.
- **Подсказки от руки.** Стрелка покажет, как рисовать и приложить файл. На экране всегда одна подсказка. Она пропадёт навсегда, когда вы попробуете сами, закроете её крестиком или увидите три раза.
- **Картинки открываются в окне.** Нажмите на вложение или снимок, чтобы рассмотреть его и порисовать сверху. Исходник сохраняется, и пометки можно убрать позже.
- **Править текст стало удобнее.** Курсор встаёт туда, куда вы нажали, а рамка обнимает сами слова. Можно поправить и подсказку внутри поля.
- **Подсказки для первого ревью.** Новичок узнает, как оставить комментарий, посмотреть вариант, поправить текст, убрать синюю рамку и дописать, пока агент работает.
- **Окно комментария стало аккуратнее.** Оно компактнее, номера на странице такие же, как в списке, а текст не пропадёт, если страница сменится, пока вы пишете.

## 0.3.0 — 2026-12-14

### en

- **Snapshots in comments.** The agent now gets a snapshot along with the page URL and the coordinates of the selected area. A dashed outline and a little space around the selection help the agent see exactly what you want changed.
- **One draft across tabs.** Open another page of the same site in a new tab. Your comments and answers will be there too.
- **The agent waits for your reply in every round.** Waiting starts automatically in Codex, Claude Code and other agents. If you close the last tab, FrontKick keeps your draft and the agent keeps waiting.
- **Fewer repeats in the checklist.** When one change addresses several comments, the agent can group them into a single item for you to check.
- **Sending work back.** With “Redo from scratch”, you no longer need to repeat a comment from the mockup in the general field. If there are no questions or comments, “To work” asks what to change.
- **Finish a review early.** If you still have unchecked items, click “Approve” to go back to them or approve everything at once. The server stops when the agent receives your approval.
- **Lower CPU usage.** While you type a comment, FrontKick no longer redraws the marker number on every frame.

### ru

- **Снимок в комментарии.** Вместе с адресом страницы и координатами выделенной области агент теперь получает снимок. Пунктирная рамка и небольшой отступ по краям помогают ему точнее понять, что вы просите изменить.
- **Один черновик на все вкладки.** Откройте другую страницу того же сайта в новой вкладке. Комментарии и ответы появятся и там.
- **Агент ждёт ответа в каждом раунде.** В Codex, Claude Code и других агентах ожидание начинается автоматически. Если закрыть последнюю вкладку, черновик сохранится, а агент продолжит ждать.
- **Меньше повторов в списке «Проверьте сделанное».** Если по нескольким комментариям агент внёс одну правку, он может показать её одним пунктом.
- **Как отправить макет на доработку.** Выбрали «Переделать заново»? Комментарий с макета можно не повторять в общем поле. Если нет ни вопросов, ни замечаний, по кнопке «В работу» FrontKick спросит, что изменить.
- **Проверку можно закончить раньше.** Если остались непроверенные пункты, кнопка «Принять» предложит вернуться к ним или принять всё сразу. Когда агент получит подтверждение, сервер остановится.
- **Меньше нагрузки на процессор.** Пока вы пишете комментарий, FrontKick больше не перерисовывает номер метки на каждом кадре.

## 0.2.9 — 2026-12-09

### en

- **Two-digit numbers have room.** In the panel's lists a number of 10 or more used to press against the edges of its badge. Now the badge stretches to fit the number. When Comments or Questions has such a number, the numbers 1–9 take the same width, and the text of the rows stays aligned.

### ru

- **Двузначным номерам хватает места.** В списках панели номер 10 и больше упирался в края своего значка. Теперь значок растягивается под число. Если в «Комментариях» или «Вопросах» есть такой номер, номера 1–9 становятся той же ширины, и текст строк стоит ровно, один под другим.

## 0.2.8 — 2026-12-09

### en

- **Your remark shows above the agent's answer.** When you write a remark under an agent's reply, the agent answers it in the next round, and your words stand above that answer. That spot used to be empty. If the agent leaves a remark unanswered, the server reminds it.

### ru

- **Ваше замечание видно над ответом агента.** Когда вы пишете замечание под ответом агента, в следующем круге он отвечает на него, и ваши слова стоят над его ответом. Раньше там было пусто. Если агент оставит замечание без ответа, сервер ему об этом напомнит.

## 0.2.7 — 2026-12-09

### en

- **What the agent shows is always the blue frame.** In Check what is done and in a question about your comment, the page used to show your comment of the previous round again, in amber, as if you had just left it. Now amber marks are only the comments of the current round. When the agent gave no frame of its own, the blue frame stands where your comment was.

### ru

- **То, что показывает агент, всегда в синей рамке.** В списке «Проверьте сделанное» и в вопросе по вашему комментарию страница снова показывала комментарий прошлого круга, янтарным, будто вы только что его оставили. Теперь янтарные метки есть только у комментариев текущего круга. Если агент своей рамки не дал, синяя рамка встаёт туда, где был ваш комментарий.

## 0.2.6 — 2026-12-09

### en

- **One list to check what is done.** The agent's replies to your comments and the changes it made on its own now come as one list, Check what is done, above the questions in every round. The first item is open with its screen, the OK, next button accepts it and opens the following one, and a counter shows how many you have checked.
- **A remark right in the item.** Every item of the list has a field. What you write there goes to the agent, the item gets an amber mark, and the agent answers in the next round.
- **Only what is done gets into the list.** If the agent could not simply do what you asked, your comment comes back as a question with options and the agent's recommendation, not as a bare question with an empty field. A round that breaks this rule is not sent.
- **Your comments look tidier in the panel.** A folded comment is one line. An open one has a heading that names its kind: a comment on an element, a comment on an area or a text edit. It also shows the place it is pinned to, and a text edit shows what was and what it became.
- **Frames find their place on pages that draw themselves late.** The panel waits for an app that renders after loading and scrolls to the place when it appears. A frame larger than the screen stays visible at its edges. When the place the agent named is not on the page, the panel says so, and the agent is told to fix it.
- **A hint for your first approval.** Until you accept a review for the first time, a handwritten note at the arrow shows where to press when all looks good.
- **A round sent without a single comment finishes the review.** The agent is told there is nothing to change, so the tab no longer shows it at work forever.
- **Quieter colours.** The OK, next button is a deep green with white text. In the dark theme the fields inside cards take the colour of the panel and no longer stand out.

### ru

- **Один список «Проверьте сделанное».** Ответы агента на ваши комментарии и то, что он сделал сам, теперь идут одним списком над вопросами, в каждом круге. Первый пункт уже открыт со своим экраном, кнопка «Ок, дальше» принимает его и открывает следующий, счётчик показывает, сколько пройдено.
- **Замечание прямо в пункте.** У каждого пункта списка есть поле. Написанное уходит агенту, пункт получает янтарную отметку, агент отвечает в следующем круге.
- **В список попадает только сделанное.** Если агент не смог просто выполнить просьбу, ваш комментарий возвращается вопросом с вариантами и рекомендацией агента, а не голым вопросом с пустым полем. Раунд, который нарушает это правило, не отправляется.
- **Ваши комментарии в панели стали аккуратнее.** Свёрнутый комментарий занимает одну строку. У открытого есть заголовок с его видом: комментарий к элементу, комментарий к области или правка текста. Там же видно место, к которому он привязан, а у правки текста видно, что было и что стало.
- **Рамки находят место на страницах, которые рисуются с задержкой.** Панель ждёт приложение, которое отрисовывается после загрузки, и прокручивает к месту, когда оно появляется. Рамка больше экрана остаётся видна по его краям. Если места, которое назвал агент, на странице нет, панель так и пишет, а агент узнаёт, что его нужно исправить.
- **Подсказка для первого принятия.** Пока вы ни разу не приняли ревью, рукописная надпись у стрелки показывает, куда нажать, когда всё устраивает.
- **Раунд без единого замечания завершает ревью.** Агент узнаёт, что менять нечего, и вкладка больше не показывает его вечно за работой.
- **Цвета стали спокойнее.** Кнопка «Ок, дальше» теперь глубокого зелёного цвета с белым текстом. В тёмной теме поля внутри карточек окрашены в цвет панели и больше не выбиваются.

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
