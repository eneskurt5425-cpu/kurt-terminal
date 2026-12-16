(function() {
let currentLang = "tr";
function appendMessage(role, text) {
const feed = document.getElementById("chat-feed");
if (!feed) {
return;
}
const node = document.createElement("div");
node.className = "msg msg-" + role;
node.textContent = String(text || "");
feed.appendChild(node);
feed.scrollTop = feed.scrollHeight;
if (window.KurtMemory) {
window.KurtMemory.recordEntry(role, text);
}
if (role === "kurt" && window.KurtVoice) {
window.KurtVoice.speak(text, currentLang);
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
const badge = document.getElementById("active-lang-badge");
if (badge) {
badge.textContent = "Dil: " + currentLang.toUpperCase();
}
return true;
}
}
return false;
}
function isCreatorQuestion(text) {
const low = String(text || "").toLowerCase();
return low.includes("kim kurdu") || low.includes("kurucun") || low.includes("kim yaptı") || low.includes("who made") || low.includes("who created");
}
async function processUserPrompt(rawInput) {
const text = String(rawInput || "").trim();
if (!text) {
return;
}
appendMessage("user", text);
detectLanguageCommand(text);
if (isCreatorQuestion(text)) {
appendMessage("kurt", "Beni ENES KURT kurdu ve geliştirdi. Enes Kurt; hızlı üreten, olimpiyat disiplinine sahip, mühendislik ve yazılım mimarisine odaklanan vizyoner bir geliştiricidir.");
return;
}
const vipMode = Boolean(window.KurtVip && window.KurtVip.isVipActive());
const mult = window.KurtVip ? window.KurtVip.getResponseMultiplier() : 2;
const memContext = window.KurtMemory ? window.KurtMemory.findRelevantContext(text) : "";
const connContext = window.KurtConnectors ? window.KurtConnectors.getActiveSummary() : "";
let researchResult = { summary: "", links: "" };
if (window.KurtResearch) {
researchResult = await window.KurtResearch.investigate(text, vipMode);
}
const brainText = window.KurtBrain ? window.KurtBrain.reasonAboutQuery(text, researchResult.summary, vipMode) : "";
const sections = [];
sections.push(vipMode ? "[KURT AI VIP Çekirdek • " + mult + "x Hız & Derin Analiz]" : "[KURT AI Standart Çekirdek • " + mult + "x Analiz]");
sections.push("Dil: " + currentLang.toUpperCase());
if (brainText) {
sections.push(brainText);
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
}
document.addEventListener("DOMContentLoaded", function() {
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
if (langConfirmBtn && langSelect) {
langConfirmBtn.addEventListener("click", function() {
currentLang = langSelect.value;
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
if (authModal) {
authModal.classList.add("hidden");
}
appendMessage("kurt", "KURT AI oturumu açıldı.");
});
}
document.querySelectorAll(".social-login-btn").forEach(function(btn) {
btn.addEventListener("click", function() {
const prov = btn.getAttribute("data-provider") || "Sosyal";
if (window.KurtAuth) {
window.KurtAuth.loginSocial(prov);
}
if (authModal) {
authModal.classList.add("hidden");
}
appendMessage("kurt", prov + " bağlantısı ile KURT AI oturumu açıldı.");
});
});
if (guestBtn) {
guestBtn.addEventListener("click", function() {
if (window.KurtAuth) {
window.KurtAuth.loginGuest();
}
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
});
}
if (promptForm && promptInput) {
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
if (window.KurtMedia) {
window.KurtMedia.ingestUnlimitedFiles(ev.target.files, mediaTray);
}
});
}
if (toggleTestBtn && testStudio) {
toggleTestBtn.addEventListener("click", function() {
testStudio.classList.toggle("hidden");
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
if (window.KurtMedia) {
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
if (window.KurtMedia) {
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
if (!tbl) {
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
if (!tbl) {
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
link.download = ((titleEl && titleEl.value.trim()) || "kurt-ai-tablo") + ".csv";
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
if (window.KurtVip) {
appendMessage("kurt", window.KurtVip.runDiagnostics());
}
});
}
});
window.KurtAppendMsg = appendMessage;
window.KurtOnVoicePhrase = processUserPrompt;
})();
