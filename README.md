# Škrt! – zápalkové hlavolamy

Záverečné zadanie z predmetu **WEBTE1**, ZS 2026/2027.

- **Autori (tím):** Viktor Andreychyk, Viktor Shishmarev
- **Odkaz na školský server:** _doplniť po nahratí_

## Čo je Škrt!

Webová hra (PWA) so zápalkovými hlavolamami. Zápalky sa presúvajú technikou drag & drop
myšou na počítači alebo prstom na mobile/tablete. Hra obsahuje **18 úloh v 3 kategóriách**
(po 6 úloh):

| Kategória | Úlohy |
|---|---|
| Numerické rovnice a nerovnice | 6+4=4, 5+7=2, 4−1=5, 9<6, 1+7=0, 9−5=7 (presun 2 zápaliek) |
| Rímske číslice | VI−I=VII, VI−I=VIII, IV>V, X+I=IX, V+I=IV, V−III=VII |
| Logické úlohy | tri štvorce, dva štvorce, štyri štvorce, kríž, tri trojuholníky, veľký trojuholník |

Viaceré úlohy majú viac riešení (napr. 6+4=4 na 0+4=4 alebo 8−4=4; IV>V na VI>V alebo V>IV;
všetky logické úlohy).

## Splnenie bodov zadania

| Bod | Riešenie |
|---|---|
| (1) responzivita | flexibilné rozloženie (flex/grid, `clamp`), hracia plocha je SVG s `viewBox`, takže sa grafika škáluje bez straty kvality |
| (2) zápalka, posun, otáčanie, ukladanie nad seba | zápalka v SVG má zaoblenú hlavičku (elipsa); ťahanie cez **Pointer Events** (jeden kód pre myš, dotyk aj pero; HTML5 Drag and Drop API na dotykových zariadeniach nefunguje spoľahlivo); otáčanie tlačidlami „Otočiť doľava/doprava“ (30°), dvojklikom/dvojitým ťuknutím (90°) alebo klávesmi Q/E; dve zápalky môžu ležať krížom cez seba – znamienko **plus** (napr. úloha VI−I=VIII na VI+I=VII, 9−5=7 na 2+5=7) |
| (3), (4) kategórie a min. 15 úloh | 3 kategórie × 6 úloh, výber kategórie na úvodnej obrazovke |
| (5) JSON | `data/tasks.json` – kategórie, úlohy, zadanie, nápoveda a všetky riešenia (formát nižšie) |
| (6) náhodné poradie | ďalšia úloha sa vyberá náhodne spomedzi neodohraných úloh vybranej kategórie |
| (7) prerušenie hry | odohrané úlohy sa ukladajú do `localStorage` (`js/progress.js`). Úloha sa počíta za odohranú hneď po zobrazení. Kým nie sú odohrané všetky úlohy kategórie, žiadna sa nezopakuje – ani po zatvorení prehliadača; potom začne nové kolo. Rozohraná úloha sa pamätá (`current`): po návrate do kategórie alebo obnovení stránky sa zobrazí znova (tlačidlo „Pokračovať“), takže opakované „Hrať“ úlohy nemíňa. Za dokončenú sa považuje po vyriešení, zobrazení riešenia alebo stlačení „Ďalšia úloha“ |
| (8) ukončenie, nápoveda, riešenie, reset, senzory | po správnom riešení sa zobrazí dialóg; tlačidlá Nápoveda, Riešenie (animovaný presun zápaliek), Reset. Na mobile: **naklonenie doľava** (`deviceorientation`; skutočný náklon obrazovky > 30° vypočítaný z matice rotácie, funguje v každej orientácii) zobrazí riešenie, **dve krátke zatrasenia** (`devicemotion`; zatrasenie = krátky úsek nad prahom ukončený pokojom, dlhé trasenie sa nepočíta) zresetujú úlohu. Na iOS sa senzory povoľujú tlačidlom |
| (9) videozáznam | `MediaRecorder` + `canvas.captureStream()` – hracia plocha sa každý snímok prekresľuje do canvasu; po zastavení (alebo automaticky po vyriešení) sa video dá pozrieť a stiahnuť (WebM v Chrome/Firefox, MP4 v Safari) |
| (10) popis a návod, tlač | sekcia „Popis a návod“ vrátane pokynov len pre mobil; pri tlači (`@media print`) sa tlačí iba táto časť, bez menu a hracej plochy |
| (11) detaily | názov hry **Škrt!**, favicon (SVG + PNG), ikony PWA |
| PWA | `manifest.webmanifest`, `sw.js` (cache aplikácie, hra funguje offline; úlohy sa načítavajú „network first“, aby sa prejavili nové úlohy), tlačidlo Nainštalovať |
| W3C | `index.html`, `css/style.css` aj `icons/favicon.svg` prešli validátorom Nu Html Checker (vnu) bez chýb |

## Spustenie

Stránka načítava `data/tasks.json` cez `fetch` a registruje service worker, preto ju treba
otvoriť cez webový server (nie dvojklikom ako `file://`), napr.:

```bash
npx http-server .        # alebo vstavaný server vo WebStorme
```

Service worker a senzory fungujú iba cez HTTPS alebo `localhost`.
Optimalizované a otestované pre Chrome a Firefox.

## Štruktúra

```
index.html              stránka (hra + popis a návod)
manifest.webmanifest    PWA manifest
sw.js                   service worker (offline)
css/style.css           štýly vrátane tlače
js/app.js               hlavná logika (kategórie, priebeh hry, nápoveda, riešenie, reset, PWA)
js/board.js             SVG hracia plocha, drag & drop, otáčanie, prichytávanie, kontrola riešenia
js/progress.js          pamätanie odohraných úloh (localStorage)
js/sensors.js           naklonenie a zatrasenie mobilu
js/shapes.js            spoločný tvar zápalky a mriežky (plocha, náhľad, video)
js/recorder.js          videozáznam
data/tasks.json         definícia úloh a riešení
icons/                  favicon a ikony aplikácie
tools/                  generátor a overovač úloh (Node.js, nie je potrebný na hranie)
```

## Formát JSON (`data/tasks.json`)

```json
{
  "categories": [{ "id": "numeric", "name": "…", "description": "…" }],
  "tasks": [
    {
      "id": "num-01",
      "category": "numeric",
      "title": "6+4=4",
      "assignment": "Presuň 1 zápalku tak, aby rovnosť platila.",
      "mode": "move",
      "moves": 1,
      "board": { "x": -1.3, "y": -1.3, "width": 10, "height": 4.6 },
      "grid": { "type": "square", "cols": 5, "rows": 4 },
      "matches": [[0.5, 0, 0], [0, 0.5, 90]],
      "solutions": [{ "label": "0+4=4", "matches": [[0.5, 0, 0]] }],
      "hint": "…"
    }
  ]
}
```

- **zápalka** = `[x, y, uhol]` – stred zápalky v jednotkách dĺžky zápalky (dĺžka = 1), uhol v stupňoch (0 = vodorovne, 90 = zvislo);
- `category` – do ktorej kategórie úloha patrí;
- `mode` – `move` (zápalky sa presúvajú) alebo `remove` (zápalky sa odkladajú do odkladacieho priestoru);
- `matches` – počiatočné rozloženie, `solutions` – **všetky** správne konečné rozloženia (úloha je vyriešená, keď sa rozloženie zhoduje s ktorýmkoľvek z nich), `hint` – nápoveda;
- `board` – viditeľná časť plochy, `grid` (nepovinné) – body mriežky pri logických úlohách.

Novú úlohu stačí pridať do poľa `tasks` – hra ju automaticky zaradí do kategórie podľa `category`
a zahrnie do náhodného výberu bez opakovania.

### Generovanie úloh

Súradnice sa nepíšu ručne. Skript `tools/generate-tasks.mjs` zostaví úlohy z textu
(napr. `"6+4=4"`, `"VI-I=VIII"`) alebo z mriežky a `tools/solver.mjs` **hrubou silou vyhľadá
všetky riešenia** (vyskúša všetky presuny daného počtu zápaliek, rozpozná znaky a overí, či
rovnica/nerovnica platí, resp. či vznikol správny počet útvarov). Vďaka tomu JSON obsahuje
naozaj všetky riešenia.

```bash
node tools/generate-tasks.mjs
```
