(function() {
const TASKS_KEY = "kurt_ai_planner_tasks_v1";
let tasks = loadTasks();
let remainingSec = 25 * 60;
let timerId = null;

function loadTasks() {
try {
const raw = localStorage.getItem(TASKS_KEY);
const parsed = raw ? JSON.parse(raw) : [];
return Array.isArray(parsed) ? parsed : [];
} catch (err) {
return [];
}
}

function saveTasks() {
try {
localStorage.setItem(TASKS_KEY, JSON.stringify(tasks.slice(-100)));
} catch (err) {
}
}

function formatClock(sec) {
const safe = Math.max(0, Math.floor(sec));
const m = Math.floor(safe / 60);
const s = safe % 60;
const mm = m < 10 ? "0" + m : String(m);
const ss = s < 10 ? "0" + s : String(s);
return mm + ":" + ss;
}

function renderTimer() {
const disp = document.getElementById("plan-timer-display");
if (disp) {
disp.textContent = "Odak Sayacı: " + formatClock(remainingSec) + (timerId ? " (Çalışıyor)" : " (Duraklatıldı)");
}
}

function renderTasks() {
const listEl = document.getElementById("plan-tasks-list");
if (!listEl) {
return;
}
listEl.innerHTML = "";
if (tasks.length === 0) {
const li = document.createElement("li");
li.textContent = "Henüz görev eklenmedi.";
listEl.appendChild(li);
return;
}
tasks.forEach(function(item, idx) {
const li = document.createElement("li");
const prefix = item.done ? "[Tamamlandı] " : "[Bekliyor] ";
li.textContent = prefix + "[" + item.priority + "] " + item.title + " ";

const toggleBtn = document.createElement("button");
toggleBtn.type = "button";
toggleBtn.className = "btn-ghost";
toggleBtn.textContent = item.done ? "Geri Al" : "Tamamla";
toggleBtn.addEventListener("click", function() {
tasks[idx].done = !tasks[idx].done;
saveTasks();
renderTasks();
});

const delBtn = document.createElement("button");
delBtn.type = "button";
delBtn.className = "btn-ghost";
delBtn.textContent = "Sil";
delBtn.addEventListener("click", function() {
tasks.splice(idx, 1);
saveTasks();
renderTasks();
});

li.appendChild(toggleBtn);
li.appendChild(delBtn);
listEl.appendChild(li);
});
}

function addTaskFromDom() {
const titleEl = document.getElementById("plan-task-input");
const prioEl = document.getElementById("plan-priority-select");
const minEl = document.getElementById("plan-minutes-input");
const title = (titleEl ? titleEl.value : "").trim();
if (!title) {
return;
}
const priority = prioEl ? prioEl.value : "Orta";
const mins = Math.max(1, Math.min(180, Number(minEl ? minEl.value : 25) || 25));

tasks.push({
id: Date.now() + "_" + Math.random().toString(36).slice(2, 6),
title: title,
priority: priority,
minutes: mins,
done: false
});
saveTasks();
renderTasks();

if (titleEl) {
titleEl.value = "";
}
}

function toggleTimer() {
const startBtn = document.getElementById("plan-timer-start-btn");
const minEl = document.getElementById("plan-minutes-input");
if (timerId) {
clearInterval(timerId);
timerId = null;
if (startBtn) {
startBtn.textContent = "Sayacı Başlat";
}
renderTimer();
return;
}
if (remainingSec <= 0) {
const mins = Math.max(1, Math.min(180, Number(minEl ? minEl.value : 25) || 25));
remainingSec = mins * 60;
}
if (startBtn) {
startBtn.textContent = "Duraklat";
}
timerId = setInterval(function() {
remainingSec -= 1;
renderTimer();
if (remainingSec <= 0) {
clearInterval(timerId);
timerId = null;
remainingSec = 0;
if (startBtn) {
startBtn.textContent = "Sayacı Başlat";
}
renderTimer();
if (typeof window.KurtAppendMsg === "function") {
window.KurtAppendMsg("system", "Odak süresi tamamlandı.");
}
}
}, 1000);
renderTimer();
}

function resetTimer() {
const minEl = document.getElementById("plan-minutes-input");
const startBtn = document.getElementById("plan-timer-start-btn");
if (timerId) {
clearInterval(timerId);
timerId = null;
}
const mins = Math.max(1, Math.min(180, Number(minEl ? minEl.value : 25) || 25));
remainingSec = mins * 60;
if (startBtn) {
startBtn.textContent = "Sayacı Başlat";
}
renderTimer();
}

function getSummary() {
const pending = tasks.filter(function(t) { return !t.done; }).length;
return "Görev Bekleyen=" + pending + " | Sayaç=" + formatClock(remainingSec);
}

document.addEventListener("DOMContentLoaded", function() {
renderTasks();
renderTimer();
const addBtn = document.getElementById("plan-add-btn");
const startBtn = document.getElementById("plan-timer-start-btn");
const resetBtn = document.getElementById("plan-timer-reset-btn");
const minEl = document.getElementById("plan-minutes-input");

if (addBtn) {
addBtn.addEventListener("click", addTaskFromDom);
}
if (startBtn) {
startBtn.addEventListener("click", toggleTimer);
}
if (resetBtn) {
resetBtn.addEventListener("click", resetTimer);
}
if (minEl) {
minEl.addEventListener("change", function() {
if (!timerId) {
const mins = Math.max(1, Math.min(180, Number(minEl.value) || 25));
remainingSec = mins * 60;
renderTimer();
}
});
}
});

window.KurtPlanner = {
addTaskFromDom: addTaskFromDom,
toggleTimer: toggleTimer,
resetTimer: resetTimer,
getSummary: getSummary
};
})();
