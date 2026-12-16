(function() {
function collectChatSnapshot() {
const feed = document.getElementById("chat-feed");
if (!feed) {
return [];
}
return Array.from(feed.querySelectorAll(".msg")).map(function(el) {
let role = "entry";
if (el.classList.contains("msg-user")) {
role = "user";
} else if (el.classList.contains("msg-kurt")) {
role = "kurt";
} else if (el.classList.contains("msg-system")) {
role = "system";
}
return {
role: role,
text: (el.textContent || "").trim()
};
}).filter(function(item) {
return item.text.length > 0;
});
}

function collectSheetSnapshot() {
const tbl = document.getElementById("kurt-sheet-table");
const titleEl = document.getElementById("sheet-title-input");
if (!tbl) {
return { title: "kurt-tablo", rows: [] };
}
const rows = Array.from(tbl.rows).map(function(tr) {
return Array.from(tr.cells).map(function(td) {
return (td.textContent || "").trim();
});
});
return {
title: (titleEl && titleEl.value.trim()) ? titleEl.value.trim() : "kurt-tablo",
rows: rows
};
}

function buildMarkdownReport() {
const messages = collectChatSnapshot();
const sheet = collectSheetSnapshot();
const memStats = (window.KurtMemory && typeof window.KurtMemory.dumpStats === "function")
? window.KurtMemory.dumpStats()
: { entries: 0, traits: 0 };
const olySum = (window.KurtOlympiad && typeof window.KurtOlympiad.getSummary === "function")
? window.KurtOlympiad.getSummary()
: "";
const circSum = (window.KurtCircuits && typeof window.KurtCircuits.getSummary === "function")
? window.KurtCircuits.getSummary()
: "";
const planSum = (window.KurtPlanner && typeof window.KurtPlanner.getSummary === "function")
? window.KurtPlanner.getSummary()
: "";
const mediaSum = (window.KurtMedia && typeof window.KurtMedia.getActiveContextSummary === "function")
? window.KurtMedia.getActiveContextSummary()
: "";

const lines = [];
lines.push("# KURT AI Çalışma Raporu");
lines.push("");
lines.push("- Oluşturulma Zamanı: " + new Date().toLocaleString("tr-TR"));
lines.push("- Hafıza Kayıtları: " + memStats.entries + " kayıt | " + memStats.traits + " profil notu");
if (olySum) {
lines.push("- Olimpiyat Durumu: " + olySum);
}
if (circSum) {
lines.push("- Devre Durumu: " + circSum);
}
if (planSum) {
lines.push("- Planlayıcı Durumu: " + planSum);
}
if (mediaSum) {
lines.push("- Medya Durumu: " + mediaSum);
}
lines.push("");
lines.push("## Sohbet Akışı (" + messages.length + " ileti)");
messages.slice(-30).forEach(function(m, i) {
lines.push((i + 1) + ". [" + m.role.toUpperCase() + "] " + m.text.replace(/\n+/g, " "));
});
lines.push("");
lines.push("## Tablo Özeti (" + sheet.title + ")");
sheet.rows.forEach(function(r) {
lines.push("| " + r.join(" | ") + " |");
});

return lines.join("\n");
}

function buildJsonBackup() {
const payload = {
exportedAt: new Date().toISOString(),
messages: collectChatSnapshot(),
sheet: collectSheetSnapshot(),
memory: (window.KurtMemory && typeof window.KurtMemory.exportJson === "function")
? JSON.parse(window.KurtMemory.exportJson())
: null
};
return JSON.stringify(payload, null, 2);
}

function triggerDownload(content, filename, mimeType) {
const blob = new Blob([content], { type: mimeType });
const url = URL.createObjectURL(blob);
const link = document.createElement("a");
link.href = url;
link.download = filename;
document.body.appendChild(link);
link.click();
document.body.removeChild(link);
URL.revokeObjectURL(url);
}

function previewReportInDom() {
const area = document.getElementById("exp-preview-area");
const md = buildMarkdownReport();
if (area) {
area.value = md;
}
return md;
}

function downloadMarkdown() {
const area = document.getElementById("exp-preview-area");
const content = (area && area.value.trim()) ? area.value : buildMarkdownReport();
triggerDownload(content, "kurt-ai-rapor.md", "text/markdown;charset=utf-8;");
}

function downloadJson() {
const jsonStr = buildJsonBackup();
triggerDownload(jsonStr, "kurt-ai-yedek.json", "application/json;charset=utf-8;");
}

document.addEventListener("DOMContentLoaded", function() {
const buildBtn = document.getElementById("exp-build-btn");
const mdBtn = document.getElementById("exp-download-md-btn");
const jsonBtn = document.getElementById("exp-download-json-btn");

if (buildBtn) {
buildBtn.addEventListener("click", previewReportInDom);
}
if (mdBtn) {
mdBtn.addEventListener("click", downloadMarkdown);
}
if (jsonBtn) {
jsonBtn.addEventListener("click", downloadJson);
}
});

window.KurtExporter = {
buildMarkdownReport: buildMarkdownReport,
buildJsonBackup: buildJsonBackup,
previewReportInDom: previewReportInDom,
downloadMarkdown: downloadMarkdown,
downloadJson: downloadJson
};
})();
