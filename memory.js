(function() {
const STORAGE_KEY = "kurt_terminal_memory_v1";
let tempMode = false;
let state = loadInitial();

function loadInitial() {
try {
const raw = localStorage.getItem(STORAGE_KEY);
if (raw) {
const parsed = JSON.parse(raw);
return {
entries: Array.isArray(parsed.entries) ? parsed.entries : [],
traits: Array.isArray(parsed.traits) ? parsed.traits : []
};
}
} catch (err) {
return { entries: [], traits: [] };
}
return { entries: [], traits: [] };
}

function persist() {
if (tempMode) {
return;
}
try {
localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
} catch (err) {
}
}

function extractTraitsFromText(text) {
const clean = String(text || "").trim();
if (!clean || clean.length < 4) {
return;
}
const patterns = [
/benim adım\s+([^\.,!\n]+)/i,
/adım\s+([^\.,!\n]+)/i,
/hedefim\s+([^\.,!\n]+)/i,
/çalıştığım\s+konu\s*:\s*([^\.,!\n]+)/i,
/proje\s*:\s*([^\.,!\n]+)/i
];
patterns.forEach(function(rx) {
const m = clean.match(rx);
if (m && m[1]) {
addTrait(m[1].trim());
}
});
}

function addTrait(traitText) {
const val = String(traitText || "").trim();
if (!val) {
return;
}
if (!state.traits.includes(val)) {
state.traits.push(val);
if (state.traits.length > 40) {
state.traits.shift();
}
persist();
}
}

function recordEntry(role, text) {
const clean = String(text || "").trim();
if (!clean) {
return;
}
if (role === "user") {
extractTraitsFromText(clean);
}
state.entries.push({
role: role || "user",
text: clean.slice(0, 600),
ts: Date.now()
});
if (state.entries.length > 250) {
state.entries.shift();
}
persist();
}

function findRelevantContext(query) {
const words = String(query || "")
.toLowerCase()
.split(/[^a-zçğıöşü0-9]+/i)
.filter(function(w) {
return w.length >= 3;
});
const matches = [];
state.traits.forEach(function(tr) {
const low = tr.toLowerCase();
if (words.some(function(w) { return low.includes(w); })) {
matches.push("Profil: " + tr);
}
});
for (let i = state.entries.length - 1; i >= 0 && matches.length < 3; i -= 1) {
const item = state.entries[i];
const low = String(item.text || "").toLowerCase();
if (words.some(function(w) { return low.includes(w); })) {
matches.push(item.role + ": " + item.text.slice(0, 120));
}
}
return matches.join(" | ");
}

function refreshUi() {
const statsBox = document.getElementById("memory-stats-box");
const traitsBox = document.getElementById("memory-traits-list");
if (statsBox) {
statsBox.textContent = "Kayıt: " + state.entries.length + " | Not: " + state.traits.length + (tempMode ? " (Geçici)" : "");
}
if (traitsBox) {
if (state.traits.length === 0) {
traitsBox.textContent = "Henüz kayıtlı profil notu yok.";
} else {
traitsBox.textContent = state.traits.slice(-6).join(" • ");
}
}
}

function setTempMode(enabled) {
tempMode = Boolean(enabled);
}

function isTempMode() {
return tempMode;
}

function dumpStats() {
return {
entries: state.entries.length,
traits: state.traits.length
};
}

function exportJson() {
return JSON.stringify(state, null, 2);
}

window.KurtMemory = {
recordEntry: recordEntry,
addTrait: addTrait,
findRelevantContext: findRelevantContext,
refreshUi: refreshUi,
setTempMode: setTempMode,
isTempMode: isTempMode,
dumpStats: dumpStats,
exportJson: exportJson
};
})();
