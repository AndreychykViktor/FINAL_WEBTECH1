# Použité prompty (AI)

- **Nástroj:** Claude (Anthropic), Claude Code; pri code review a opravách (prompty 12–14) model Claude Opus 5.5
- **Obdobie:** 30. 11. 2026 – 21. 12. 2026
- Prompty sú uvedené doslovne v pôvodnom jazyku (ukrajinčina, ruština), pod každým je preklad do slovenčiny.

---

## Prompt 1 – štart projektu (30. 11. 2026)

1. як краще стартувати проект

   SK: Ako je najlepšie odštartovať projekt?

2. запропонуй архітекру

   SK: Navrhni architektúru.

## Prompt 2 – otázky k súborom (1. 12. 2026)

1. Як влаштований tasks.json?

   SK: Ako je štruktúrovaný súbor tasks.json?

2. Як працює drag & drop

   SK: Ako funguje drag & drop (ťahanie a púšťanie)?

## Prompt 3 – ukladanie, ovládanie, service worker (2. 12. 2026)

1. Що зберігати в localStorage і чому не в cookies?

   SK: Čo ukladať do localStorage a prečo nie do cookies?

2. Чому Pointer Events, а не HTML5 Drag and Drop API?

   SK: Prečo Pointer Events a nie HTML5 Drag and Drop API?

3. Як працює service worker і яка стратегія кешу?

   SK: Ako funguje service worker a akú stratégiu kešovania používa?

## Prompt 4 – prichytenie zápaliek a overenie riešenia (3. 12. 2026)

1. Як сірник «прилипає» до місця?

   SK: Ako sa zápalka „prichytí“ k miestu?

2. Як перевіряється розв'язок?

   SK: Ako sa overuje riešenie?

## Prompt 5 – náhodné poradie a spustenie cez HTTP (4. 12. 2026)

1. Як забезпечено випадковий порядок без повторів?

   SK: Ako sa zabezpečí náhodné poradie bez opakovaní?

2. як зробити щоб гра не працювала через file:// а щоб через http?

   SK: Ako urobiť, aby hra nefungovala cez file://, ale cez http?

## Prompt 6 – ovládanie klávesnicou, klávesy Q/E (5. 12. 2026)

1. Як створити керування з клавіатури?

   SK: Ako vytvoriť ovládanie klávesnicou?

2. Як створити поворот сірника?

   SK: Ako vytvoriť otáčanie zápalky?

## Prompt 7 – videozáznam a generovanie úloh (6. 12. 2026)

1. Як створити відеозапис?

   SK: Ako vytvoriť videozáznam?

2. Як згенерувати задачі?

   SK: Ako vygenerovať úlohy?

## Prompt 8 – nápoveda a zobrazenie riešenia (7. 12. 2026)

1. Як зробити кнопки «Нápoveda» і «Riešenie»?

   SK: Ako urobiť tlačidlá „Nápoveda“ a „Riešenie“?

## Prompt 9 – responzívny dizajn pre mobilné zariadenia (8. 12. 2026)

1. Як зробити адаптивність для мобільних?

   SK: Ako zabezpečiť responzivitu pre mobily?

## Prompt 10 – povolenie senzorov na iOS (9. 12. 2026)

1. Як отримується дозвіл на сенсори в iOS?

   SK: Ako sa získava povolenie na senzory v iOS?

## Prompt 11 – oprava blikania (10. 12. 2026)

1. коли я перехожу в режим управління через таб то в мене мігає ще й сам фон заду спічки нехай мігає чисто спічка

   SK: Keď prepnem do režimu ovládania klávesom Tab, bliká mi aj pozadie za zápalkou – nech bliká iba samotná zápalka.

## Prompt 12 – code review podľa zadania (21. 12. 2026)

/code-review Прочитай репозиторий. Это совместный проект и его делал мой друг. Задание к проекту в @ZP.pdf, предыдущие мои проекты по этому предмету в ~/STU/webte-1/task-..., прочитай их тоже. Проанализируй совпадение проекта заданию. Меня настораживает отсутсвие фрэймворков.

SK: Prečítaj repozitár. Je to spoločný projekt a robil ho môj kamarát. Zadanie projektu je v ZP.pdf, moje predchádzajúce projekty z tohto predmetu sú v ~/STU/webte-1/task-..., prečítaj aj tie. Analyzuj, nakoľko projekt zodpovedá zadaniu. Znepokojuje ma, že nie sú použité frameworky.

## Prompt 13 – opravy po code review (21. 12. 2026)

Сможешь ли ты исправить всё вышеперечисленное в этой ветке dev, делая коммиты (однострочные, максимум 5 слов) от моего имени без пометки CLAUDE? Но чтобы создать PR мне нужно будет стать contributor? Или как? Сначала исправь, потом поговорим про PR.

Исправления: 1. Readme.md AI не трогай, добавь меня как соавтора (Viktor Shishmarev) 2. Prompty.md я бы удалил/спрятал в .gitignore 3. Исправь встряхивания, наклоны 4. Валидацию сделаем потом. 4. Первые два спорных пункта исправь 5. Удали все эмодзи, что используются в проекте 6. Рефактор повторяющегося кода и магических чисел. 7. Объясни что не так с голыми кортежами?

SK: Dokážeš opraviť všetko vyššie uvedené vo vetve dev, s commitmi (jednoriadkové, najviac 5 slov) pod mojím menom bez označenia CLAUDE? A aby som mohol vytvoriť PR, musím sa stať contributorom? Alebo ako? Najprv oprav, potom sa porozprávame o PR.

Opravy: 1. V README.md nemeň časť o AI, pridaj ma ako spoluautora (Viktor Shishmarev) 2. PROMPTY.md by som vymazal/skryl v .gitignore 3. Oprav zatrasenia a naklonenia 4. Validáciu urobíme neskôr. 4. Oprav prvé dva sporné body 5. Odstráň všetky emoji použité v projekte 6. Refaktoring opakujúceho sa kódu a magických čísel. 7. Vysvetli, čo je zlé na holých n-ticiach (kortežoch)?

## Prompt 14 – vrátenie promptov, šípky, n-tice (21. 12. 2026)

1\. Я не знал, что Prompty требует задание, верни его в git и добавь про сегодня (code-review). Также исправь форматирование файла 2. Исправь баг со стрелками. 3. Исправь кортежи

SK: 1\. Nevedel som, že zadanie vyžaduje PROMPTY, vráť ho do gitu a doplň dnešné prompty (code review). Oprav aj formátovanie súboru 2. Oprav chybu so šípkami. 3. Oprav n-tice (korteže).
