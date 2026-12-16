(function() {
const VIP_STATE_KEY = "kurt_ai_vip_state_v1";
const PRIMARY_OWNER_EMAIL = "eneskurt5425@gmail.com";

let vipState = loadState();

function normalizeEmail(addr) {
return String(addr || "").trim().toLowerCase();
}

function isValidEmail(addr) {
return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(addr));
}

function loadState() {
try {
const raw = localStorage.getItem(VIP_STATE_KEY);
if (raw) {
const parsed = JSON.parse(raw);
const list = Array.isArray(parsed.vipEmails) ? parsed.vipEmails.map(normalizeEmail).filter(Boolean) : [PRIMARY_OWNER_EMAIL];
if (!list.includes(PRIMARY_OWNER_EMAIL)) {
list.unshift(PRIMARY_OWNER_EMAIL);
}
return {
vipActive: Boolean(parsed.vipActive),
vipEmails: list,
currentUserEmail: normalizeEmail(parsed.currentUserEmail || "")
};
}
} catch (err) {
}
return {
vipActive: false,
vipEmails: [PRIMARY_OWNER_EMAIL],
currentUserEmail: ""
};
}

function saveState() {
try {
localStorage.setItem(VIP_STATE_KEY, JSON.stringify(vipState));
} catch (err) {
}
}

function setCurrentUserEmail(email) {
vipState.currentUserEmail = normalizeEmail(email);
if (vipState.currentUserEmail === PRIMARY_OWNER_EMAIL) {
vipState.vipActive = true;
} else if (vipState.vipEmails.includes(vipState.currentUserEmail)) {
vipState.vipActive = true;
}
saveState();
}

function isPrimaryOwner() {
return normalizeEmail(vipState.currentUserEmail) === PRIMARY_OWNER_EMAIL;
}

function isVipActive() {
if (isPrimaryOwner()) {
return true;
}
if (vipState.currentUserEmail && vipState.vipEmails.includes(vipState.currentUserEmail)) {
return true;
}
return Boolean(vipState.vipActive);
}

function activateStandardVip() {
vipState.vipActive = true;
saveState();
return "VIP modu aktif edildi.";
}

function addVipEmail(targetEmail) {
if (!isPrimaryOwner()) {
return "Bu komut yalnızca " + PRIMARY_OWNER_EMAIL + " e-postasına özeldir.";
}
const clean = normalizeEmail(targetEmail);
if (!isValidEmail(clean)) {
return "Geçerli bir e-posta adresi girin.";
}
if (!vipState.vipEmails.includes(clean)) {
vipState.vipEmails.push(clean);
saveState();
}
return clean + " VIP listesine eklendi. Toplam VIP e-posta sayısı: " + vipState.vipEmails.length;
}

function removeVipEmail(targetEmail) {
if (!isPrimaryOwner()) {
return "Bu komut yalnızca " + PRIMARY_OWNER_EMAIL + " e-postasına özeldir.";
}
const clean = normalizeEmail(targetEmail);
if (clean === PRIMARY_OWNER_EMAIL) {
return "Ana kurucu e-postası (" + PRIMARY_OWNER_EMAIL + ") VIP listesinden çıkarılamaz.";
}
const beforeLen = vipState.vipEmails.length;
vipState.vipEmails = vipState.vipEmails.filter(function(item) {
return item !== clean;
});
saveState();
if (vipState.vipEmails.length === beforeLen) {
return clean + " VIP listesinde bulunamadı.";
}
return clean + " VIP listesinden çıkarıldı. Toplam VIP e-posta sayısı: " + vipState.vipEmails.length;
}

function handleVipChatCommand(rawText) {
const text = String(rawText || "").trim();
const low = text.toLowerCase();
const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);

if (low.includes("vip") && (low.includes("ekle") || low.includes("add"))) {
if (!emailMatch) {
return "Eklenecek e-posta adresini yazın. Örnek: ornek@mail.com adresini vip'e ekle";
}
return addVipEmail(emailMatch[0]);
}

if (low.includes("vip") && (low.includes("çıkar") || low.includes("cikar") || low.includes("sil") || low.includes("remove"))) {
if (!emailMatch) {
return "Çıkarılacak e-posta adresini yazın. Örnek: ornek@mail.com adresini vip'ten çıkar";
}
return removeVipEmail(emailMatch[0]);
}

if (low === "vip aç" || low === "vip ac" || low === "vip mod") {
activateStandardVip();
return "VIP modu etkinleştirildi.";
}

return null;
}

function runDiagnostics() {
return [
"KURT AI Çekirdek Tanısı",
"- Durum: Çökmez Güvenli Mod Aktif",
"- Sahip Yetkisi: " + (isPrimaryOwner() ? "Doğrulandı (" + PRIMARY_OWNER_EMAIL + ")" : "Standart/Misafir"),
"- Kayıtlı VIP E-Posta Sayısı: " + vipState.vipEmails.length,
"- Aktif Modüller: Brain, Media (2D/3D/Video), LGS Puan, Hafıza, Bağlayıcılar, Ses ve Ekran"
].join("\n");
}

window.KurtVip = {
setCurrentUserEmail: setCurrentUserEmail,
isPrimaryOwner: isPrimaryOwner,
isVipActive: isVipActive,
activateStandardVip: activateStandardVip,
addVipEmail: addVipEmail,
removeVipEmail: removeVipEmail,
handleVipChatCommand: handleVipChatCommand,
runDiagnostics: runDiagnostics,
getVipEmails: function() {
return vipState.vipEmails.slice();
}
};
})();
