(function() {
const VAULT_STORAGE_KEY = "kurt_memory_vault_v13";
const MAX_VAULT_NOTES = 200;
const MAX_VAULT_SNAPSHOTS = 40;
const MAX_TEXT_CHARS = 8000;

let vaultNotes = [];
let vaultSnapshots = [];
let totalExportsCount = 0;
let totalSearchesCount = 0;
let lastExportedAt = "";
let lastErrorText = "";

function runSafe(fn, fallbackVal) {
try {
return fn();
} catch (err) {
lastErrorText = String(err && err.message ? err.message : err || "vault_error");
return fallbackVal;
}
}

function clampVaultNum(val, minVal, maxVal, fallbackVal) {
const num = Number(val);
if (!Number.isFinite(num)) {
return fallbackVal;
}
if (num < minVal) {
return minVal;
}
if (num > maxVal) {
return maxVal;
}
return num;
}

function sanitizeVaultText(rawText, maxLen) {
const limit = clampVaultNum(maxLen, 1, MAX_TEXT_CHARS, MAX_TEXT_CHARS);
return String(rawText || "")
.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
.replace(/\s+/g, " ")
.trim()
.slice(0, limit);
}

function readVaultStorage(key, fallbackVal) {
return runSafe(function() {
const raw = localStorage.getItem(key);
if (!raw) {
return fallbackVal;
}
const parsed = JSON.parse(raw);
return parsed !== null && parsed !== undefined ? parsed : fallbackVal;
}, fallbackVal);
}

function writeVaultStorage(key, dataVal) {
return runSafe(function() {
localStorage.setItem(key, JSON.stringify(dataVal));
return true;
}, false);
}

function restoreVaultState() {
const saved = readVaultStorage(VAULT_STORAGE_KEY, null);
if (!saved || typeof saved !== "object") {
return false;
}
if (Array.isArray(saved.notes)) {
vaultNotes = saved.notes.slice(0, MAX_VAULT_NOTES);
}
if (Array.isArray(saved.snapshots)) {
vaultSnapshots = saved.snapshots.slice(0, MAX_VAULT_SNAPSHOTS);
}
totalExportsCount = Math.max(0, Number(saved.totalExports) || 0);
totalSearchesCount = Math.max(0, Number(saved.totalSearches) || 0);
lastExportedAt = String(saved.lastExportedAt || "");
return true;
}

function persistVaultState() {
writeVaultStorage(VAULT_STORAGE_KEY, {
notes: vaultNotes.slice(0, MAX_VAULT_NOTES),
snapshots: vaultSnapshots.slice(0, MAX_VAULT_SNAPSHOTS),
totalExports: totalExportsCount,
totalSearches: totalSearchesCount,
lastExportedAt: lastExportedAt
});
}

function addVaultNote(titleText, bodyText, tagName) {
return runSafe(function() {
const cleanBody = sanitizeVaultText(bodyText, 4000);
const cleanTitle = sanitizeVaultText(titleText, 120) || (cleanBody ? cleanBody.slice(0, 36) : "Not");
if (!cleanBody && !titleText) {
return null;
}
const entry = {
id: "note_" + Date.now() + "_" + Math.floor(Math.random() * 10000),
title: cleanTitle,
body: cleanBody,
tag: sanitizeVaultText(tagName, 32) || "genel",
createdAt: new Date().toLocaleString("tr-TR")
};
vaultNotes.unshift(entry);
if (vaultNotes.length > MAX_VAULT_NOTES) {
vaultNotes = vaultNotes.slice(0, MAX_VAULT_NOTES);
}
persistVaultState();
refreshVaultSummaryBox();
return entry;
}, null);
}

function removeVaultNoteById(noteId) {
const cleanId = String(noteId || "");
if (!cleanId) {
return false;
}
const before = vaultNotes.length;
vaultNotes = vaultNotes.filter(function(item) {
return item.id !== cleanId;
});
if (vaultNotes.length !== before) {
persistVaultState();
refreshVaultSummaryBox();
return true;
}
return false;
}

function getVaultNotes() {
return vaultNotes.slice();
}

function clearVaultNotes() {
vaultNotes = [];
persistVaultState();
refreshVaultSummaryBox();
return true;
}

function searchVaultNotes(keywordQuery) {
totalSearchesCount += 1;
const needle = sanitizeVaultText(keywordQuery, 200).toLowerCase();
persistVaultState();
if (!needle) {
return [];
}
const matches = [];
for (let i = 0; i < vaultNotes.length; i += 1) {
const n = vaultNotes[i];
const t = String(n.title || "").toLowerCase();
const b = String(n.body || "").toLowerCase();
const g = String(n.tag || "").toLowerCase();
if (t.includes(needle) || b.includes(needle) || g.includes(needle)) {
matches.push(n);
}
}
return matches;
}

function createSessionSnapshot(labelText, payloadData) {
return runSafe(function() {
const cleanLabel = sanitizeVaultText(labelText, 120) || "Oturum Kaydı";
const snap = {
id: "snap_" + Date.now() + "_" + Math.floor(Math.random() * 10000),
label: cleanLabel,
savedAt: new Date().toLocaleString("tr-TR"),
payload: payloadData || {}
};
vaultSnapshots.unshift(snap);
if (vaultSnapshots.length > MAX_VAULT_SNAPSHOTS) {
vaultSnapshots = vaultSnapshots.slice(0, MAX_VAULT_SNAPSHOTS);
}
persistVaultState();
refreshVaultSummaryBox();
return snap;
}, null);
}

function getSessionSnapshots() {
return vaultSnapshots.slice();
}

function clearSessionSnapshots() {
vaultSnapshots = [];
persistVaultState();
refreshVaultSummaryBox();
return true;
}

function collectLiveAppConversations() {
if (window.KurtApp && typeof window.KurtApp.getConversations === "function") {
const list = window.KurtApp.getConversations();
return Array.isArray(list) ? list : [];
}
return [];
}

function countLiveMessages() {
const convs = collectLiveAppConversations();
let count = 0;
for (let i = 0; i < convs.length; i += 1) {
if (Array.isArray(convs[i].messages)) {
count += convs[i].messages.length;
}
}
return count;
}

function buildMemorySummaryReport() {
const convs = collectLiveAppConversations();
const msgCount = countLiveMessages();
const lang = (window.KurtApp && typeof window.KurtApp.getLanguage === "function")
? window.KurtApp.getLanguage().toUpperCase()
: "TR";
const tempActive = Boolean(window.KurtApp && typeof window.KurtApp.isTemporary === "function" && window.KurtApp.isTemporary());

return [
"Sohbet Sayısı: " + convs.length,
"Toplam Mesaj: " + msgCount,
"Kayıtlı Not: " + vaultNotes.length,
"Oturum Anlık Görüntüsü: " + vaultSnapshots.length,
"Dil: " + lang,
"Geçici Mod: " + (tempActive ? "Açık" : "Kapalı"),
"Dışa Aktarım: " + totalExportsCount
].join(" | ");
}

function refreshVaultSummaryBox() {
runSafe(function() {
const boxEl = document.getElementById("memory-summary-box");
if (!boxEl) {
return;
}
boxEl.textContent = buildMemorySummaryReport();
});
}

function buildFullVaultExportObject() {
return {
exportedAt: new Date().toISOString(),
version: "13.0",
summary: buildMemorySummaryReport(),
conversations: collectLiveAppConversations(),
notes: vaultNotes.slice(),
snapshots: vaultSnapshots.slice()
};
}

function exportMemoryJsonFile(fileNameBase) {
return runSafe(function() {
totalExportsCount += 1;
lastExportedAt = new Date().toLocaleString("tr-TR");
persistVaultState();
refreshVaultSummaryBox();

const exportPayload = buildFullVaultExportObject();
const jsonStr = JSON.stringify(exportPayload, null, 2);
const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8;" });
const url = URL.createObjectURL(blob);
const link = document.createElement("a");
const safeName = sanitizeVaultText(fileNameBase, 60).replace(/[^a-zA-Z0-9_-]/g, "_") || "kurt-memory";
link.href = url;
link.download = safeName + ".json";
link.click();
URL.revokeObjectURL(url);
return jsonStr;
}, "");
}

function exportMemoryPlainText() {
return runSafe(function() {
totalExportsCount += 1;
lastExportedAt = new Date().toLocaleString("tr-TR");
persistVaultState();

const convs = collectLiveAppConversations();
const lines = ["KURT Hafıza Dışa Aktarımı", "Tarih: " + lastExportedAt, ""];

for (let i = 0; i < convs.length; i += 1) {
const c = convs[i];
lines.push("=== Sohbet: " + (c.title || c.id || ("Sohbet " + (i + 1))) + " ===");
const msgs = Array.isArray(c.messages) ? c.messages : [];
for (let j = 0; j < msgs.length; j += 1) {
const m = msgs[j];
const who = m.role === "user" ? "Kullanıcı" : "KURT";
lines.push(who + ": " + String(m.text || ""));
}
lines.push("");
}

if (vaultNotes.length > 0) {
lines.push("=== Notlar ===");
for (let k = 0; k < vaultNotes.length; k += 1) {
const n = vaultNotes[k];
lines.push("[" + n.createdAt + "] " + n.title + " - " + n.body);
}
}

return lines.join("\n");
}, "");
}

function clearMemoryVaultCompletely() {
vaultNotes = [];
vaultSnapshots = [];
lastErrorText = "";
persistVaultState();
if (window.KurtApp && typeof window.KurtApp.newChat === "function") {
try {
localStorage.removeItem("kurt_app_state_v7");
window.KurtApp.newChat();
} catch (err) {}
}
refreshVaultSummaryBox();
return true;
}

function getMemoryVaultState() {
return {
notesCount: vaultNotes.length,
snapshotsCount: vaultSnapshots.length,
conversationCount: collectLiveAppConversations().length,
totalMessages: countLiveMessages(),
totalExports: totalExportsCount,
totalSearches: totalSearchesCount,
lastExportedAt: lastExportedAt,
lastError: lastErrorText
};
}

function bindMemoryVaultUi() {
runSafe(function() {
const openBtn = document.getElementById("btn-open-memory-studio");
const exportBtn = document.getElementById("btn-export-memory-json");
const clearBtn = document.getElementById("btn-clear-memory-vault");

if (openBtn) {
openBtn.addEventListener("click", function() {
refreshVaultSummaryBox();
});
}

if (exportBtn) {
exportBtn.addEventListener("click", function() {
exportMemoryJsonFile("kurt-memory");
});
}

if (clearBtn) {
clearBtn.addEventListener("click", function() {
clearMemoryVaultCompletely();
});
}

refreshVaultSummaryBox();
});
}

function initMemoryVault() {
restoreVaultState();
if (document.readyState === "loading") {
document.addEventListener("DOMContentLoaded", bindMemoryVaultUi);
} else {
bindMemoryVaultUi();
}
}

initMemoryVault();

window.KurtMemory = {
addNote: addVaultNote,
removeNote: removeVaultNoteById,
getNotes: getVaultNotes,
clearNotes: clearVaultNotes,
searchNotes: searchVaultNotes,
createSnapshot: createSessionSnapshot,
getSnapshots: getSessionSnapshots,
clearSnapshots: clearSessionSnapshots,
getSummary: buildMemorySummaryReport,
refreshSummary: refreshVaultSummaryBox,
exportJson: exportMemoryJsonFile,
exportText: exportMemoryPlainText,
buildExportObject: buildFullVaultExportObject,
clearAll: clearMemoryVaultCompletely,
getState: getMemoryVaultState
};

window.KurtMemoryMeta = {
version: "13.0",
loadedAt: new Date().toISOString()
};
function verifyKurtMemoryVault() {
const st = getMemoryVaultState();
const sum = buildMemorySummaryReport();
return Boolean(st && typeof st.notesCount === "number" && typeof sum === "string" && sum.length > 0);
}
window.verifyKurtMemoryVault = verifyKurtMemoryVault;
function getVaultNoteById(noteId) {
const cleanId = String(noteId || "");
for (let i = 0; i < vaultNotes.length; i += 1) {
if (vaultNotes[i].id === cleanId) {
return vaultNotes[i];
}
}
return null;
}
window.getKurtVaultNote = getVaultNoteById;
function updateVaultNoteBody(noteId, newBody) {
const target = getVaultNoteById(noteId);
if (!target) {
return false;
}
target.body = sanitizeVaultText(newBody, 4000);
persistVaultState();
refreshVaultSummaryBox();
return true;
}
window.updateKurtVaultNote = updateVaultNoteBody;
function countVaultNotesByTag(tagQuery) {
const q = String(tagQuery || "").toLowerCase().trim();
if (!q) {
return 0;
}
let total = 0;
for (let i = 0; i < vaultNotes.length; i += 1) {
if (String(vaultNotes[i].tag || "").toLowerCase() === q) {
total += 1;
}
}
return total;
}
window.countKurtVaultNotesByTag = countVaultNotesByTag;
function getLatestVaultNote() {
return vaultNotes.length > 0 ? vaultNotes[0] : null;
}
window.getKurtLatestVaultNote = getLatestVaultNote;
function getLatestSessionSnapshot() {
return vaultSnapshots.length > 0 ? vaultSnapshots[0] : null;
}
window.getKurtLatestSnapshot = getLatestSessionSnapshot;
function getTotalVaultExports() {
return totalExportsCount;
}
window.getKurtTotalVaultExports = getTotalVaultExports;
function getTotalVaultSearches() {
return totalSearchesCount;
}
window.getKurtTotalVaultSearches = getTotalVaultSearches;
function getLastVaultExportTime() {
return lastExportedAt;
}
window.getKurtLastVaultExportTime = getLastVaultExportTime;
function getLastVaultErrorText() {
return lastErrorText;
}
window.getKurtLastVaultError = getLastVaultErrorText;
function pingMemoryVault() {
return {
alive: true,
version: "13.0",
notes: vaultNotes.length,
snapshots: vaultSnapshots.length
};
}
window.pingKurtMemoryVault = pingMemoryVault;
})();
