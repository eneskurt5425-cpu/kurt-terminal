(function() {
let questionPool = [];
let activeTest = null;
let chosenMap = {};
function addQuestionFromInputs() {
const qEl = document.getElementById("question-text-input");
const aEl = document.getElementById("opt-a");
const bEl = document.getElementById("opt-b");
const cEl = document.getElementById("opt-c");
const dEl = document.getElementById("opt-d");
const ansEl = document.getElementById("correct-opt-select");
const logicEl = document.getElementById("logic-explain-input");
if (!qEl || !aEl || !bEl || !cEl || !dEl) {
return;
}
const qText = qEl.value.trim();
const a = aEl.value.trim();
const b = bEl.value.trim();
const c = cEl.value.trim();
const d = dEl.value.trim();
if (!qText || !a || !b || !c || !d) {
return;
}
questionPool.push({
q: qText,
opts: { A: a, B: b, C: c, D: d },
ans: ansEl ? ansEl.value : "A",
logic: (logicEl && logicEl.value.trim()) ? logicEl.value.trim() : "Koşulları sırayla kontrol edip doğru şıkkı doğrulayın."
});
qEl.value = "";
aEl.value = "";
bEl.value = "";
cEl.value = "";
dEl.value = "";
if (logicEl) {
logicEl.value = "";
}
if (window.KurtAppendMsg) {
window.KurtAppendMsg("system", "Soru eklendi. Toplam: " + questionPool.length);
}
}
function saveCurrentTest() {
const titleEl = document.getElementById("test-title-input");
if (!questionPool.length) {
return;
}
const title = (titleEl && titleEl.value.trim()) ? titleEl.value.trim() : "KURT AI Testi";
activeTest = {
title: title,
items: questionPool.slice()
};
if (window.KurtAppendMsg) {
window.KurtAppendMsg("system", "\"" + title + "\" kaydedildi. Aç butonu ile başlatabilirsiniz.");
}
}
function openSavedTest() {
const runner = document.getElementById("test-runner");
const resultBox = document.getElementById("test-result");
if (!activeTest || !activeTest.items.length || !runner) {
return;
}
chosenMap = {};
if (resultBox) {
resultBox.classList.add("hidden");
}
runner.classList.remove("hidden");
runner.innerHTML = "";
const heading = document.createElement("h3");
heading.textContent = activeTest.title;
runner.appendChild(heading);
activeTest.items.forEach(function(item, idx) {
const card = document.createElement("div");
card.className = "q-card";
const p = document.createElement("p");
p.textContent = (idx + 1) + ". " + item.q;
card.appendChild(p);
["A", "B", "C", "D"].forEach(function(letter) {
const lbl = document.createElement("label");
lbl.className = "opt-row";
const inp = document.createElement("input");
inp.type = "radio";
inp.name = "kurt_q_" + idx;
inp.value = letter;
inp.addEventListener("change", function() {
chosenMap[idx] = letter;
});
lbl.appendChild(inp);
lbl.appendChild(document.createTextNode(" " + letter + ") " + item.opts[letter]));
card.appendChild(lbl);
});
runner.appendChild(card);
});
const submitBtn = document.createElement("button");
submitBtn.type = "button";
submitBtn.className = "btn-primary";
submitBtn.textContent = "Testi Bitir ve Sonuçları Göster";
submitBtn.addEventListener("click", gradeTest);
runner.appendChild(submitBtn);
}
function gradeTest() {
const resultBox = document.getElementById("test-result");
if (!activeTest || !resultBox) {
return;
}
let right = 0;
let wrong = 0;
resultBox.innerHTML = "";
activeTest.items.forEach(function(item, idx) {
const pick = chosenMap[idx] || null;
const ok = pick === item.ans;
if (pick !== null) {
if (ok) {
right += 1;
} else {
wrong += 1;
}
}
const row = document.createElement("div");
row.className = "result-item";
const state = pick === null ? "Boş" : (ok ? "Doğru" : "Yanlış");
row.textContent = "Soru " + (idx + 1) + ": " + state + " (Seçim: " + (pick || "-") + " | Doğru: " + item.ans + ") — Mantık: " + item.logic;
resultBox.appendChild(row);
});
const net = right - (wrong / 3);
const sum = document.createElement("div");
sum.className = "result-summary";
sum.textContent = "Doğru: " + right + " | Yanlış: " + wrong + " | Net: " + net.toFixed(2);
resultBox.prepend(sum);
resultBox.classList.remove("hidden");
}
document.addEventListener("DOMContentLoaded", function() {
const addBtn = document.getElementById("add-question-btn");
const saveBtn = document.getElementById("save-test-btn");
const openBtn = document.getElementById("open-test-btn");
if (addBtn) {
addBtn.addEventListener("click", addQuestionFromInputs);
}
if (saveBtn) {
saveBtn.addEventListener("click", saveCurrentTest);
}
if (openBtn) {
openBtn.addEventListener("click", openSavedTest);
}
});
})();
