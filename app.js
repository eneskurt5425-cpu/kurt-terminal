(function() {
let currentLang = "tr";

function updateStatus(msg) {
const banner = document.getElementById("status-banner");
if (banner) {
banner.textContent = msg;
}
}

function updateClockBadge() {
const badge = document.getElementById("live-clock-badge");
if (!badge) {
return;
}
const now = new Date();
const hh = String(now.getHours()).padStart(2, "0");
const mm = String(now.getMinutes()).padStart(2, "0");
const ss = String(now.getSeconds()).padStart(2, "0");
badge.textContent = hh + ":" + mm + ":" + ss;
}

function syncElevatedUi() {
const elevated = Boolean(window.KurtVip && window.KurtVip.isVipActive());
const panel = document.getElementById("core-control-panel");
const tierPill = document.getElementById("tier-indicator-pill");
if (panel) {
panel.classList.toggle("hidden", !elevated);
}
if (tierPill) {
tierPill.textContent = elevated ? "Katman: Çekirdek" : "Katman: Standart";
}
if (elevated) {
document.body.setAttribute("data-kurt-mode", "elevated");
} else {
document.body.removeAttribute("data-kurt-mode");
}
}

function appendMessage(role, text, speakOptions) {
const feed = document.getElementById("chat-feed");
if (!feed) {
return;
}
const node = document.createElement("div");
node.className = "msg msg-" + role;
node.textContent = String(text || "");
feed.appendChild(node);
feed.scrollTop = feed.scrollHeight;

if (window.KurtMemory && typeof window.KurtMemory.recordEntry === "function") {
window.KurtMemory.recordEntry(role, text);
window.KurtMemory.refreshUi();
}

const shouldSpeak = !(speakOptions && speakOptions.silent === true);
if (role === "kurt" && shouldSpeak) {
if (window.KurtLiveVoice && typeof window.KurtLiveVoice.speakUpdatedExplanation === "function") {
window.KurtLiveVoice.speakUpdatedExplanation(text, currentLang);
} else if (window.KurtVoice && typeof window.KurtVoice.speak === "function") {
window.KurtVoice.speak(text, currentLang);
}
}
}

function detectLanguageCommand(text) {
const low = String(text || "").toLowerCase();
const dict = {
"ingilizce": "en",
"english": "en",
"almanca": "de",
"deutsch": "de",
"fransızca": "fr",
"francais": "fr",
"ispanyolca": "es",
"espanol": "es",
"arapça": "ar",
"rusça": "ru",
"japonca": "ja",
"çince": "zh",
"korece": "ko",
"italyanca": "it",
"portekizce": "pt",
"azerbaycanca": "az",
"türkçe": "tr",
"turkce": "tr"
};
for (const key in dict) {
if (low.includes(key) && (low.includes("dil") || low.includes("konuş") || low.includes("geç") || low.includes("speak"))) {
currentLang = dict[key];
if (window.KurtLiveVoice && typeof window.KurtLiveVoice.setLanguage === "function") {
window.KurtLiveVoice.setLanguage(currentLang);
}
const badge = document.getElementById("active-lang-badge");
if (badge) {
badge.textContent = "Dil: " + currentLang.toUpperCase();
}
updateStatus("Dil değiştirildi: " + currentLang.toUpperCase());
return true;
}
}
return false;
}

function isCreatorQuestion(text) {
const low = String(text || "").toLowerCase();
return low.includes("kim kurdu") || low.includes("kurucun") || low.includes("kim yaptı") || low.includes("who made") || low.includes("who created");
}

async function processUserPrompt(rawInput, interruptionMeta) {
if (window.KurtLiveVoice && typeof window.KurtLiveVoice.interruptSpeechNow === "function") {
window.KurtLiveVoice.interruptSpeechNow("Yeni girdi işleniyor");
}

const text = String(rawInput || "").trim();
if (!text) {
return;
}

syncElevatedUi();
appendMessage("user", text, { silent: true });
detectLanguageCommand(text);

if (isCreatorQuestion(text)) {
appendMessage("kurt", "Beni ENES KURT kurdu ve geliştirdi. Enes Kurt; hızlı üreten, olimpiyat disiplinine sahip, mühendislik ve yazılım mimarisine odaklanan vizyoner bir geliştiricidir.");
return;
}

const lowText = text.toLowerCase();
if (lowText.includes("ekran paylaş") || lowText.includes("ekranımı paylaş")) {
if (window.KurtScreenVision && typeof window.KurtScreenVision.startOrToggleScreenShare === "function") {
const res = await window.KurtScreenVision.startOrToggleScreenShare();
appendMessage("kurt", res.active ? "Ekran paylaşımı açıldı. İstediğin an 'ekran karesi analiz et' diyerek görüntüyü inceletebilirsin." : "Ekran paylaşımı kapatıldı veya başlatılamadı.");
return;
}
}

if (lowText.includes("ekranı analiz") || lowText.includes("ekran karesi")) {
if (window.KurtScreenVision && typeof window.KurtScreenVision.captureAndAnalyzeFrame === "function") {
window.KurtScreenVision.captureAndAnalyzeFrame();
return;
}
}

if (window.KurtCommander && typeof window.KurtCommander.tryExecuteChatCommand === "function") {
const cmdReply = window.KurtCommander.tryExecuteChatCommand(text);
if (cmdReply) {
appendMessage("kurt", "KURT (" + currentLang.toUpperCase() + ")\n\n" + cmdReply);
return;
}
}

updateStatus("Yanıt güncelleniyor...");
const elevated = Boolean(window.KurtVip && window.KurtVip.isVipActive());
const memContext = window.KurtMemory ? window.KurtMemory.findRelevantContext(text) : "";
const mediaContext = window.KurtMedia ? window.KurtMedia.getActiveContextSummary() : "";
const connContext = window.KurtConnectors ? window.KurtConnectors.getActiveSummary() : "";
const screenContext = window.KurtScreenVision ? window.KurtScreenVision.getSummary() : "";

let researchResult = { summary: "", links: "" };
if (window.KurtResearch && typeof window.KurtResearch.investigate === "function") {
try {
researchResult = await window.KurtResearch.investigate(text, elevated);
} catch (err) {
researchResult = { summary: "", links: "" };
}
}

const brainText = window.KurtBrain ? window.KurtBrain.reasonAboutQuery(text, researchResult.summary, elevated, mediaContext) : "";
const sections = [];
sections.push("KURT (" + currentLang.toUpperCase() + ")");

if (interruptionMeta && interruptionMeta.mode) {
sections.push("Canlı Güncelleme Modu: " + interruptionMeta.mode + (interruptionMeta.previousTopic ? " | Son Odak: " + interruptionMeta.previousTopic : ""));
}

if (brainText) {
sections.push(brainText);
}

if (window.KurtMathOlympiadPro && typeof window.KurtMathOlympiadPro.analyzeOlympiadPrompt === "function") {
const olyCalc = window.KurtMathOlympiadPro.analyzeOlympiadPrompt(text);
if (olyCalc) {
sections.push("Olimpiyat Sayı Analizi: EBOB=" + olyCalc.gcd + " | EKOK=" + olyCalc.lcm + (olyCalc.comb !== null ? " | Kombinasyon=" + olyCalc.comb : "") + (olyCalc.modPower !== null ? " | Mod Kalan=" + olyCalc.modPower : ""));
}
}

if (screenContext) {
sections.push("Ekran Bağlamı: " + screenContext);
}
if (mediaContext) {
sections.push("Aktif Medya: " + mediaContext);
}
if (researchResult.links) {
sections.push(researchResult.links);
}
if (memContext) {
sections.push("Hafıza Eşleşmesi: " + memContext);
}
if (connContext) {
sections.push("Bağlayıcılar: " + connContext);
}

appendMessage("kurt", sections.join("\n\n"));
updateStatus("Sistem Hazır • Kognitif Motor Aktif");
}

document.addEventListener("DOMContentLoaded", function() {
syncElevatedUi();
updateClockBadge();
setInterval(updateClockBadge, 1000);

if (window.KurtMemory && typeof window.KurtMemory.refreshUi === "function") {
window.KurtMemory.refreshUi();
}

const langModal = document.getElementById("lang-modal");
const authModal = document.getElementById("auth-modal");
const langSelect = document.getElementById("lang-select");
const langConfirmBtn = document.getElementById("lang-confirm-btn");
const emailLoginBtn = document.getElementById("email-login-btn");
const guestBtn = document.getElementById("guest-continue-btn");
const openAuthBtn = document.getElementById("open-auth-btn");
const tempChatBtn = document.getElementById("temp-chat-btn");
const clearChatBtn = document.getElementById("clear-chat-btn");
const promptForm = document.getElementById("prompt-form");
const promptInput = document.getElementById("prompt-input");
const mediaInput = document.getElementById("unlimited-media-input");
const mediaTray = document.getElementById("media-tray");
const toggleTestBtn = document.getElementById("toggle-test-builder-btn");
const testStudio = document.getElementById("test-studio");
const toggleMediaStudioBtn = document.getElementById("toggle-media-studio-btn");
const mediaStudio = document.getElementById("media-studio");
const closeMediaStudioBtn = document.getElementById("close-media-studio-btn");
const genImgBtn = document.getElementById("generate-image-btn");
const genVidBtn = document.getElementById("generate-video-btn");
const toggleConnStudioBtn = document.getElementById("toggle-connectors-studio-btn");
const connStudio = document.getElementById("connectors-studio");
const closeConnStudioBtn = document.getElementById("close-connectors-studio-btn");
const openSheetBtn = document.getElementById("open-sheet-btn");
const closeSheetBtn = document.getElementById("close-sheet-btn");
const sheetStudio = document.getElementById("sheet-studio");
const addRowBtn = document.getElementById("add-sheet-row-btn");
const addColBtn = document.getElementById("add-sheet-col-btn");
const exportCsvBtn = document.getElementById("export-csv-btn");
const addOwnerBtn = document.getElementById("add-owner-btn");
const diagBtn = document.getElementById("run-diagnostic-btn");
const saveTraitBtn = document.getElementById("save-trait-btn");
const exportMemBtn = document.getElementById("export-memory-btn");
const calcNetBtn = document.getElementById("calc-net-btn");
const saveNoteBtn = document.getElementById("save-note-btn");
const voiceListenBtn = document.getElementById("voice-listen-btn");
const screenShareBtn = document.getElementById("screen-share-btn");
const turboToggle = document.getElementById("turbo-mode-toggle");

if (langConfirmBtn && langSelect) {
langConfirmBtn.addEventListener("click", function() {
currentLang = langSelect.value;
if (window.KurtLiveVoice && typeof window.KurtLiveVoice.setLanguage === "function") {
window.KurtLiveVoice.setLanguage(currentLang);
}
const badge = document.getElementById("active-lang-badge");
if (badge) {
badge.textContent = "Dil: " + currentLang.toUpperCase();
}
if (langModal) {
langModal.classList.add("hidden");
}
if (authModal) {
authModal.classList.remove("hidden");
}
});
}

if (emailLoginBtn) {
emailLoginBtn.addEventListener("click", function() {
const inp = document.getElementById("auth-email-input");
const addr = inp ? inp.value.trim() : "";
if (!addr || !window.KurtAuth) {
return;
}
window.KurtAuth.loginWithEmail(addr);
syncElevatedUi();
if (authModal) {
authModal.classList.add("hidden");
}
appendMessage("kurt", "Oturum açıldı.");
});
}

document.querySelectorAll(".social-login-btn").forEach(function(btn) {
btn.addEventListener("click", function() {
const prov = btn.getAttribute("data-provider") || "Sosyal";
if (window.KurtAuth) {
window.KurtAuth.loginSocial(prov);
}
syncElevatedUi();
if (authModal) {
authModal.classList.add("hidden");
}
appendMessage("kurt", prov + " ile oturum açıldı.");
});
});

if (guestBtn) {
guestBtn.addEventListener("click", function() {
if (window.KurtAuth) {
window.KurtAuth.loginGuest();
}
syncElevatedUi();
if (authModal) {
authModal.classList.add("hidden");
}
appendMessage("kurt", "Hızlı oturum başlatıldı.");
});
}

if (openAuthBtn && authModal) {
openAuthBtn.addEventListener("click", function() {
authModal.classList.remove("hidden");
});
}

if (tempChatBtn) {
tempChatBtn.addEventListener("click", function() {
const nextState = !(window.KurtMemory && window.KurtMemory.isTempMode());
if (window.KurtMemory) {
window.KurtMemory.setTempMode(nextState);
window.KurtMemory.refreshUi();
}
tempChatBtn.textContent = nextState ? "Geçici Sohbet: Açık" : "Geçici Sohbet: Kapalı";
});
}

if (clearChatBtn) {
clearChatBtn.addEventListener("click", function() {
const feed = document.getElementById("chat-feed");
if (feed) {
feed.innerHTML = "";
}
updateStatus("Sohbet ekranı temizlendi.");
});
}

if (promptForm && promptInput) {
promptInput.addEventListener("focus", function() {
if (window.KurtLiveVoice && typeof window.KurtLiveVoice.interruptSpeechNow === "function") {
window.KurtLiveVoice.interruptSpeechNow("Yazı yazılıyor");
}
});
promptForm.addEventListener("submit", function(ev) {
ev.preventDefault();
const val = promptInput.value.trim();
if (!val) {
return;
}
promptInput.value = "";
processUserPrompt(val);
});
}

if (mediaInput) {
mediaInput.addEventListener("change", function(ev) {
if (window.KurtMedia && typeof window.KurtMedia.ingestUnlimitedFiles === "function") {
window.KurtMedia.ingestUnlimitedFiles(ev.target.files, mediaTray);
}
});
}

if (toggleTestBtn && testStudio) {
toggleTestBtn.addEventListener("click", function() {
testStudio.classList.toggle("hidden");
});
}

if (calcNetBtn && window.KurtTests && typeof window.KurtTests.recordScore === "function") {
calcNetBtn.addEventListener("click", function() {
const subj = document.getElementById("test-subject-input");
const cEl = document.getElementById("test-correct-input");
const wEl = document.getElementById("test-wrong-input");
const bEl = document.getElementById("test-blank-input");
const out = document.getElementById("test-output-box");
const res = window.KurtTests.recordScore(
subj ? subj.value : "Genel",
cEl ? cEl.value : 0,
wEl ? wEl.value : 0,
bEl ? bEl.value : 0
);
if (out) {
out.textContent = res;
}
});
}

if (toggleMediaStudioBtn && mediaStudio) {
toggleMediaStudioBtn.addEventListener("click", function() {
mediaStudio.classList.toggle("hidden");
});
}

if (closeMediaStudioBtn && mediaStudio) {
closeMediaStudioBtn.addEventListener("click", function() {
mediaStudio.classList.add("hidden");
});
}

if (genImgBtn) {
genImgBtn.addEventListener("click", function() {
const pEl = document.getElementById("media-prompt-input");
const sEl = document.getElementById("media-style-select");
const cEl = document.getElementById("kurt-gen-canvas");
const vEl = document.getElementById("kurt-gen-video");
if (vEl) {
vEl.classList.add("hidden");
}
if (cEl) {
cEl.classList.remove("hidden");
}
if (window.KurtMedia && typeof window.KurtMedia.renderGeneratedImage === "function") {
window.KurtMedia.renderGeneratedImage(pEl ? pEl.value : "", sEl ? sEl.value : "wolf-crest", cEl);
}
});
}

if (genVidBtn) {
genVidBtn.addEventListener("click", function() {
const pEl = document.getElementById("media-prompt-input");
const sEl = document.getElementById("media-style-select");
const dEl = document.getElementById("media-duration-select");
const vEl = document.getElementById("kurt-gen-video");
const cEl = document.getElementById("kurt-gen-canvas");
if (cEl) {
cEl.classList.add("hidden");
}
if (vEl) {
vEl.classList.remove("hidden");
}
if (window.KurtMedia && typeof window.KurtMedia.renderGeneratedVideo === "function") {
window.KurtMedia.renderGeneratedVideo(pEl ? pEl.value : "", sEl ? sEl.value : "wolf-crest", dEl ? dEl.value : "3", vEl, cEl);
}
});
}

if (toggleConnStudioBtn && connStudio) {
toggleConnStudioBtn.addEventListener("click", function() {
connStudio.classList.toggle("hidden");
});
}

if (closeConnStudioBtn && connStudio) {
closeConnStudioBtn.addEventListener("click", function() {
connStudio.classList.add("hidden");
});
}

if (saveNoteBtn) {
saveNoteBtn.addEventListener("click", function() {
const nInp = document.getElementById("quick-note-input");
const area = document.getElementById("quick-notes-area");
if (!nInp || !nInp.value.trim()) {
return;
}
const val = nInp.value.trim();
if (window.KurtConnectors && typeof window.KurtConnectors.addNote === "function") {
window.KurtConnectors.addNote(val);
} else if (window.KurtMemory) {
window.KurtMemory.addTrait("Not: " + val);
window.KurtMemory.refreshUi();
}
if (area) {
area.value = (area.value ? area.value + "\n" : "") + val;
}
nInp.value = "";
});
}

if (openSheetBtn && sheetStudio) {
openSheetBtn.addEventListener("click", function() {
sheetStudio.classList.remove("hidden");
});
}

if (closeSheetBtn && sheetStudio) {
closeSheetBtn.addEventListener("click", function() {
sheetStudio.classList.add("hidden");
});
}

if (addRowBtn) {
addRowBtn.addEventListener("click", function() {
const tbl = document.getElementById("kurt-sheet-table");
if (!tbl || !tbl.tBodies[0]) {
return;
}
const cols = tbl.rows[0].cells.length;
const tr = tbl.tBodies[0].insertRow();
for (let i = 0; i < cols; i += 1) {
const td = tr.insertCell();
td.contentEditable = "true";
td.textContent = "";
}
});
}

if (addColBtn) {
addColBtn.addEventListener("click", function() {
const tbl = document.getElementById("kurt-sheet-table");
if (!tbl || !tbl.tHead.rows[0]) {
return;
}
const th = document.createElement("th");
th.contentEditable = "true";
th.textContent = "Sütun " + (tbl.rows[0].cells.length + 1);
tbl.tHead.rows[0].appendChild(th);
Array.from(tbl.tBodies[0].rows).forEach(function(r) {
const td = r.insertCell();
td.contentEditable = "true";
td.textContent = "";
});
});
}

if (exportCsvBtn) {
exportCsvBtn.addEventListener("click", function() {
const tbl = document.getElementById("kurt-sheet-table");
const titleEl = document.getElementById("sheet-title-input");
if (!tbl) {
return;
}
const rows = Array.from(tbl.rows).map(function(row) {
return Array.from(row.cells).map(function(cell) {
return "\"" + cell.textContent.replace(/"/g, "\"\"") + "\"";
}).join(",");
});
const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
const url = URL.createObjectURL(blob);
const link = document.createElement("a");
link.href = url;
link.download = ((titleEl && titleEl.value.trim()) || "kurt-analiz-tablosu") + ".csv";
link.click();
URL.revokeObjectURL(url);
});
}

if (saveTraitBtn && window.KurtMemory) {
saveTraitBtn.addEventListener("click", function() {
const tInp = document.getElementById("manual-trait-input");
if (!tInp || !tInp.value.trim()) {
return;
}
window.KurtMemory.addTrait(tInp.value.trim());
window.KurtMemory.refreshUi();
tInp.value = "";
});
}

if (exportMemBtn && window.KurtMemory) {
exportMemBtn.addEventListener("click", function() {
const raw = window.KurtMemory.exportJson();
const blob = new Blob([raw], { type: "application/json;charset=utf-8;" });
const url = URL.createObjectURL(blob);
const link = document.createElement("a");
link.href = url;
link.download = "kurt-hafiza-yedegi.json";
link.click();
URL.revokeObjectURL(url);
});
}

if (addOwnerBtn) {
addOwnerBtn.addEventListener("click", function() {
const inp = document.getElementById("new-owner-email");
const mail = inp ? inp.value.trim() : "";
if (!mail || !window.KurtAuth) {
return;
}
if (window.KurtAuth.addOwnerEmail(mail) && inp) {
inp.value = "";
appendMessage("system", "Yetkili e-posta eklendi.");
}
});
}

if (diagBtn) {
diagBtn.addEventListener("click", function() {
if (window.KurtVip && window.KurtVip.isVipActive()) {
appendMessage("kurt", window.KurtVip.runDiagnostics());
}
});
}

if (turboToggle) {
turboToggle.addEventListener("change", function() {
updateStatus(turboToggle.checked ? "Derin Analiz Modu Aktif" : "Standart Analiz Modu Aktif");
});
}

if (voiceListenBtn) {
voiceListenBtn.addEventListener("click", function() {
if (window.KurtLiveVoice && typeof window.KurtLiveVoice.startLiveConversation === "function") {
window.KurtLiveVoice.startLiveConversation(currentLang, function(phrase, meta) {
processUserPrompt(phrase, meta);
});
} else if (window.KurtVoice && typeof window.KurtVoice.startListening === "function") {
window.KurtVoice.startListening(currentLang);
}
});
}

if (screenShareBtn && window.KurtScreenVision && typeof window.KurtScreenVision.startOrToggleScreenShare === "function") {
screenShareBtn.addEventListener("click", function() {
window.KurtScreenVision.startOrToggleScreenShare();
});
}
});

window.KurtAppendMsg = appendMessage;
window.KurtOnVoicePhrase = processUserPrompt;
window.KurtSyncUi = syncElevatedUi;
})();
