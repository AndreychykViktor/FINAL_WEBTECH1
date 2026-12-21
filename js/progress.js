// Pamätanie odohraných úloh v localStorage.
// Úloha sa považuje za odohranú v momente, keď sa zobrazí. Kým nie sú odohrané
// všetky úlohy kategórie, žiadna sa nezopakuje; potom začne nové kolo.
// Rozohraná (ešte nedokončená) úloha sa pamätá ako "current": po návrate do kategórie
// alebo po obnovení stránky sa zobrazí znova, takže sa žiadna úloha nepremrhá.

const STORAGE_KEY = 'skrt-progress-v1';

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function save(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function categoryProgress(data, categoryId) {
  if (!data[categoryId]) data[categoryId] = { played: [], solved: [], round: 1, current: null };
  return data[categoryId];
}

// odohrané úlohy v aktuálnom kole (len tie, ktoré v JSON-e ešte existujú)
export function playedIds(categoryId, taskIds) {
  return categoryProgress(load(), categoryId).played.filter((id) => taskIds.includes(id));
}

export function roundOf(categoryId) {
  return categoryProgress(load(), categoryId).round;
}

export function solvedCount(categoryId, taskIds) {
  return categoryProgress(load(), categoryId).solved.filter((id) => taskIds.includes(id)).length;
}

// rozohraná úloha kategórie alebo null
export function currentTaskId(categoryId, taskIds) {
  const { current } = categoryProgress(load(), categoryId);
  return current && taskIds.includes(current) ? current : null;
}

// vráti rozohranú úlohu, inak náhodne vyberie ďalšiu neodohranú a zapíše ju ako odohranú
export function nextTaskId(categoryId, taskIds) {
  const data = load();
  const progress = categoryProgress(data, categoryId);
  const current = currentTaskId(categoryId, taskIds);
  if (current) return current;

  progress.played = progress.played.filter((id) => taskIds.includes(id));
  let available = taskIds.filter((id) => !progress.played.includes(id));
  if (available.length === 0) {
    // všetko odohrané -> nové kolo; posledná úloha nepríde hneď znova
    const last = progress.played[progress.played.length - 1];
    progress.played = [];
    progress.round += 1;
    available = taskIds.length > 1 ? taskIds.filter((id) => id !== last) : taskIds;
  }
  const id = available[Math.floor(Math.random() * available.length)];
  progress.played.push(id);
  progress.current = id;
  save(data);
  return id;
}

// rozohraná úloha je dokončená (vyriešená, zobrazené riešenie alebo preskočená)
export function finishTask(categoryId) {
  const data = load();
  categoryProgress(data, categoryId).current = null;
  save(data);
}

export function markSolved(categoryId, taskId) {
  const data = load();
  const progress = categoryProgress(data, categoryId);
  if (!progress.solved.includes(taskId)) progress.solved.push(taskId);
  progress.current = null;
  save(data);
}
