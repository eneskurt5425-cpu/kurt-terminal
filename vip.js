(function() {
const STORAGE_KEY = "kurt_ai_vip_vault_v2";
const OWNER_EMAIL = "eneskurt5425@gmail.com";

function normalizeEmail(raw) {
return String(raw || "").trim().toLowerCase();
}

function isValidEmail(raw) {
return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(raw));
}

function loadVault() {
try {
const raw = localStorage.getItem(STORAGE_KEY);
if (raw) {
const parsed = JSON.parse(raw);
const list = Array.isArray(parsed.allowedEmails)
? parsed.allowedEmails.map(normalizeEmail).filter(isValidEmail)
: [OWNER_EMAIL];
if (!list.includes(OWNER_EMAIL)) {
list.unshift(OWNER_EMAIL);
}
return {
ownerEmail: OWNER_EMAIL,
activeEmail: normalizeEmail(parsed.activeEmail || ""),
allowedEmails: Array.from(new Set(list)),
auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog.slice(-60) : []
};
}
} catch (err) {
}
return {
ownerEmail: OWNER_EMAIL,
activeEmail: "",
allowedEmails: [OWNER_EMAIL],
auditLog: []
};
}

let vault = loadVault();

function persistVault() {
try {
localStorage.setItem(STORAGE_KEY, JSON.stringify(vault));
} catch (err) {
}
}

function recordAudit(action, detail) {
vault.auditLog.push({
action: String(action || ""),
detail: String(detail || ""),
by: vault.activeEmail || "guest",
at: new Date().toISOString()
});
if (vault.auditLog.length > 80) {
vault.auditLog.shift();
}
persistVault();
}

function setActiveSessionEmail(email) {
vault.activeEmail = normalizeEmail(email);
persistVault();
return isVipAuthorized();
}

function isPrimaryOwner() {
return normalizeEmail(vault.activeEmail) === OWNER_EMAIL;
}

function isVipAuthorized() {
const current = normalizeEmail(vault.activeEmail);
if (!current) {
return false;
}
if (current === OWNER_EMAIL) {
return true;
}
return vault.allowedEmails.includes(current);
}

function isVipActive() {
return isVipAuthorized();
}

function addVipEmail(targetEmail) {
if (!isPrimaryOwner()) {
recordAudit("DENIED_ADD", targetEmail);
return "Yetkisiz işlem: VIP e-posta ekleme yalnızca " + OWNER_EMAIL + " hesabına özeldir.";
}
const clean = normalizeEmail(targetEmail);
if (!isValidEmail(clean)) {
return "Geçerli bir e-posta adresi girilmelidir.";
}
if (!vault.allowedEmails.includes(clean)) {
vault.allowedEmails.push(clean);
recordAudit("VIP_ADD", clean);
persistVault();
}
return clean + " VIP listesine eklendi. Yetkili VIP sayısı: " + vault.allowedEmails.length;
}

function removeVipEmail(targetEmail) {
if (!isPrimaryOwner()) {
recordAudit("DENIED_REMOVE", targetEmail);
return "Yetkisiz işlem: VIP e-posta çıkarma yalnızca " + OWNER_EMAIL + " hesabına özeldir.";
}
const clean = normalizeEmail(targetEmail);
if (clean === OWNER_EMAIL) {
return "Sahip hesabı (" + OWNER_EMAIL + ") VIP listesinden çıkarılamaz.";
}
const prevLen = vault.allowedEmails.length;
vault.allowedEmails = vault.allowedEmails.filter(function(item) {
return item !== clean;
});
persistVault();
if (vault.allowedEmails.length === prevLen) {
return clean + " VIP listesinde bulunamadı.";
}
recordAudit("VIP_REMOVE", clean);
return clean + " VIP listesinden çıkarıldı. Yetkili VIP sayısı: " + vault.allowedEmails.length;
}

function listVipEmails() {
if (!isVipAuthorized()) {
return "VIP listesi yalnızca yetkili VIP hesaplara açıktır.";
}
return "Yetkili VIP E-Postalar (" + vault.allowedEmails.length + "):\n" + vault.allowedEmails.join("\n");
}

function handleChatCommand(rawText) {
const text = String(rawText || "").trim();
const low = text.toLowerCase();
const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);

if ((low.includes("vip") || low.includes("vi")) && (low.includes("ekle") || low.includes("add"))) {
if (!emailMatch) {
return "Eklenecek e-posta adresini yazın. Örnek: ornek@mail.com adresini vip'e ekle";
}
return addVipEmail(emailMatch[0]);
}

if ((low.includes("vip") || low.includes("vi")) && (low.includes("çıkar") || low.includes("cikar") || low.includes("sil") || low.includes("remove"))) {
if (!emailMatch) {
return "Çıkarılacak e-posta adresini yazın. Örnek: ornek@mail.com adresini vip'ten çıkar";
}
return removeVipEmail(emailMatch[0]);
}

if (low.includes("vip list") || low.includes("vip kimler")) {
return listVipEmails();
}

return null;
}

function runDiagnostics() {
if (!isVipAuthorized()) {
return "VIP erişimi bulunmuyor.";
}
return [
"KURT AI VIP Çekirdek Tanısı",
"- Kurucu / Sahip: Enes KURT (" + OWNER_EMAIL + ")",
"- Aktif Hesap: " + (vault.activeEmail || "Belirsiz"),
"- Yetki Seviyesi: " + (isPrimaryOwner() ? "Tam Sahip Yetkisi" : "Onaylı VIP Üye"),
"- Kayıtlı VIP Sayısı: " + vault.allowedEmails.length,
"- Son Kayıt Sayısı: " + vault.auditLog.length
].join("\n");
}

window.KurtVip = {
OWNER_EMAIL: OWNER_EMAIL,
setActiveSessionEmail: setActiveSessionEmail,
setCurrentUserEmail: setActiveSessionEmail,
isPrimaryOwner: isPrimaryOwner,
isVipAuthorized: isVipAuthorized,
isVipActive: isVipActive,
addVipEmail: addVipEmail,
removeVipEmail: removeVipEmail,
listVipEmails: listVipEmails,
handleChatCommand: handleChatCommand,
handleVipChatCommand: handleChatCommand,
runDiagnostics: runDiagnostics,
getAllowedEmails: function() {
return isVipAuthorized() ? vault.allowedEmails.slice() : [];
}
};
})();
