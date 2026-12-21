// Hlavná logika stránky: načítanie úloh z JSON, výber kategórie, priebeh hry,
// nápoveda, riešenie, reset, videozáznam, senzory a registrácia PWA.

import { Board } from './board.js';
import { nextTaskId, currentTaskId, finishTask, playedIds, roundOf, solvedCount, markSolved } from './progress.js';
import { initSensors } from './sensors.js';
import { Recorder, recordingSupported } from './recorder.js';

const TASKS_URL = 'data/tasks.json';

const $ = (id) => document.getElementById(id);

const ui = {
  loadStatus: $('load-status'),
  categoryView: $('category-view'),
  categoryList: $('category-list'),
  playView: $('play-view'),
  taskCategory: $('task-category'),
  taskProgress: $('task-progress'),
  taskTitle: $('task-title'),
  taskAssignment: $('task-assignment'),
  hintBox: $('hint-box'),
  status: $('game-status'),
  rotateLeft: $('rotate-left-btn'),
  rotateRight: $('rotate-right-btn'),
  hint: $('hint-btn'),
  solution: $('solution-btn'),
  reset: $('reset-btn'),
  record: $('record-btn'),
  recordLabel: $('record-label'),
  next: $('next-btn'),
  back: $('back-btn'),
  successDialog: $('success-dialog'),
  successText: $('success-text'),
  successNext: $('success-next-btn'),
  videoDialog: $('video-dialog'),
  videoPreview: $('video-preview'),
  videoDownload: $('video-download'),
  install: $('install-btn'),
  print: $('print-btn'),
  guideToggle: $('guide-toggle'),
  guideBody: $('guide-body')
};

const DEFAULT_STATUS = 'Ťahaj zápalky myšou alebo prstom. Ťuknutím zápalku vyberieš a môžeš ju otočiť.';

const state = {
  data: null,
  category: null,
  task: null,
  finished: false       // úloha vyriešená alebo zobrazené riešenie
};

const board = new Board($('board'), {
  onChange: checkSolved,
  onSelect: (canRotate) => {
    ui.rotateLeft.disabled = !canRotate;
    ui.rotateRight.disabled = !canRotate;
  }
});

const recorder = new Recorder(() => board.snapshot(), () => (state.task ? state.task.title : ''));

// ---------- Pomocné funkcie ----------

function setStatus(text, type = '') {
  ui.status.textContent = text;
  ui.status.className = `status ${type}`.trim();
}

function tasksOf(categoryId) {
  return state.data.tasks.filter((t) => t.category === categoryId);
}

function categoryById(id) {
  return state.data.categories.find((c) => c.id === id);
}

async function loadTasks() {
  const response = await fetch(TASKS_URL);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

// Rôzne riešenia úlohy podľa zápisu. Ten istý výsledok s inak položenými zápalkami
// (napr. V+II=VII z ktorejkoľvek I) je v JSON-e viackrát, ale je to jedno riešenie.
function distinctLabels(task) {
  return [...new Set(task.solutions.map((s) => s.label))];
}

// ---------- Výber kategórie ----------

function showCategories() {
  if (recorder.active) stopRecording();
  state.category = null;
  state.task = null;
  ui.playView.hidden = true;
  ui.categoryView.hidden = false;
  ui.categoryList.replaceChildren(...state.data.categories.map(createCategoryCard));
}

function createCategoryCard(category) {
  const ids = tasksOf(category.id).map((t) => t.id);
  const played = playedIds(category.id, ids).length;
  const card = document.createElement('article');
  card.className = `category-card category-${category.id}`;
  const preview = createPreview(tasksOf(category.id)[0]);
  const title = document.createElement('h3');
  title.textContent = category.name;
  const desc = document.createElement('p');
  desc.textContent = category.description;
  const info = document.createElement('p');
  info.className = 'category-info';
  info.textContent = `${ids.length} úloh · ${roundOf(category.id)}. kolo: odohrané ${played} / ${ids.length} · vyriešené ${solvedCount(category.id, ids)}`;
  const bar = document.createElement('progress');
  bar.max = ids.length;
  bar.value = played;
  bar.setAttribute('aria-label', `Odohrané úlohy: ${played} z ${ids.length}`);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-primary';
  button.textContent = currentTaskId(category.id, ids) ? 'Pokračovať' : 'Hrať';
  button.addEventListener('click', () => startCategory(category.id));
  card.append(preview, title, desc, bar, info, button);
  return card;
}

// Malý náhľad zápaliek z prvej úlohy kategórie (dekorácia karty)
function createPreview(task) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  // výrez podľa zápaliek (nie celej plochy), aby bol náhľad dosť veľký
  const xs = task.matches.map((m) => m[0]);
  const ys = task.matches.map((m) => m[1]);
  const minX = Math.min(...xs) - 0.7;
  const minY = Math.min(...ys) - 0.7;
  svg.setAttribute('viewBox', `${minX} ${minY} ${Math.max(...xs) + 0.7 - minX} ${Math.max(...ys) + 0.7 - minY}`);
  svg.setAttribute('class', 'category-preview');
  svg.setAttribute('aria-hidden', 'true');
  task.matches.forEach(([x, y, a]) => {
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('transform', `translate(${x} ${y}) rotate(${a})`);
    const stick = document.createElementNS(ns, 'rect');
    Object.entries({ x: -0.47, y: -0.045, width: 0.86, height: 0.09, rx: 0.03, class: 'preview-stick' })
      .forEach(([k, v]) => stick.setAttribute(k, v));
    const head = document.createElementNS(ns, 'ellipse');
    Object.entries({ cx: 0.39, cy: 0, rx: 0.09, ry: 0.072, class: 'preview-head' })
      .forEach(([k, v]) => head.setAttribute(k, v));
    g.append(stick, head);
    svg.append(g);
  });
  return svg;
}

// ---------- Popis a návod (zbaliteľný) ----------

function setGuideOpen(open) {
  ui.guideBody.hidden = !open;
  ui.guideToggle.setAttribute('aria-expanded', String(open));
  ui.guideToggle.textContent = open ? 'Skryť návod' : 'Zobraziť návod';
}

// ---------- Hra ----------

function startCategory(categoryId) {
  state.category = categoryId;
  ui.categoryView.hidden = true;
  ui.playView.hidden = false;
  playTask();
  $('hra').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// zobrazí rozohranú úlohu kategórie, inak náhodnú neodohranú
function playTask() {
  if (recorder.active) stopRecording();
  const tasks = tasksOf(state.category);
  const id = nextTaskId(state.category, tasks.map((t) => t.id));
  showTask(tasks.find((t) => t.id === id));
}

// aktuálnu úlohu ukončí (aj nevyriešenú) a prejde na ďalšiu
function nextTask() {
  finishTask(state.category);
  playTask();
}

function showTask(task) {
  state.task = task;
  state.finished = false;
  const ids = tasksOf(task.category).map((t) => t.id);
  ui.taskCategory.textContent = categoryById(task.category).name;
  ui.taskProgress.textContent = `úloha ${playedIds(task.category, ids).length} z ${ids.length} v ${roundOf(task.category)}. kole`;
  ui.taskTitle.textContent = task.title;
  ui.taskAssignment.textContent = task.assignment;
  ui.hintBox.hidden = true;
  board.load(task);
  setStatus(task.mode === 'remove'
    ? 'Odobraté zápalky ťahaj do odkladacieho priestoru pod plochou.'
    : DEFAULT_STATUS);
}

function checkSolved() {
  if (state.finished) return;
  const index = board.solvedIndex();
  if (index < 0) return;
  state.finished = true;
  board.locked = true;
  board.select(null);
  markSolved(state.task.category, state.task.id);
  const label = state.task.solutions[index].label;
  const others = distinctLabels(state.task).filter((l) => l !== label).length;
  setStatus(`Správne! ${label}`, 'success');
  ui.successText.textContent = `Úloha „${state.task.title}“ je vyriešená správne: ${label}.`
    + (others > 0 ? ` Táto úloha má aj ${others === 1 ? 'ďalšie riešenie' : `ďalšie riešenia (${others})`}.` : '');
  ui.successDialog.showModal();
  // pri nahrávaní sa po vyriešení video po chvíli samo ukončí
  if (recorder.active) setTimeout(() => { if (recorder.active) stopRecording(); }, 1500);
}

function showHint() {
  ui.hintBox.textContent = `Nápoveda: ${state.task.hint}`;
  ui.hintBox.hidden = false;
}

function showSolution() {
  if (!state.task || board.animation) return;
  if (ui.successDialog.open) ui.successDialog.close();
  state.finished = true;
  finishTask(state.task.category);
  setStatus('Zobrazujem riešenie…');
  board.showSolution((sol) => {
    const count = distinctLabels(state.task).length;
    setStatus(`Riešenie: ${sol.label}.${count > 1 ? ` (Úloha má ${count} riešení.)` : ''} Stlač Reset a skús to znova alebo pokračuj ďalšou úlohou.`, 'info');
  });
}

function resetTask() {
  if (!state.task) return;
  state.finished = false;
  board.reset();
  ui.hintBox.hidden = true;
  setStatus('Úloha bola zresetovaná do pôvodného stavu.', 'info');
}

// ---------- Videozáznam ----------

function toggleRecording() {
  if (recorder.active) {
    stopRecording();
    return;
  }
  try {
    recorder.start();
  } catch {
    setStatus('Nahrávanie sa nepodarilo spustiť.', 'error');
    return;
  }
  ui.record.classList.add('recording');
  ui.recordLabel.textContent = 'Zastaviť nahrávanie';
  setStatus('Nahrávam hraciu plochu… Po vyriešení sa nahrávanie samo ukončí.', 'info');
}

async function stopRecording() {
  ui.record.classList.remove('recording');
  ui.recordLabel.textContent = 'Nahrávať video';
  const { url, extension } = await recorder.stop();
  if (ui.videoPreview.src) URL.revokeObjectURL(ui.videoPreview.src);
  ui.videoPreview.src = url;
  ui.videoDownload.href = url;
  ui.videoDownload.download = `skrt-${state.task ? state.task.id : 'video'}.${extension}`;
  if (ui.successDialog.open) ui.successDialog.close();
  ui.videoDialog.showModal();
}

// ---------- PWA ----------

function initPwa() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {
      // bez service workera hra funguje, len nie offline
    });
  }
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    ui.install.hidden = false;
  });
  ui.install.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    ui.install.hidden = true;
  });
  window.addEventListener('appinstalled', () => { ui.install.hidden = true; });
}

// ---------- Inicializácia ----------

function bindEvents() {
  ui.rotateLeft.addEventListener('click', () => board.rotateSelected(-30));
  ui.rotateRight.addEventListener('click', () => board.rotateSelected(30));
  ui.hint.addEventListener('click', showHint);
  ui.solution.addEventListener('click', showSolution);
  ui.reset.addEventListener('click', resetTask);
  ui.next.addEventListener('click', nextTask);
  ui.back.addEventListener('click', showCategories);
  ui.successNext.addEventListener('click', () => {
    ui.successDialog.close();
    nextTask();
  });
  ui.print.addEventListener('click', () => window.print());
  ui.guideToggle.addEventListener('click', () => setGuideOpen(ui.guideBody.hidden));
  // odkaz v menu návod rovno otvorí
  document.querySelectorAll('a[href="#navod"]').forEach((link) =>
    link.addEventListener('click', () => setGuideOpen(true))
  );
  if (location.hash === '#navod') setGuideOpen(true);
  document.querySelectorAll('dialog [data-close]').forEach((btn) =>
    btn.addEventListener('click', () => btn.closest('dialog').close())
  );
  ui.videoDialog.addEventListener('close', () => ui.videoPreview.pause());

  if (recordingSupported()) {
    ui.record.addEventListener('click', toggleRecording);
  } else {
    ui.record.disabled = true;
    ui.record.title = 'Tento prehliadač nepodporuje nahrávanie videa.';
  }

  initSensors({
    box: $('sensor-box'),
    permissionButton: $('sensor-btn'),
    onTiltLeft: () => { if (state.task && !ui.playView.hidden) showSolution(); },
    onDoubleShake: () => { if (state.task && !ui.playView.hidden) resetTask(); }
  });
}

async function init() {
  bindEvents();
  initPwa();
  try {
    state.data = await loadTasks();
  } catch (error) {
    ui.loadStatus.textContent = `Úlohy sa nepodarilo načítať (${error.message}). Stránku treba otvoriť cez webový server, nie ako súbor.`;
    ui.loadStatus.classList.add('error');
    return;
  }
  ui.loadStatus.hidden = true;
  showCategories();
}

init();
