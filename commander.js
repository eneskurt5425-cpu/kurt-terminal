(function() {
const COMMAND_LOGS_KEY = "kurt_ai_command_history_v1";
let commandHistory = loadHistory();
let chronoSeconds = 0;
let chronoInterval = null;

function loadHistory() {
try {
const raw = localStorage.getItem(COMMAND_LOGS_KEY);
const parsed = raw ? JSON.parse(raw) : [];
return Array.isArray(parsed) ? parsed : [];
} catch (err) {
return [];
}
}

function saveHistory() {
try {
localStorage.setItem(COMMAND_LOGS_KEY, JSON.stringify(commandHistory.slice(-100)));
} catch (err) {
}
}

function openStudioById(studioId) {
const panels = [
"media-studio",
"test-studio",
"connectors-studio",
"sheet-studio",
"olympiad-studio",
"circuits-studio",
"planner-studio",
"translator-studio",
"exporter-studio"
];
panels.forEach(function(id) {
const el = document.getElementById(id);
if (el) {
if (id === studioId) {
el.classList.remove("hidden");
}
}
});
}

function closeAllStudios() {
const panels = [
"media-studio",
"test-studio",
"connectors-studio",
"sheet-studio",
"olympiad-studio",
"circuits-studio",
"planner-studio",
"translator-studio",
"exporter-studio"
];
panels.forEach(function(id) {
const el = document.getElementById(id);
if (el) {
el.classList.add("hidden");
}
});
}

function triggerPulseEffect() {
const banner = document.getElementById("status-banner");
const crest = document.getElementById("kurt-logo-sidebar");
if (banner) {
banner.style.transition = "transform 0.25s ease, filter 0.25s ease";
banner.style.transform = "scale(1.03)";
setTimeout(function() {
banner.style.transform = "scale(1)";
}, 280);
}
if (crest) {
crest.style.transition = "transform 0.45s ease";
crest.style.transform = "rotate(360deg)";
setTimeout(function() {
crest.style.transform = "rotate(0deg)";
}, 480);
}
}

function toggleChronometer() {
if (chronoInterval) {
clearInterval(chronoInterval);
chronoInterval = null;
return "Kronometre durduruldu. Geçen süre: " + chronoSeconds + " saniye.";
}
chronoInterval = setInterval(function() {
chronoSeconds += 1;
const clockBadge = document.getElementById("live-clock-badge");
if (clockBadge) {
clockBadge.textContent = "Süre: " + chronoSeconds + "sn";
}
}, 1000);
return "Kronometre başlatıldı (1 saniye adımla sayıyor). Durdurmak için 'kronometre başlat' yazabilirsin.";
}

function appendRowToSheet(textValue) {
const tbl = document.getElementById("kurt-sheet-table");
if (!tbl || !tbl.tBodies[0]) {
return "Tablo bulunamadı.";
}
const parts = String(textValue || "").split("|").map(function(s) {
return s.trim();
});
const tr = tbl.tBodies[0].insertRow();
const cols = tbl.rows[0].cells.length;
for (let i = 0; i < cols; i += 1) {
const td = tr.insertCell();
td.contentEditable = "true";
td.textContent = parts[i] || (i === 0 ? "Komut Satırı" : "Aktif");
}
const sheetStudio = document.getElementById("sheet-studio");
if (sheetStudio) {
sheetStudio.classList.remove("hidden");
}
return "Tabloya yeni satır eklendi.";
}

function getChatStats() {
const feed = document.getElementById("chat-feed");
if (!feed) {
return "Sohbet akışı boş.";
}
const allMsgs = Array.from(feed.querySelectorAll(".msg"));
const userMsgs = allMsgs.filter(function(m) { return m.classList.contains("msg-user"); }).length;
const kurtMsgs = allMsgs.filter(function(m) { return m.classList.contains("msg-kurt"); }).length;
const totalChars = allMsgs.reduce(function(acc, m) {
return acc + (m.textContent || "").length;
}, 0);
return "Sohbet İstatistikleri -> Toplam İleti: " + allMsgs.length + " | Kullanıcı: " + userMsgs + " | KURT: " + kurtMsgs + " | Karakter: " + totalChars;
}

function tryExecuteChatCommand(rawInput) {
const raw = String(rawInput || "").trim();
const low = raw.toLowerCase();
if (!low) {
return null;
}

let handledText = null;

if (low.includes("komutlar") || low.includes("ne yapabilirsin")) {
handledText = [
"Sohbet Komutları:",
"- 'medya stüdyosunu aç' / 'test panelini aç' / 'tablo aç' / 'olimpiyat aç' / 'devre aç' / 'planlayıcı aç' / 'çeviri aç' / 'rapor aç'",
"- 'panelleri kapat'",
"- 'karanlık mod' / 'aydınlık mod' / 'neon tema'",
"- 'saat kaç' / 'tarih'",
"- 'kronometre başlat'",
"- 'zar at' / 'yazı tura' / '1 ile 100 arası sayı'",
"- 'sohbet istatistikleri'",
"- 'not al: ...'",
"- 'tabloya satır ekle ...'",
"- 'rapor oluştur' / 'yedek indir'",
"- 'efekt ver'"
].join("\n");
} else if (low.includes("panelleri kapat") || low.includes("tüm pencereleri kapat")) {
closeAllStudios();
handledText = "Açık olan tüm çalışma panelleri kapatıldı.";
} else if (low.includes("medya") && (low.includes("aç") || low.includes("stüdyo"))) {
openStudioById("media-studio");
handledText = "Görsel ve Video Stüdyosu açıldı.";
} else if (low.includes("test") && (low.includes("aç") || low.includes("panel"))) {
openStudioById("test-studio");
handledText = "Test ve Net Analiz Paneli açıldı.";
} else if (low.includes("tablo") && (low.includes("aç") || low.includes("csv"))) {
openStudioById("sheet-studio");
handledText = "E-Tablo ve CSV Editörü açıldı.";
} else if (low.includes("olimpiyat") && low.includes("aç")) {
openStudioById("olympiad-studio");
handledText = "Olimpiyat ve LGS Laboratuvarı açıldı.";
} else if (low.includes("devre") && low.includes("aç")) {
openStudioById("circuits-studio");
handledText = "Devre ve Sensör Hesaplayıcı açıldı.";
} else if (low.includes("planlayıcı") && low.includes("aç")) {
openStudioById("planner-studio");
handledText = "Planlayıcı ve Odak Sayacı açıldı.";
} else if (low.includes("çeviri") && low.includes("aç")) {
openStudioById("translator-studio");
handledText = "Çok Dilli Çeviri ve Sözlük paneli açıldı.";
} else if (low.includes("rapor") && low.includes("aç")) {
openStudioById("exporter-studio");
handledText = "Rapor ve Yedek Merkezi açıldı.";
} else if (low.includes("karanlık mod") || low.includes("gece modu")) {
document.body.classList.remove("theme-light", "theme-neon");
document.body.classList.add("theme-dark");
handledText = "Karanlık terminal modu uygulandı.";
} else if (low.includes("aydınlık mod")) {
document.body.classList.remove("theme-dark", "theme-neon");
document.body.classList.add("theme-light");
handledText = "Aydınlık mod uygulandı.";
} else if (low.includes("neon tema")) {
document.body.classList.remove("theme-dark", "theme-light");
document.body.classList.add("theme-neon");
handledText = "Neon tema uygulandı.";
} else if (low.includes("saat kaç") || low.includes("tarih") || low.includes("bugün ne gün")) {
const now = new Date();
handledText = "Şu anki Zaman: " + now.toLocaleString("tr-TR");
} else if (low.includes("kronometre")) {
handledText = toggleChronometer();
} else if (low.includes("zar at")) {
const dice = Math.floor(Math.random() * 6) + 1;
handledText = "Zar atıldı: " + dice;
} else if (low.includes("yazı tura")) {
const coin = Math.random() < 0.5 ? "Yazı" : "Tura";
handledText = "Yazı-Tura sonucu: " + coin;
} else if (low.includes("sayı tut") || low.includes("rastgele sayı")) {
const numMatch = low.match(/(\d+)\s*(?:ile|-)\s*(\d+)/);
let minV = 1;
let maxV = 100;
if (numMatch) {
minV = Number(numMatch[1]);
maxV = Number(numMatch[2]);
if (minV > maxV) {
const tmp = minV;
minV = maxV;
maxV = tmp;
}
}
const picked = Math.floor(Math.random() * (maxV - minV + 1)) + minV;
handledText = "Seçilen Sayı (" + minV + " - " + maxV + "): " + picked;
} else if (low.includes("sohbet istatistik") || low.includes("kaç mesaj")) {
handledText = getChatStats();
} else if (low.startsWith("not al:") || low.startsWith("hatırlat:")) {
const noteContent = raw.replace(/^(not al:|hatırlat:)/i, "").trim();
if (noteContent) {
if (window.KurtMemory && typeof window.KurtMemory.addTrait === "function") {
window.KurtMemory.addTrait("Not: " + noteContent);
window.KurtMemory.refreshUi();
}
const area = document.getElementById("quick-notes-area");
if (area) {
area.value = (area.value ? area.value + "\n" : "") + noteContent;
}
handledText = "Not kaydedildi: " + noteContent;
}
} else if (low.startsWith("tabloya satır ekle")) {
const rowData = raw.replace(/^tabloya satır ekle/i, "").trim();
handledText = appendRowToSheet(rowData);
} else if (low.includes("rapor oluştur")) {
openStudioById("exporter-studio");
if (window.KurtExporter && typeof window.KurtExporter.previewReportInDom === "function") {
window.KurtExporter.previewReportInDom();
}
handledText = "Çalışma raporu oluşturuldu ve Rapor Merkezi'ne aktarıldı.";
} else if (low.includes("yedek indir")) {
if (window.KurtExporter && typeof window.KurtExporter.downloadJson === "function") {
window.KurtExporter.downloadJson();
}
handledText = "JSON yedek dosyası indirilmek üzere hazırlandı.";
} else if (low.includes("efekt ver") || low.includes("dalga efekti")) {
triggerPulseEffect();
handledText = "Arayüz nabız ve amblem efekti çalıştırıldı.";
}

if (handledText) {
commandHistory.push({ cmd: raw, ts: Date.now() });
saveHistory();
}

return handledText;
}

window.KurtCommander = {
tryExecuteChatCommand: tryExecuteChatCommand,
openStudioById: openStudioById,
closeAllStudios: closeAllStudios,
getHistory: function() {
return commandHistory.slice();
}
};
})();
