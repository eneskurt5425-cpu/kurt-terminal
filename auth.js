(function() {
const OWNER_EMAIL = "eneskurt5425@gmail.com";
const SESSION_KEY = "kurt_auth_session_v6";
const VIP_KEY = "kurt_vip_emails_v6";
const LOGS_KEY = "kurt_auth_logs_v6";
const USERS_KEY = "kurt_registered_users_v6";
const AUDIT_KEY = "kurt_auth_audit_v6";
const MAX_LOG_ITEMS = 300;
const MAX_AUDIT_ITEMS = 300;
const MIN_PASSWORD_LEN = 6;

function safeCall(fn, fallbackVal) {
try {
return fn();
} catch (err) {
return fallbackVal;
}
}

function normalizeEmail(rawEmail) {
return String(rawEmail || "").trim().toLowerCase();
}

function normalizeText(rawText) {
return String(rawText || "").replace(/\s+/g, " ").trim();
}

function isValidEmail(rawEmail) {
const cleaned = normalizeEmail(rawEmail);
if (!cleaned || cleaned.length > 160) {
return false;
}
if (cleaned.includes("..")) {
return false;
}
return /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(cleaned);
}

function checkPasswordStrength(rawPassword) {
const pw = String(rawPassword || "");
const trimmed = pw.trim();
if (trimmed.length < MIN_PASSWORD_LEN) {
return {
ok: false,
score: 0,
reason: "Şifre en az 6 karakter olmalıdır."
};
}
let score = 1;
if (trimmed.length >= 8) score += 1;
if (/[A-Z]/.test(trimmed)) score += 1;
if (/[0-9]/.test(trimmed)) score += 1;
if (/[^a-zA-Z0-9]/.test(trimmed)) score += 1;
return {
ok: true,
score: score,
reason: ""
};
}

function readJson(storageKey, fallbackVal) {
return safeCall(function() {
const raw = localStorage.getItem(storageKey);
if (!raw) {
return fallbackVal;
}
const parsed = JSON.parse(raw);
return parsed !== null && parsed !== undefined ? parsed : fallbackVal;
}, fallbackVal);
}

function writeJson(storageKey, dataValue) {
return safeCall(function() {
localStorage.setItem(storageKey, JSON.stringify(dataValue));
return true;
}, false);
}

let currentSession = readJson(SESSION_KEY, {
email: "",
provider: "",
signedInAt: ""
});

let vipAllowList = readJson(VIP_KEY, [OWNER_EMAIL]);
if (!Array.isArray(vipAllowList) || vipAllowList.length === 0) {
vipAllowList = [OWNER_EMAIL];
}
if (!vipAllowList.includes(OWNER_EMAIL)) {
vipAllowList.unshift(OWNER_EMAIL);
}

let registeredUsers = readJson(USERS_KEY, []);
if (!Array.isArray(registeredUsers)) {
registeredUsers = [];
}

function appendAuditEvent(eventType, detailText) {
const auditList = readJson(AUDIT_KEY, []);
auditList.push({
event: normalizeText(eventType) || "auth_event",
detail: normalizeText(detailText) || "",
actor: normalizeEmail(currentSession.email) || currentSession.provider || "guest",
timestamp: new Date().toLocaleString("tr-TR")
});
if (auditList.length > MAX_AUDIT_ITEMS) {
auditList.shift();
}
writeJson(AUDIT_KEY, auditList);
}

function upsertUserRecord(emailAddress, authProvider) {
const cleanMail = normalizeEmail(emailAddress);
const prov = normalizeText(authProvider) || "email";
const nowLabel = new Date().toLocaleString("tr-TR");
if (!cleanMail) {
return;
}
let found = false;
for (let i = 0; i < registeredUsers.length; i += 1) {
if (normalizeEmail(registeredUsers[i].email) === cleanMail) {
registeredUsers[i].provider = prov;
registeredUsers[i].lastSeen = nowLabel;
registeredUsers[i].visits = (Number(registeredUsers[i].visits) || 1) + 1;
found = true;
break;
}
}
if (!found) {
registeredUsers.push({
email: cleanMail,
provider: prov,
firstSeen: nowLabel,
lastSeen: nowLabel,
visits: 1
});
}
if (registeredUsers.length > 250) {
registeredUsers.shift();
}
writeJson(USERS_KEY, registeredUsers);
}

function signInWithEmail(emailInput, passwordInput) {
const cleanEmail = normalizeEmail(emailInput);
if (!isValidEmail(cleanEmail)) {
appendAuditEvent("email_login_rejected", "Invalid email format attempted");
return {
ok: false,
error: "Lütfen geçerli bir e-posta adresi girin (ör. kullanici@gmail.com)."
};
}
const pwCheck = checkPasswordStrength(passwordInput);
if (!pwCheck.ok) {
appendAuditEvent("password_login_rejected", "Weak or short password for " + cleanEmail);
return {
ok: false,
error: pwCheck.reason
};
}
currentSession = {
email: cleanEmail,
provider: "email",
signedInAt: new Date().toLocaleString("tr-TR")
};
writeJson(SESSION_KEY, currentSession);
upsertUserRecord(cleanEmail, "email");
appendAuditEvent("email_login_success", "Signed in via email: " + cleanEmail);
return {
ok: true,
session: getSession()
};
}

function signInWithProvider(providerName) {
const cleanProvider = normalizeText(providerName) || "Google";
currentSession = {
email: "",
provider: cleanProvider,
signedInAt: new Date().toLocaleString("tr-TR")
};
writeJson(SESSION_KEY, currentSession);
appendAuditEvent("social_login", "Signed in via provider: " + cleanProvider);
return {
ok: true,
session: getSession()
};
}

function signOutSession() {
const prevEmail = normalizeEmail(currentSession.email);
currentSession = {
email: "",
provider: "",
signedInAt: ""
};
writeJson(SESSION_KEY, currentSession);
appendAuditEvent("sign_out", prevEmail || "guest");
return getSession();
}

function getSession() {
return {
email: normalizeEmail(currentSession.email),
provider: normalizeText(currentSession.provider),
signedInAt: normalizeText(currentSession.signedInAt)
};
}

function getActiveDisplayLabel() {
const sess = getSession();
if (sess.email) {
return sess.email;
}
if (sess.provider) {
return sess.provider;
}
return "";
}

function isOwner() {
return normalizeEmail(currentSession.email) === OWNER_EMAIL;
}

function isVip() {
const email = normalizeEmail(currentSession.email);
if (!email) {
return false;
}
if (email === OWNER_EMAIL) {
return true;
}
for (let i = 0; i < vipAllowList.length; i += 1) {
if (normalizeEmail(vipAllowList[i]) === email) {
return true;
}
}
return false;
}

function isEmailVip(targetEmail) {
const clean = normalizeEmail(targetEmail);
if (!clean) {
return false;
}
if (clean === OWNER_EMAIL) {
return true;
}
for (let i = 0; i < vipAllowList.length; i += 1) {
if (normalizeEmail(vipAllowList[i]) === clean) {
return true;
}
}
return false;
}

function addVip(targetEmail) {
if (!isOwner()) {
return "Bu işlem yalnızca kurucu hesaba özeldir.";
}
const cleanTarget = normalizeEmail(targetEmail);
if (!isValidEmail(cleanTarget)) {
return "Lütfen geçerli bir e-posta adresi girin.";
}
if (!isEmailVip(cleanTarget)) {
vipAllowList.push(cleanTarget);
writeJson(VIP_KEY, vipAllowList);
appendAuditEvent("vip_added", cleanTarget);
}
return cleanTarget + " VIP listesine eklendi.";
}

function removeVip(targetEmail) {
if (!isOwner()) {
return "Bu işlem yalnızca kurucu hesaba özeldir.";
}
const cleanTarget = normalizeEmail(targetEmail);
if (cleanTarget === OWNER_EMAIL) {
return "Kurucu hesap VIP listesinden çıkarılamaz.";
}
const beforeCount = vipAllowList.length;
vipAllowList = vipAllowList.filter(function(item) {
return normalizeEmail(item) !== cleanTarget;
});
if (vipAllowList.length !== beforeCount) {
writeJson(VIP_KEY, vipAllowList);
appendAuditEvent("vip_removed", cleanTarget);
}
return cleanTarget + " VIP listesinden çıkarıldı.";
}

function getVipList() {
if (!isOwner()) {
return [];
}
return vipAllowList.slice();
}

function clearNonOwnerVipList() {
if (!isOwner()) {
return "Bu işlem yalnızca kurucu hesaba özeldir.";
}
vipAllowList = [OWNER_EMAIL];
writeJson(VIP_KEY, vipAllowList);
appendAuditEvent("vip_reset", OWNER_EMAIL);
return "Diğer VIP kayıtları temizlendi.";
}

function logMessage(userLabel, promptText, replyText, isTemp) {
if (isTemp) {
return false;
}
const cleanPrompt = normalizeText(promptText);
const cleanReply = normalizeText(replyText);
if (!cleanPrompt && !cleanReply) {
return false;
}
const who = normalizeText(userLabel) || getActiveDisplayLabel() || "Misafir";
const logs = readJson(LOGS_KEY, []);
logs.push({
id: "log_" + Date.now() + "_" + Math.floor(Math.random() * 10000),
user: who,
prompt: cleanPrompt,
reply: cleanReply.slice(0, 400),
time: new Date().toLocaleString("tr-TR")
});
if (logs.length > MAX_LOG_ITEMS) {
logs.shift();
}
return writeJson(LOGS_KEY, logs);
}

function getLogs() {
if (!isOwner()) {
return [];
}
const logs = readJson(LOGS_KEY, []);
return Array.isArray(logs) ? logs.slice() : [];
}

function getRegisteredUsers() {
if (!isOwner()) {
return [];
}
return registeredUsers.slice();
}

function getAuditTrail() {
if (!isOwner()) {
return [];
}
const trail = readJson(AUDIT_KEY, []);
return Array.isArray(trail) ? trail.slice() : [];
}

function clearLogs() {
if (!isOwner()) {
return "Bu işlem yalnızca kurucu hesaba özeldir.";
}
writeJson(LOGS_KEY, []);
appendAuditEvent("logs_cleared", "Admin cleared conversation logs");
return "Sohbet kayıtları temizlendi.";
}

function filterLogsByUser(searchTerm) {
if (!isOwner()) {
return [];
}
const needle = normalizeText(searchTerm).toLowerCase();
const allLogs = getLogs();
if (!needle) {
return allLogs;
}
return allLogs.filter(function(entry) {
const u = String(entry.user || "").toLowerCase();
const p = String(entry.prompt || "").toLowerCase();
const r = String(entry.reply || "").toLowerCase();
return u.includes(needle) || p.includes(needle) || r.includes(needle);
});
}

function buildAdminReportText() {
if (!isOwner()) {
return "";
}
const users = getRegisteredUsers();
const logs = getLogs();
const vips = getVipList();
const lines = [];
lines.push("VIP Sayısı: " + vips.length);
lines.push("Kayıtlı Kullanıcı Sayısı: " + users.length);
lines.push("Toplam Kayıtlı Mesaj: " + logs.length);
if (users.length > 0) {
lines.push("");
lines.push("--- Kullananlar ---");
for (let i = 0; i < users.length; i += 1) {
const u = users[i];
lines.push((i + 1) + ". " + u.email + " | Yöntem: " + u.provider + " | Son görülme: " + u.lastSeen);
}
}
if (logs.length > 0) {
lines.push("");
lines.push("--- Yazışma Kayıtları ---");
for (let j = 0; j < logs.length; j += 1) {
const item = logs[j];
lines.push("[" + item.time + "] " + item.user + " -> " + item.prompt);
lines.push("Yanıt: " + item.reply);
}
}
return lines.join("\n");
}

function buildAuthDiagnostic() {
const sess = getSession();
return {
signedIn: Boolean(sess.email || sess.provider),
hasEmail: Boolean(sess.email),
provider: sess.provider || "none",
isOwner: isOwner(),
isVip: isVip(),
vipCount: isOwner() ? getVipList().length : 0,
logCount: isOwner() ? getLogs().length : 0
};
}

function maskEmailAddress(rawEmail) {
const clean = normalizeEmail(rawEmail);
const parts = clean.split("@");
if (parts.length !== 2) {
return "***";
}
const namePart = parts[0];
const domainPart = parts[1];
const visiblePrefix = namePart.slice(0, Math.min(2, namePart.length));
return visiblePrefix + "***@" + domainPart;
}

function isProviderSupported(providerName) {
const supported = ["email", "google", "instagram", "facebook", "tiktok"];
return supported.includes(normalizeText(providerName).toLowerCase());
}

function getSessionDurationHint() {
const sess = getSession();
if (!sess.signedInAt) {
return "Aktif oturum zamanı kaydı yok.";
}
return "Oturum başlangıcı: " + sess.signedInAt;
}

function exportAdminSnapshotJson() {
if (!isOwner()) {
return "";
}
const snapshot = {
exportedAt: new Date().toISOString(),
owner: OWNER_EMAIL,
vipList: getVipList(),
users: getRegisteredUsers(),
logs: getLogs(),
audit: getAuditTrail()
};
return JSON.stringify(snapshot, null, 2);
}

function validateLoginPayload(emailVal, passVal) {
const mailOk = isValidEmail(emailVal);
const passOk = checkPasswordStrength(passVal).ok;
if (!mailOk) {
return {
valid: false,
message: "Geçerli bir e-posta adresi girin."
};
}
if (!passOk) {
return {
valid: false,
message: "Şifre en az 6 karakter olmalıdır."
};
}
return {
valid: true,
message: "Geçerli giriş bilgileri."
};
}

function createAuthController() {
return {
ownerEmail: OWNER_EMAIL,
signInWithEmail: signInWithEmail,
signInWithProvider: signInWithProvider,
loginEmail: signInWithEmail,
loginSocial: signInWithProvider,
signOutSession: signOutSession,
getSession: getSession,
getActiveDisplayLabel: getActiveDisplayLabel,
isOwner: isOwner,
isVip: isVip,
isEmailVip: isEmailVip,
addVip: addVip,
removeVip: removeVip,
getVipList: getVipList,
clearNonOwnerVipList: clearNonOwnerVipList,
logMessage: logMessage,
getLogs: getLogs,
getRegisteredUsers: getRegisteredUsers,
getAuditTrail: getAuditTrail,
clearLogs: clearLogs,
filterLogsByUser: filterLogsByUser,
buildAdminReportText: buildAdminReportText,
buildAuthDiagnostic: buildAuthDiagnostic,
maskEmailAddress: maskEmailAddress,
isProviderSupported: isProviderSupported,
getSessionDurationHint: getSessionDurationHint,
exportAdminSnapshotJson: exportAdminSnapshotJson,
validateLoginPayload: validateLoginPayload
};
}

const authInstance = createAuthController();
window.KurtAuth = authInstance;
window.KurtAuthMeta = {
ownerEmail: OWNER_EMAIL,
version: "6.0",
loadedAt: new Date().toISOString()
};
function verifyKurtAuth() {
const badCheck = signInWithEmail("ebe", "123");
const ownerCheck = signInWithEmail(OWNER_EMAIL, "123456");
const ownerFlag = isOwner();
const vipFlag = isVip();
signOutSession();
return Boolean(badCheck && badCheck.ok === false && ownerCheck && ownerCheck.ok === true && ownerFlag && vipFlag);
}
window.verifyKurtAuth = verifyKurtAuth;
})();
