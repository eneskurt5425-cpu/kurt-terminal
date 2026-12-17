(function() {
const APP_STORAGE_KEY = "kurt_app_state_v7";
const MAX_STORED_CHATS = 60;
const MAX_MESSAGE_LEN = 4000;

let activeLanguage = "tr";
let temporarySession = false;
let conversationList = [];
let activeConversationId = null;
let pendingAttachments = [];
let uiEventCounter = 0;

function runSafe(fn, fallbackVal) {
try {
return fn();
} catch (err) {
return fallbackVal;
}
}

function incrementUiCounter() {
uiEventCounter += 1;
return uiEventCounter;
}

function readLocalState(key, fallbackVal) {
return runSafe(function() {
const raw = localStorage.getItem(key);
if (!raw) {
return fallbackVal;
}
const parsed = JSON.parse(raw);
return parsed !== null && parsed !== undefined ? parsed : fallbackVal;
}, fallbackVal);
}

function writeLocalState(key, value) {
return runSafe(function() {
localStorage.setItem(key, JSON.stringify(value));
return true;
}, false);
}

function sanitizeInputText(raw) {
const text = String(raw || "");
return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, MAX_MESSAGE_LEN);
}

function buildLocaleDictionary(langCode) {
if (langCode === "en") {
return {
newChat: "+ New chat",
chatsSection: "Chats",
toolsSection: "Modules & Tools",
quickSection: "Quick Commands",
welcomeTitle: "How can I help you?",
composerPlaceholder: "Ask KURT anything...",
disclaimer: "KURT AI can make mistakes. Check important info.",
tempBanner: "Temporary chat started. It will be kept for 2 days for security.",
signIn: "Sign in",
switchAccount: "Switch account",
newChatTitle: "New chat",
tempChatTitle: "Temporary",
attachedPrefix: "Attached files: ",
noLogs: "No conversation logs yet.",
adminOnly: "This action is restricted to the owner account.",
vipAdded: " added to VIP list.",
vipRemoved: " removed from VIP list."
};
}
return {
newChat: "+ Yeni sohbet",
chatsSection: "Sohbetler",
toolsSection: "Modüller ve Araçlar",
quickSection: "Hızlı Komutlar",
welcomeTitle: "Size nasıl yardımcı olabilirim?",
composerPlaceholder: "KURT'a bir şey yazın...",
disclaimer: "KURT yapay zekâ hata yapabilir. Önemli bilgileri kontrol edin.",
tempBanner: "Geçici sohbet açıldı. Güvenlik için 2 gün saklanacaktır.",
signIn: "Oturum aç",
switchAccount: "Hesap değiştir",
newChatTitle: "Yeni sohbet",
tempChatTitle: "Geçici",
attachedPrefix: "Eklenen dosyalar: ",
noLogs: "Henüz kayıt yok.",
adminOnly: "Bu işlem yalnızca kurucu hesaba özeldir.",
vipAdded: " VIP listesine eklendi.",
vipRemoved: " VIP listesinden çıkarıldı."
};
}

function applyLocalizedText(nextLang) {
runSafe(function() {
if (nextLang === "tr" || nextLang === "en") {
activeLanguage = nextLang;
}
const dict = buildLocaleDictionary(activeLanguage);
const newChatBtn = document.getElementById("btn-new-chat");
const chatsSec = document.getElementById("lbl-chats-section");
const toolsSec = document.getElementById("lbl-tools-section");
const quickSec = document.getElementById("lbl-quick-actions");
const welcomeHeading = document.getElementById("welcome-heading");
const composerTa = document.getElementById("composer-textarea");
const disclaimerEl = document.getElementById("model-disclaimer");
const tempBannerEl = document.getElementById("temp-chat-banner");

if (newChatBtn) newChatBtn.textContent = dict.newChat;
if (chatsSec) chatsSec.textContent = dict.chatsSection;
if (toolsSec) toolsSec.textContent = dict.toolsSection;
if (quickSec) quickSec.textContent = dict.quickSection;
if (welcomeHeading) welcomeHeading.textContent = dict.welcomeTitle;
if (composerTa) composerTa.placeholder = dict.composerPlaceholder;
if (disclaimerEl) disclaimerEl.textContent = dict.disclaimer;
if (tempBannerEl) tempBannerEl.textContent = dict.tempBanner;

if (typeof window.applyKurtAriaLocale === "function") {
window.applyKurtAriaLocale(activeLanguage);
}
refreshAccountBadge();
});
}

function refreshAccountBadge() {
runSafe(function() {
if (!window.KurtAuth) {
return;
}
const dict = buildLocaleDictionary(activeLanguage);
const sess = window.KurtAuth.getSession();
const authBtn = document.getElementById("btn-open-auth");
const badgeEl = document.getElementById("user-session-badge");
const adminBtn = document.getElementById("btn-open-admin");
const displayLabel = sess.email || sess.provider || "";

if (displayLabel) {
if (authBtn) authBtn.textContent = dict.switchAccount;
if (badgeEl) {
badgeEl.textContent = displayLabel;
badgeEl.classList.remove("hidden");
}
} else {
if (authBtn) authBtn.textContent = dict.signIn;
if (badgeEl) badgeEl.classList.add("hidden");
}

if (adminBtn) {
const showAdmin = typeof window.KurtAuth.isOwner === "function" && window.KurtAuth.isOwner();
adminBtn.classList.toggle("hidden", !showAdmin);
}
});
}

function persistConversationState() {
if (temporarySession) {
return;
}
const persistentChats = conversationList.filter(function(item) {
return !String(item.id || "").startsWith("temp_");
}).slice(0, MAX_STORED_CHATS);
writeLocalState(APP_STORAGE_KEY, {
lang: activeLanguage,
chats: persistentChats,
activeId: String(activeConversationId || "").startsWith("temp_") ? null : activeConversationId
});
}

function restoreConversationState() {
const saved = readLocalState(APP_STORAGE_KEY, null);
if (!saved || typeof saved !== "object") {
return false;
}
if (saved.lang === "tr" || saved.lang === "en") {
activeLanguage = saved.lang;
}
if (Array.isArray(saved.chats) && saved.chats.length > 0) {
conversationList = saved.chats;
activeConversationId = saved.activeId || saved.chats[0].id;
return true;
}
return false;
}

function findConversationById(convId) {
for (let i = 0; i < conversationList.length; i += 1) {
if (conversationList[i].id === convId) {
return conversationList[i];
}
}
return null;
}

function renderHistorySidebar() {
runSafe(function() {
const container = document.getElementById("chat-history-container");
if (!container) {
return;
}
container.innerHTML = "";
if (temporarySession) {
return;
}
for (let i = 0; i < conversationList.length; i += 1) {
const conv = conversationList[i];
if (String(conv.id || "").startsWith("temp_")) {
continue;
}
const itemEl = document.createElement("div");
itemEl.className = "kurt-history-item" + (conv.id === activeConversationId ? " active" : "");
itemEl.textContent = conv.title || buildLocaleDictionary(activeLanguage).newChatTitle;
itemEl.setAttribute("data-conv-id", conv.id);
itemEl.addEventListener("click", function() {
activeConversationId = conv.id;
renderHistorySidebar();
renderMessageFeed();
persistConversationState();
});
container.appendChild(itemEl);
}
});
}

function renderMessageFeed() {
runSafe(function() {
const welcomeSection = document.getElementById("welcome-view");
const streamSection = document.getElementById("chat-stream");
const activeConv = findConversationById(activeConversationId);
const messages = activeConv && Array.isArray(activeConv.messages) ? activeConv.messages : [];

if (messages.length === 0) {
if (welcomeSection) welcomeSection.classList.remove("hidden");
if (streamSection) {
streamSection.classList.add("hidden");
streamSection.innerHTML = "";
}
return;
}

if (welcomeSection) welcomeSection.classList.add("hidden");
if (streamSection) {
streamSection.classList.remove("hidden");
streamSection.innerHTML = "";
for (let i = 0; i < messages.length; i += 1) {
const msg = messages[i];
const bubble = document.createElement("div");
bubble.className = "kurt-msg " + (msg.role === "user" ? "kurt-msg-user" : "kurt-msg-ai");
bubble.textContent = String(msg.text || "");
streamSection.appendChild(bubble);
}
streamSection.scrollTop = streamSection.scrollHeight;
}
});
}

function createNewConversation() {
runSafe(function() {
incrementUiCounter();
const dict = buildLocaleDictionary(activeLanguage);
if (temporarySession) {
activeConversationId = "temp_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
conversationList = conversationList.filter(function(c) {
return !String(c.id || "").startsWith("temp_");
});
conversationList.unshift({
id: activeConversationId,
title: dict.tempChatTitle,
createdAt: new Date().toLocaleString("tr-TR"),
messages: []
});
renderHistorySidebar();
renderMessageFeed();
return;
}
const newId = "chat_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
activeConversationId = newId;
conversationList.unshift({
id: newId,
title: dict.newChatTitle,
createdAt: new Date().toLocaleString("tr-TR"),
messages: []
});
renderHistorySidebar();
renderMessageFeed();
persistConversationState();
});
}

function appendConversationExchange(userPrompt, assistantReply) {
runSafe(function() {
const cleanPrompt = sanitizeInputText(userPrompt);
const cleanReply = String(assistantReply || "").trim();
if (!cleanPrompt && !cleanReply) {
return;
}
let targetConv = findConversationById(activeConversationId);
if (!targetConv) {
activeConversationId = (temporarySession ? "temp_" : "chat_") + Date.now();
targetConv = {
id: activeConversationId,
title: cleanPrompt.slice(0, 34) || buildLocaleDictionary(activeLanguage).newChatTitle,
createdAt: new Date().toLocaleString("tr-TR"),
messages: []
};
conversationList.unshift(targetConv);
}
if (targetConv.messages.length === 0 && cleanPrompt) {
targetConv.title = cleanPrompt.slice(0, 34);
}
if (cleanPrompt) {
targetConv.messages.push({
role: "user",
text: cleanPrompt,
time: new Date().toLocaleTimeString("tr-TR")
});
}
if (cleanReply) {
targetConv.messages.push({
role: "ai",
text: cleanReply,
time: new Date().toLocaleTimeString("tr-TR")
});
}

renderHistorySidebar();
renderMessageFeed();
persistConversationState();

if (window.KurtAuth && typeof window.KurtAuth.logMessage === "function") {
const sess = window.KurtAuth.getSession();
const who = sess.email || sess.provider || "Misafir";
window.KurtAuth.logMessage(who, cleanPrompt, cleanReply, temporarySession);
}
});
}

function handleOwnerVipCommands(rawText) {
if (!window.KurtAuth || typeof window.KurtAuth.isOwner !== "function" || !window.KurtAuth.isOwner()) {
return null;
}
const lower = String(rawText || "").toLowerCase();
const emailMatch = String(rawText || "").match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
if (!emailMatch) {
return null;
}
const foundEmail = emailMatch[0].trim().toLowerCase();
if (lower.includes("vip") && (lower.includes("ekle") || lower.includes("add"))) {
return window.KurtAuth.addVip(foundEmail);
}
if (lower.includes("vip") && (lower.includes("çıkar") || lower.includes("cikar") || lower.includes("remove") || lower.includes("sil"))) {
return window.KurtAuth.removeVip(foundEmail);
}
return null;
}

function processPromptSubmission(rawPrompt) {
runSafe(function() {
incrementUiCounter();
const cleaned = sanitizeInputText(rawPrompt);
if (!cleaned && pendingAttachments.length === 0) {
return;
}

let combinedPrompt = cleaned;
if (pendingAttachments.length > 0) {
const fileSummary = pendingAttachments.map(function(f) {
return f.name + " (" + Math.max(1, Math.round((f.size || 0) / 1024)) + " KB)";
}).join(", ");
combinedPrompt = combinedPrompt ? combinedPrompt + "\n[" + fileSummary + "]" : fileSummary;
pendingAttachments = [];
}

if (window.KurtBrain && typeof window.KurtBrain.detectLanguage === "function") {
const switchedLang = window.KurtBrain.detectLanguage(combinedPrompt);
if (switchedLang && switchedLang !== activeLanguage) {
applyLocalizedText(switchedLang);
}
}

const vipCmdOutput = handleOwnerVipCommands(combinedPrompt);
if (vipCmdOutput !== null) {
appendConversationExchange(combinedPrompt, vipCmdOutput);
return;
}

const isVipUser = Boolean(window.KurtAuth && typeof window.KurtAuth.isVip === "function" && window.KurtAuth.isVip());
let replyText = "";
if (window.KurtBrain && typeof window.KurtBrain.generateAnswer === "function") {
replyText = window.KurtBrain.generateAnswer(combinedPrompt, activeLanguage, isVipUser);
} else {
replyText = combinedPrompt;
}

appendConversationExchange(combinedPrompt, replyText);
});
}

function renderAdminConsole() {
runSafe(function() {
if (!window.KurtAuth || typeof window.KurtAuth.isOwner !== "function" || !window.KurtAuth.isOwner()) {
return;
}
const dict = buildLocaleDictionary(activeLanguage);
const vipListEl = document.getElementById("admin-vip-list");
const logsListEl = document.getElementById("admin-logs-list");

if (vipListEl && typeof window.KurtAuth.getVipList === "function") {
const vips = window.KurtAuth.getVipList();
vipListEl.textContent = vips.length > 0 ? vips.join("\n") : "-";
}

if (logsListEl && typeof window.KurtAuth.getLogs === "function") {
const logs = window.KurtAuth.getLogs();
if (logs.length === 0) {
logsListEl.textContent = dict.noLogs;
} else {
const formatted = logs.map(function(entry, index) {
return (index + 1) + ". [" + (entry.time || "") + "] " + (entry.user || "Misafir") + "\nSoru: " + (entry.prompt || "") + "\nYanıt: " + (entry.reply || "");
}).join("\n\n");
logsListEl.textContent = formatted;
}
}
});
}

function autoResizeComposer(textareaEl) {
if (!textareaEl) {
return;
}
textareaEl.style.height = "auto";
const nextHeight = Math.min(150, Math.max(24, textareaEl.scrollHeight));
textareaEl.style.height = nextHeight + "px";
}

function toggleTemporarySessionMode() {
runSafe(function() {
temporarySession = !temporarySession;
const tempBtn = document.getElementById("btn-temp-chat");
const tempBanner = document.getElementById("temp-chat-banner");
if (tempBtn) {
tempBtn.classList.toggle("active", temporarySession);
}
if (tempBanner) {
tempBanner.classList.toggle("hidden", !temporarySession);
}
createNewConversation();
});
}

function bindSidebarEvents() {
const sidebarEl = document.getElementById("kurt-sidebar");
const collapseBtn = document.getElementById("btn-collapse-sidebar");
const expandBtn = document.getElementById("btn-expand-sidebar");
const newChatBtn = document.getElementById("btn-new-chat");
const tempChatBtn = document.getElementById("btn-temp-chat");

if (collapseBtn && sidebarEl) {
collapseBtn.addEventListener("click", function() {
sidebarEl.classList.add("collapsed");
});
}
if (expandBtn && sidebarEl) {
expandBtn.addEventListener("click", function() {
sidebarEl.classList.remove("collapsed");
});
}
if (newChatBtn) {
newChatBtn.addEventListener("click", createNewConversation);
}
if (tempChatBtn) {
tempChatBtn.addEventListener("click", toggleTemporarySessionMode);
}
}

function bindComposerEvents() {
const formEl = document.getElementById("composer-form");
const textareaEl = document.getElementById("composer-textarea");
const fileInputEl = document.getElementById("composer-file-input");

if (textareaEl) {
textareaEl.addEventListener("input", function() {
autoResizeComposer(textareaEl);
});
textareaEl.addEventListener("keydown", function(ev) {
if (ev.key === "Enter" && !ev.shiftKey) {
ev.preventDefault();
const val = textareaEl.value;
if (sanitizeInputText(val) || pendingAttachments.length > 0) {
textareaEl.value = "";
autoResizeComposer(textareaEl);
processPromptSubmission(val);
}
}
});
}

if (formEl && textareaEl) {
formEl.addEventListener("submit", function(ev) {
ev.preventDefault();
const val = textareaEl.value;
if (sanitizeInputText(val) || pendingAttachments.length > 0) {
textareaEl.value = "";
autoResizeComposer(textareaEl);
processPromptSubmission(val);
}
});
}

if (fileInputEl) {
fileInputEl.addEventListener("change", function(ev) {
const fileList = Array.from(ev.target.files || []);
if (fileList.length > 0) {
pendingAttachments = pendingAttachments.concat(fileList.map(function(f) {
return {
name: f.name,
size: f.size,
type: f.type
};
}));
const namesText = fileList.map(function(f) { return f.name; }).join(", ");
const dict = buildLocaleDictionary(activeLanguage);
appendConversationExchange(namesText, dict.attachedPrefix + namesText);
ev.target.value = "";
}
});
}

const quickCards = document.querySelectorAll(".kurt-quick-card");
for (let i = 0; i < quickCards.length; i += 1) {
quickCards[i].addEventListener("click", function() {
const qAttr = quickCards[i].getAttribute("data-prompt") || "";
if (qAttr) {
processPromptSubmission(qAttr);
}
});
}
}

function bindAuthModalEvents() {
const authModal = document.getElementById("modal-auth");
const openAuthBtn = document.getElementById("btn-open-auth");
const closeAuthBtn = document.getElementById("btn-close-auth");
const submitAuthBtn = document.getElementById("btn-submit-auth");
const emailField = document.getElementById("auth-email-field");
const passField = document.getElementById("auth-password-field");
const alertBox = document.getElementById("auth-alert");

if (openAuthBtn && authModal) {
openAuthBtn.addEventListener("click", function() {
if (alertBox) alertBox.classList.add("hidden");
authModal.classList.remove("hidden");
if (emailField) emailField.focus();
});
}

if (closeAuthBtn && authModal) {
closeAuthBtn.addEventListener("click", function() {
authModal.classList.add("hidden");
});
}

if (submitAuthBtn && window.KurtAuth) {
submitAuthBtn.addEventListener("click", function() {
const mailVal = emailField ? emailField.value : "";
const passVal = passField ? passField.value : "";
const authResult = window.KurtAuth.signInWithEmail(mailVal, passVal);
if (!authResult.ok) {
if (alertBox) {
alertBox.textContent = authResult.error;
alertBox.classList.remove("hidden");
}
return;
}
if (alertBox) alertBox.classList.add("hidden");
if (emailField) emailField.value = "";
if (passField) passField.value = "";
refreshAccountBadge();
if (authModal) authModal.classList.add("hidden");
});
}

const socialBtns = document.querySelectorAll(".kurt-btn-social");
for (let i = 0; i < socialBtns.length; i += 1) {
socialBtns[i].addEventListener("click", function() {
const provider = socialBtns[i].getAttribute("data-auth-provider") || "Google";
if (window.KurtAuth && typeof window.KurtAuth.signInWithProvider === "function") {
window.KurtAuth.signInWithProvider(provider);
}
refreshAccountBadge();
if (authModal) authModal.classList.add("hidden");
});
}
}

function bindAdminModalEvents() {
const adminModal = document.getElementById("modal-admin");
const openAdminBtn = document.getElementById("btn-open-admin");
const closeAdminBtn = document.getElementById("btn-close-admin");
const addVipBtn = document.getElementById("btn-admin-vip-add");
const removeVipBtn = document.getElementById("btn-admin-vip-remove");
const vipInput = document.getElementById("admin-vip-email-input");

if (openAdminBtn && adminModal) {
openAdminBtn.addEventListener("click", function() {
renderAdminConsole();
adminModal.classList.remove("hidden");
});
}

if (closeAdminBtn && adminModal) {
closeAdminBtn.addEventListener("click", function() {
adminModal.classList.add("hidden");
});
}

if (addVipBtn && vipInput && window.KurtAuth) {
addVipBtn.addEventListener("click", function() {
const target = vipInput.value;
if (target.trim()) {
window.KurtAuth.addVip(target);
vipInput.value = "";
renderAdminConsole();
}
});
}

if (removeVipBtn && vipInput && window.KurtAuth) {
removeVipBtn.addEventListener("click", function() {
const target = vipInput.value;
if (target.trim()) {
window.KurtAuth.removeVip(target);
vipInput.value = "";
renderAdminConsole();
}
});
}
}

function bindMediaModalEvents() {
const render3dBtn = document.getElementById("btn-render-3d-img");
const renderVidBtn = document.getElementById("btn-render-video");
const promptInput = document.getElementById("media-scene-prompt");
const canvasEl = document.getElementById("media-stage-canvas");
const videoEl = document.getElementById("media-stage-video");

if (render3dBtn) {
render3dBtn.addEventListener("click", function() {
const desc = promptInput && promptInput.value.trim() ? promptInput.value.trim() : "KURT 3D Sahne";
if (canvasEl) {
canvasEl.classList.remove("hidden");
const ctx = canvasEl.getContext("2d");
if (ctx) {
ctx.fillStyle = "#0b1220";
ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);
ctx.strokeStyle = "#4c8df6";
ctx.lineWidth = 2;
ctx.strokeRect(canvasEl.width * 0.5 - 65, canvasEl.height * 0.5 - 65, 130, 130);
ctx.strokeRect(canvasEl.width * 0.5 - 40, canvasEl.height * 0.5 - 40, 80, 80);
ctx.fillStyle = "#e8eaed";
ctx.font = "14px sans-serif";
ctx.textAlign = "center";
ctx.fillText(desc.slice(0, 48), canvasEl.width * 0.5, canvasEl.height - 20);
}
}
});
}

if (renderVidBtn && canvasEl && videoEl && typeof canvasEl.captureStream === "function") {
renderVidBtn.addEventListener("click", function() {
const desc = promptInput && promptInput.value.trim() ? promptInput.value.trim() : "KURT Video";
canvasEl.classList.remove("hidden");
const ctx = canvasEl.getContext("2d");
const stream = canvasEl.captureStream(24);
const chunks = [];
const recorder = new MediaRecorder(stream);
recorder.ondataavailable = function(ev) {
if (ev.data && ev.data.size > 0) {
chunks.push(ev.data);
}
};
recorder.onstop = function() {
videoEl.src = URL.createObjectURL(new Blob(chunks, { type: "video/webm" }));
videoEl.classList.remove("hidden");
videoEl.play().catch(function() {});
};
recorder.start();
const startTs = performance.now();
function drawLoop(nowTs) {
const elapsed = nowTs - startTs;
const progress = Math.min(1, elapsed / 3000);
if (ctx) {
ctx.fillStyle = "#0b1220";
ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);
const angle = progress * Math.PI * 2;
const ox = canvasEl.width * 0.5 + Math.cos(angle) * 45;
const oy = canvasEl.height * 0.5 + Math.sin(angle) * 45;
ctx.strokeStyle = "#4c8df6";
ctx.lineWidth = 2.5;
ctx.strokeRect(ox - 45, oy - 45, 90, 90);
ctx.fillStyle = "#e8eaed";
ctx.font = "14px sans-serif";
ctx.textAlign = "center";
ctx.fillText(desc.slice(0, 48), canvasEl.width * 0.5, canvasEl.height - 20);
}
if (progress < 1) {
requestAnimationFrame(drawLoop);
} else {
recorder.stop();
}
}
requestAnimationFrame(drawLoop);
});
}
}

function bindMathModalEvents() {
const mathBtn = document.getElementById("btn-run-math-calc");
const netBtn = document.getElementById("btn-run-net-calc");
const exprInput = document.getElementById("math-expr-input");
const correctInput = document.getElementById("math-correct-input");
const wrongInput = document.getElementById("math-wrong-input");
const baseInput = document.getElementById("math-base-input");
const coefInput = document.getElementById("math-coef-input");
const outBox = document.getElementById("math-result-box");

if (mathBtn && exprInput && outBox && window.KurtBrain) {
mathBtn.addEventListener("click", function() {
const res = window.KurtBrain.evaluateMath(exprInput.value);
if (!res) {
outBox.textContent = activeLanguage === "en" ? "Enter a valid math expression." : "Geçerli bir matematik ifadesi girin.";
return;
}
outBox.textContent = res.expression + " = " + res.result + res.approx;
});
}

if (netBtn && outBox && window.KurtBrain) {
netBtn.addEventListener("click", function() {
const c = correctInput ? correctInput.value : "0";
const w = wrongInput ? wrongInput.value : "0";
const b = baseInput && baseInput.value ? baseInput.value : "200";
const k = coefInput && coefInput.value ? coefInput.value : "3.5";
const queryStr = c + " doğru " + w + " yanlış net puan taban " + b + " katsayı " + k;
const res = window.KurtBrain.evaluateScoreSummary(queryStr);
if (!res) {
outBox.textContent = activeLanguage === "en" ? "Enter right and wrong counts." : "Doğru ve yanlış sayılarını girin.";
return;
}
outBox.textContent = "Net: " + res.netScore + " | Tahmini Puan: " + res.totalScore;
});
}
}

function bindCodeModalEvents() {
const genBtn = document.getElementById("btn-generate-code-modal");
const auditBtn = document.getElementById("btn-audit-code-modal");
const langSelect = document.getElementById("code-lang-select");
const goalInput = document.getElementById("code-goal-input");
const editorArea = document.getElementById("code-editor-area");
const auditBox = document.getElementById("code-audit-box");

if (genBtn && editorArea && window.KurtBrain) {
genBtn.addEventListener("click", function() {
const langVal = langSelect ? langSelect.value : "javascript";
const goalVal = goalInput && goalInput.value.trim() ? goalInput.value.trim() : "veri analizi";
editorArea.value = window.KurtBrain.generateCode(langVal + " " + goalVal, activeLanguage);
});
}

if (auditBtn && editorArea && auditBox) {
auditBtn.addEventListener("click", function() {
const src = String(editorArea.value || "");
const openParen = (src.match(/\(/g) || []).length;
const closeParen = (src.match(/\)/g) || []).length;
const openBrace = (src.match(/\{/g) || []).length;
const closeBrace = (src.match(/\}/g) || []).length;
const openBracket = (src.match(/\[/g) || []).length;
const closeBracket = (src.match(/\]/g) || []).length;
const lineCount = src.split(/\r?\n/).length;
const ok = openParen === closeParen && openBrace === closeBrace && openBracket === closeBracket;
auditBox.textContent = (ok ? "Yapı dengeli görünüyor." : "Parantez/blok uyuşmazlığı var.") + " | Satır: " + lineCount + " | (): " + openParen + "/" + closeParen + " | {}: " + openBrace + "/" + closeBrace + " | []: " + openBracket + "/" + closeBracket;
});
}
}

function bindQuestionModalEvents() {
const createBtn = document.getElementById("btn-create-question-modal");
const fieldSelect = document.getElementById("question-field-select");
const outBox = document.getElementById("question-output-box");

if (createBtn && outBox && window.KurtBrain) {
createBtn.addEventListener("click", function() {
const fieldVal = fieldSelect ? fieldSelect.value : "logic";
outBox.textContent = window.KurtBrain.generateQuestion(fieldVal + " soru yaz", activeLanguage);
});
}
}

function bindCadModalEvents() {
const calcBtn = document.getElementById("btn-calc-cad-modal");
const xInput = document.getElementById("cad-x-input");
const yInput = document.getElementById("cad-y-input");
const zInput = document.getElementById("cad-z-input");
const outBox = document.getElementById("cad-output-box");

if (calcBtn && outBox) {
calcBtn.addEventListener("click", function() {
const x = Number(xInput ? xInput.value : 0) || 0;
const y = Number(yInput ? yInput.value : 0) || 0;
const z = Number(zInput ? zInput.value : 0) || 0;
const volume = Number((x * y * z).toFixed(4));
const area = Number((2 * (x * y + x * z + y * z)).toFixed(4));
outBox.textContent = "Hacim: " + volume + " mm³ | Yüzey Alanı: " + area + " mm²";
});
}
}

function bindWorkspaceModalEvents() {
const addBtn = document.getElementById("btn-add-ws-task");
const exportBtn = document.getElementById("btn-export-ws-csv");
const taskInput = document.getElementById("ws-task-input");
const listBox = document.getElementById("ws-task-list");
const tasks = [];

function redrawTasks() {
if (!listBox) return;
if (tasks.length === 0) {
listBox.textContent = activeLanguage === "en" ? "No tasks added yet." : "Henüz görev eklenmedi.";
return;
}
listBox.textContent = tasks.map(function(t, idx) {
return (idx + 1) + ". " + t;
}).join("\n");
}

if (addBtn && taskInput) {
addBtn.addEventListener("click", function() {
const val = sanitizeInputText(taskInput.value);
if (val) {
tasks.push(val);
taskInput.value = "";
redrawTasks();
}
});
}

if (exportBtn) {
exportBtn.addEventListener("click", function() {
const csvRows = ["index,item"].concat(tasks.map(function(t, i) {
return (i + 1) + ",\"" + String(t).replace(/"/g, "\"\"") + "\"";
}));
const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
const url = URL.createObjectURL(blob);
const link = document.createElement("a");
link.href = url;
link.download = "kurt-workspace.csv";
link.click();
URL.revokeObjectURL(url);
});
}
}

function bindResearchModalEvents() {
const runBtn = document.getElementById("btn-run-research-modal");
const topicInput = document.getElementById("research-topic-input");
const outBox = document.getElementById("research-output-box");

if (runBtn && outBox && window.KurtBrain && typeof window.KurtBrain.buildResearchPlan === "function") {
runBtn.addEventListener("click", function() {
const topic = topicInput ? topicInput.value : "";
outBox.textContent = window.KurtBrain.buildResearchPlan(topic, activeLanguage);
});
}
}

function bindMemoryModalEvents() {
const exportBtn = document.getElementById("btn-export-memory-json");
const clearBtn = document.getElementById("btn-clear-memory-vault");
const summaryBox = document.getElementById("memory-summary-box");

function refreshMemorySummary() {
if (!summaryBox) return;
const totalMsgs = conversationList.reduce(function(sum, c) {
return sum + (Array.isArray(c.messages) ? c.messages.length : 0);
}, 0);
summaryBox.textContent = "Sohbet sayısı: " + conversationList.length + " | Toplam mesaj: " + totalMsgs + " | Dil: " + activeLanguage.toUpperCase();
}

if (exportBtn) {
exportBtn.addEventListener("click", function() {
refreshMemorySummary();
const payload = JSON.stringify({
exportedAt: new Date().toISOString(),
language: activeLanguage,
conversations: conversationList
}, null, 2);
const blob = new Blob([payload], { type: "application/json" });
const url = URL.createObjectURL(blob);
const a = document.createElement("a");
a.href = url;
a.download = "kurt-memory.json";
a.click();
URL.revokeObjectURL(url);
});
}

if (clearBtn) {
clearBtn.addEventListener("click", function() {
conversationList = [];
localStorage.removeItem(APP_STORAGE_KEY);
createNewConversation();
refreshMemorySummary();
});
}

const openMemBtn = document.getElementById("btn-open-memory-studio");
if (openMemBtn) {
openMemBtn.addEventListener("click", refreshMemorySummary);
}
}

function initKurtApp() {
runSafe(function() {
const restored = restoreConversationState();
applyLocalizedText(activeLanguage);
refreshAccountBadge();
if (!restored || !findConversationById(activeConversationId)) {
createNewConversation();
} else {
renderHistorySidebar();
renderMessageFeed();
}
bindSidebarEvents();
bindComposerEvents();
bindAuthModalEvents();
bindAdminModalEvents();
bindMediaModalEvents();
bindMathModalEvents();
bindCodeModalEvents();
bindQuestionModalEvents();
bindCadModalEvents();
bindWorkspaceModalEvents();
bindResearchModalEvents();
bindMemoryModalEvents();
});
}

document.addEventListener("DOMContentLoaded", initKurtApp);

window.KurtApp = {
init: initKurtApp,
newChat: createNewConversation,
sendPrompt: processPromptSubmission,
setLanguage: applyLocalizedText,
getLanguage: function() { return activeLanguage; },
isTemporary: function() { return temporarySession; },
toggleTemporary: toggleTemporarySessionMode,
refreshAuth: refreshAccountBadge,
refreshAdmin: renderAdminConsole,
getConversations: function() { return conversationList.slice(); },
getUiEventCount: function() { return uiEventCounter; }
};

function getAppHealthReport() {
return {
version: "7.0",
language: activeLanguage,
temporaryMode: temporarySession,
conversationCount: conversationList.length,
activeConversationId: activeConversationId,
uiEvents: uiEventCounter,
hasBrain: Boolean(window.KurtBrain),
hasAuth: Boolean(window.KurtAuth)
};
}
window.getKurtAppHealth = getAppHealthReport;

function listConversationTitles() {
const titles = [];
for (let i = 0; i < conversationList.length; i += 1) {
titles.push(String(conversationList[i].title || ""));
}
return titles;
}
window.listKurtConversationTitles = listConversationTitles;

function countTotalMessages() {
let total = 0;
for (let i = 0; i < conversationList.length; i += 1) {
const msgs = conversationList[i].messages;
if (Array.isArray(msgs)) {
total += msgs.length;
}
}
return total;
}
window.countKurtTotalMessages = countTotalMessages;

function switchActiveConversationByIndex(idx) {
const targetIdx = Math.trunc(Number(idx) || 0);
if (targetIdx < 0 || targetIdx >= conversationList.length) {
return false;
}
activeConversationId = conversationList[targetIdx].id;
renderHistorySidebar();
renderMessageFeed();
persistConversationState();
return true;
}
window.switchKurtConversationByIndex = switchActiveConversationByIndex;

function deleteConversationById(targetId) {
const cleanId = String(targetId || "");
if (!cleanId) {
return false;
}
const before = conversationList.length;
conversationList = conversationList.filter(function(item) {
return item.id !== cleanId;
});
if (conversationList.length === before) {
return false;
}
if (activeConversationId === cleanId) {
if (conversationList.length > 0) {
activeConversationId = conversationList[0].id;
} else {
createNewConversation();
return true;
}
}
renderHistorySidebar();
renderMessageFeed();
persistConversationState();
return true;
}
window.deleteKurtConversationById = deleteConversationById;

function renameConversationById(targetId, newTitle) {
const cleanId = String(targetId || "");
const cleanTitle = sanitizeInputText(newTitle).slice(0, 50);
if (!cleanId || !cleanTitle) {
return false;
}
const conv = findConversationById(cleanId);
if (!conv) {
return false;
}
conv.title = cleanTitle;
renderHistorySidebar();
persistConversationState();
return true;
}
window.renameKurtConversationById = renameConversationById;

function exportActiveConversationText() {
const conv = findConversationById(activeConversationId);
if (!conv || !Array.isArray(conv.messages)) {
return "";
}
const lines = ["Title: " + (conv.title || ""), "Created: " + (conv.createdAt || ""), ""];
for (let i = 0; i < conv.messages.length; i += 1) {
const m = conv.messages[i];
const roleLabel = m.role === "user" ? "User" : "KURT";
lines.push(roleLabel + ": " + String(m.text || ""));
}
return lines.join("\n");
}
window.exportKurtActiveConversationText = exportActiveConversationText;

function triggerQuickPrompt(promptStr) {
const clean = sanitizeInputText(promptStr);
if (!clean) {
return false;
}
processPromptSubmission(clean);
return true;
}
window.triggerKurtQuickPrompt = triggerQuickPrompt;

function getLastAssistantReply() {
const conv = findConversationById(activeConversationId);
if (!conv || !Array.isArray(conv.messages)) {
return "";
}
for (let i = conv.messages.length - 1; i >= 0; i -= 1) {
if (conv.messages[i].role === "ai") {
return String(conv.messages[i].text || "");
}
}
return "";
}
window.getKurtLastAssistantReply = getLastAssistantReply;

function getLastUserPrompt() {
const conv = findConversationById(activeConversationId);
if (!conv || !Array.isArray(conv.messages)) {
return "";
}
for (let i = conv.messages.length - 1; i >= 0; i -= 1) {
if (conv.messages[i].role === "user") {
return String(conv.messages[i].text || "");
}
}
return "";
}
window.getKurtLastUserPrompt = getLastUserPrompt;

function setSidebarCollapsedState(collapsedFlag) {
const sideEl = document.getElementById("kurt-sidebar");
if (!sideEl) {
return false;
}
sideEl.classList.toggle("collapsed", Boolean(collapsedFlag));
return true;
}
window.setKurtSidebarCollapsed = setSidebarCollapsedState;

function focusMainPromptInput() {
const ta = document.getElementById("composer-textarea");
if (ta && typeof ta.focus === "function") {
ta.focus();
return true;
}
return false;
}
window.focusKurtMainPrompt = focusMainPromptInput;

function clearCurrentConversationMessages() {
const conv = findConversationById(activeConversationId);
if (!conv) {
return false;
}
conv.messages = [];
renderMessageFeed();
persistConversationState();
return true;
}
window.clearKurtCurrentMessages = clearCurrentConversationMessages;

function countPendingAttachments() {
return pendingAttachments.length;
}
window.countKurtPendingAttachments = countPendingAttachments;

function clearPendingAttachments() {
pendingAttachments = [];
return true;
}
window.clearKurtPendingAttachments = clearPendingAttachments;

function searchConversationsByKeyword(keyword) {
const needle = sanitizeInputText(keyword).toLowerCase();
if (!needle) {
return [];
}
const hits = [];
for (let i = 0; i < conversationList.length; i += 1) {
const c = conversationList[i];
const titleMatch = String(c.title || "").toLowerCase().includes(needle);
let msgMatch = false;
if (Array.isArray(c.messages)) {
for (let j = 0; j < c.messages.length; j += 1) {
if (String(c.messages[j].text || "").toLowerCase().includes(needle)) {
msgMatch = true;
break;
}
}
}
if (titleMatch || msgMatch) {
hits.push({ id: c.id, title: c.title });
}
}
return hits;
}
window.searchKurtConversations = searchConversationsByKeyword;

function formatTimestampNow() {
return new Date().toLocaleString("tr-TR");
}
window.kurtFormatTimestampNow = formatTimestampNow;

function buildSessionMetrics() {
return {
language: activeLanguage,
temporary: temporarySession,
conversations: conversationList.length,
totalMessages: countTotalMessages(),
pendingFiles: pendingAttachments.length,
uiEvents: uiEventCounter
};
}
window.buildKurtSessionMetrics = buildSessionMetrics;

function resetAllAppState() {
temporarySession = false;
conversationList = [];
pendingAttachments = [];
localStorage.removeItem(APP_STORAGE_KEY);
const tempBtn = document.getElementById("btn-temp-chat");
const tempBanner = document.getElementById("temp-chat-banner");
if (tempBtn) tempBtn.classList.remove("active");
if (tempBanner) tempBanner.classList.add("hidden");
applyLocalizedText("tr");
createNewConversation();
return true;
}
window.resetKurtAppState = resetAllAppState;

function getSupportedAppLanguages() {
return ["tr", "en"];
}
window.getKurtSupportedLanguages = getSupportedAppLanguages;

function isEnglishModeActive() {
return activeLanguage === "en";
}
window.isKurtEnglishActive = isEnglishModeActive;

function isTurkishModeActive() {
return activeLanguage === "tr";
}
window.isKurtTurkishActive = isTurkishModeActive;

function toggleLanguageQuick() {
const next = activeLanguage === "tr" ? "en" : "tr";
applyLocalizedText(next);
return next;
}
window.toggleKurtLanguageQuick = toggleLanguageQuick;

function getConversationSummaryRows() {
const rows = [];
for (let i = 0; i < conversationList.length; i += 1) {
const c = conversationList[i];
rows.push({
index: i + 1,
id: c.id,
title: c.title,
messageCount: Array.isArray(c.messages) ? c.messages.length : 0,
createdAt: c.createdAt || ""
});
}
return rows;
}
window.getKurtConversationSummaryRows = getConversationSummaryRows;

function validatePromptLength(raw) {
const s = String(raw || "").trim();
return s.length > 0 && s.length <= MAX_MESSAGE_LEN;
}
window.validateKurtPromptLength = validatePromptLength;

function getMaxPromptLength() {
return MAX_MESSAGE_LEN;
}
window.getKurtMaxPromptLength = getMaxPromptLength;

function getAppVersionCode() {
return "7.0";
}
window.getKurtAppVersion = getAppVersionCode;
})();
