// Pamätanie odohraných úloh v localStorage.
// Úloha sa považuje za odohranú v momente, keď sa zobrazí. Kým nie sú odohrané
// všetky úlohy kategórie, žiadna sa nezopakuje; potom začne nové kolo.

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

function entry(data, categoryId) {
  if (!data[categoryId]) data[categoryId] = { played: [], solved: [], round: 1 };
  return data[categoryId];
}

// odohrané úlohy v aktuálnom kole (len tie, ktoré v JSON-e ešte existujú)
export function playedIds(categoryId, taskIds) {
  return entry(load(), categoryId).played.filter((id) => taskIds.includes(id));
}

export function roundOf(categoryId) {
  return entry(load(), categoryId).round;
}

export function solvedCount(categoryId, taskIds) {
  return entry(load(), categoryId).solved.filter((id) => taskIds.includes(id)).length;
}

// náhodne vyberie ďalšiu neodohranú úlohu a hneď ju zapíše ako odohranú
export function nextTaskId(categoryId, taskIds) {
  const data = load();
  const e = entry(data, categoryId);
  e.played = e.played.filter((id) => taskIds.includes(id));
  let available = taskIds.filter((id) => !e.played.includes(id));
  if (available.length === 0) {
    // všetko odohrané -> nové kolo; posledná úloha nepríde hneď znova
    const last = e.played[e.played.length - 1];
    e.played = [];
    e.round += 1;
    available = taskIds.length > 1 ? taskIds.filter((id) => id !== last) : taskIds;
  }
  const id = available[Math.floor(Math.random() * available.length)];
  e.played.push(id);
  save(data);
  return id;
}

export function markSolved(categoryId, taskId) {
  const data = load();
  const e = entry(data, categoryId);
  if (!e.solved.includes(taskId)) e.solved.push(taskId);
  save(data);
}
