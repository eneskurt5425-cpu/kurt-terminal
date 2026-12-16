(function() {
const CAL_KEY = "kurt_ai_calendar_v4";
const NOTES_KEY = "kurt_ai_notes_v4";
function startClockTicker() {
const clockBadge = document.getElementById("live-clock-badge");
if (!clockBadge) {
return;
}
function updateClock() {
clockBadge.textContent = new Date().toLocaleTimeString("tr-TR");
}
updateClock();
setInterval(updateClock, 1000);
}
function refreshConnectorBadge() {
const badge = document.getElementById("connector-status-badge");
if (!badge) {
return;
}
const active = Array.from(document.querySelectorAll(".conn-toggle:checked")).map(function(el) {
return el.parentElement.textContent.trim();
});
badge.textContent = "Bağlayıcı: " + (active.length ? active.join(", ") : "Yok");
}
function loadCalendarList() {
const ul = document.getElementById("cal-events-list");
if (!ul) {
return;
}
ul.innerHTML = "";
try {
const items = JSON.parse(localStorage.getItem(CAL_KEY) || "[]");
items.forEach(function(ev) {
const li = document.createElement("li");
li.textContent = (ev.date || "Tarihsiz") + " — " + ev.title;
ul.appendChild(li);
});
} catch (err) {
}
}
function addCalendarEvent(dateVal, titleVal) {
const cleanTitle = String(titleVal || "").trim();
if (!cleanTitle) {
return;
}
try {
const items = JSON.parse(localStorage.getItem(CAL_KEY) || "[]");
items.push({ date: dateVal || "", title: cleanTitle });
localStorage.setItem(CAL_KEY, JSON.stringify(items.slice(-120)));
} catch (err) {
}
loadCalendarList();
}
function saveNotesText(txt) {
try {
localStorage.setItem(NOTES_KEY, String(txt || ""));
} catch (err) {
}
}
function loadNotesText() {
const area = document.getElementById("quick-notes-area");
if (!area) {
return;
}
try {
area.value = localStorage.getItem(NOTES_KEY) || "";
} catch (err) {
}
}
function getActiveSummary() {
const checked = Array.from(document.querySelectorAll(".conn-toggle:checked")).map(function(el) {
return el.getAttribute("data-conn");
});
if (!checked.length) {
return "";
}
const parts = [];
if (checked.includes("clock")) {
parts.push("Saat=" + new Date().toLocaleTimeString("tr-TR"));
}
if (checked.includes("calendar")) {
parts.push("Tarih=" + new Date().toLocaleDateString("tr-TR"));
}
if (checked.includes("sheets")) {
const tbl = document.getElementById("kurt-sheet-table");
const rows = tbl ? tbl.tBodies[0].rows.length : 0;
parts.push("E-Tablo Satır=" + rows);
}
if (checked.includes("notes")) {
const area = document.getElementById("quick-notes-area");
const len = area ? area.value.length : 0;
parts.push("Not Karakter=" + len);
}
return parts.join(" | ");
}
document.addEventListener("DOMContentLoaded", function() {
startClockTicker();
loadCalendarList();
loadNotesText();
document.querySelectorAll(".conn-toggle").forEach(function(chk) {
chk.addEventListener("change", refreshConnectorBadge);
});
const addCalBtn = document.getElementById("add-cal-event-btn");
if (addCalBtn) {
addCalBtn.addEventListener("click", function() {
const dEl = document.getElementById("cal-date-input");
const tEl = document.getElementById("cal-event-input");
addCalendarEvent(dEl ? dEl.value : "", tEl ? tEl.value : "");
if (tEl) {
tEl.value = "";
}
});
}
const saveNotesBtn = document.getElementById("save-notes-btn");
if (saveNotesBtn) {
saveNotesBtn.addEventListener("click", function() {
const area = document.getElementById("quick-notes-area");
saveNotesText(area ? area.value : "");
if (window.KurtAppendMsg) {
window.KurtAppendMsg("system", "Notlar kaydedildi.");
}
});
}
});
window.KurtConnectors = {
getActiveSummary: getActiveSummary
};
})();
