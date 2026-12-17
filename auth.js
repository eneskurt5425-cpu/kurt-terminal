(function() {
const OWNER_EMAIL = "eneskurt5425@gmail.com";
const SESSION_KEY = "kurt_auth_session_v14";
const VIP_KEY = "kurt_vip_emails_v14";
const LOGS_KEY = "kurt_auth_logs_v14";
const USERS_KEY = "kurt_registered_users_v14";
const AUDIT_KEY = "kurt_auth_audit_v14";
const FAILED_ATTEMPTS_KEY = "kurt_auth_failed_attempts_v14";
const MAX_LOG_ITEMS = 500;
const MAX_AUDIT_ITEMS = 500;
const MAX_USERS_STORED = 400;
const MIN_PASSWORD_LEN = 6;
const MAX_EMAIL_LEN = 180;
const MAX_FAILED_ATTEMPTS = 8;

function runSafe(fn, fallbackVal) {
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
return String(rawText || "").replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
}

function clampAuthNum(val, minVal, maxVal, fallbackVal) {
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

function isValidEmail(rawEmail) {
const cleaned = normalizeEmail(rawEmail);
if (!cleaned || cleaned.length > MAX_EMAIL_LEN) {
return false;
}
if (cleaned.includes("..") || cleaned.startsWith(".") || cleaned.endsWith(".")) {
return false;
}
return /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(cleaned);
}

function evaluatePasswordRules(rawPassword) {
const pw = String(rawPassword || "");
const trimmed = pw.trim();
if (trimmed.length < MIN_PASSWORD_LEN) {
return {
ok: false,
score: 0,
level: "weak",
reason: "Şifre en az 6 karakter olmalıdır."
};
}
let score = 1;
if (trimmed.length >= 8) score += 1;
if (trimmed.length >= 12) score += 1;
if (/[A-ZÇĞİÖŞÜ]/.test(trimmed) && /[a-zçğıöşü]/.test(trimmed)) score += 1;
if (/[0-9]/.test(trimmed)) score += 1;
if (/[^a-zA-Z0-9çğıöşüÇĞİÖŞÜ]/.test(trimmed)) score += 1;

let level = "medium";
if (score >= 5) level = "strong";
else if (score <= 2) level = "basic";

return {
ok: true,
score: score,
level: level,
reason: ""
};
}

function readStorageJson(storageKey, fallbackVal) {
return runSafe(function() {
const raw = localStorage.getItem(storageKey);
if (!raw) {
return fallbackVal;
}
const parsed = JSON.parse(raw);
return parsed !== null && parsed !== undefined ? parsed : fallbackVal;
}, fallbackVal);
}

function writeStorageJson(storageKey, dataValue) {
return runSafe(function() {
localStorage.setItem(storageKey, JSON.stringify(dataValue));
return true;
}, false);
}

let currentSession = readStorageJson(SESSION_KEY, {
email: "",
provider: "",
signedInAt: "",
sessionToken: ""
});

let vipAllowList = readStorageJson(VIP_KEY, [OWNER_EMAIL]);
if (!Array.isArray(vipAllowList) || vipAllowList.length === 0) {
vipAllowList = [OWNER_EMAIL];
}
if (!vipAllowList.includes(OWNER_EMAIL)) {
vipAllowList.unshift(OWNER_EMAIL);
}

let registeredUsers = readStorageJson(USERS_KEY, []);
if (!Array.isArray(registeredUsers)) {
registeredUsers = [];
}

let failedAttemptsMap = readStorageJson(FAILED_ATTEMPTS_KEY, {});
if (!failedAttemptsMap || typeof failedAttemptsMap !== "object") {
failedAttemptsMap = {};
}

function generateSessionTag() {
const randPart = Math.random().toString(36).slice(2, 10);
return "sess_" + Date.now().toString(36) + "_" + randPart;
}

function appendAuditRecord(eventType, detailText) {
const auditList = readStorageJson(AUDIT_KEY, []);
auditList.push({
id: "aud_" + Date.now() + "_" + Math.floor(Math.random() * 10000),
event: normalizeText(eventType) || "auth_event",
detail: normalizeText(detailText) || "",
actor: normalizeEmail(currentSession.email) || normalizeText(currentSession.provider) || "guest",
timestamp: new Date().toLocaleString("tr-TR")
});
if (auditList.length > MAX_AUDIT_ITEMS) {
auditList.shift();
}
writeStorageJson(AUDIT_KEY, auditList);
}

function recordFailedAttempt(identifierKey) {
const key = normalizeEmail(identifierKey) || "guest";
const prev = Number(failedAttemptsMap[key]) || 0;
failedAttemptsMap[key] = prev + 1;
writeStorageJson(FAILED_ATTEMPTS_KEY, failedAttemptsMap);
return failedAttemptsMap[key];
}

function clearFailedAttempts(identifierKey) {
const key = normalizeEmail(identifierKey) || "guest";
if (failedAttemptsMap[key] !== undefined) {
delete failedAttemptsMap[key];
writeStorageJson(FAILED_ATTEMPTS_KEY, failedAttemptsMap);
}
}

function getFailedAttemptCount(identifierKey) {
const key = normalizeEmail(identifierKey) || "guest";
return Number(failedAttemptsMap[key]) || 0;
}

function upsertUserProfile(emailAddress, authProvider) {
const cleanMail = normalizeEmail(emailAddress);
const prov = normalizeText(authProvider) || "email";
const nowLabel = new Date().toLocaleString("tr-TR");
if (!cleanMail) {
return;
}
let matched = false;
for (let i = 0; i < registeredUsers.length; i += 1) {
if (normalizeEmail(registeredUsers[i].email) === cleanMail) {
registeredUsers[i].provider = prov;
registeredUsers[i].lastSeen = nowLabel;
registeredUsers[i].visits = (Number(registeredUsers[i].visits) || 1) + 1;
matched = true;
break;
}
}
if (!matched) {
registeredUsers.push({
email: cleanMail,
provider: prov,
firstSeen: nowLabel,
lastSeen: nowLabel,
visits: 1
});
}
if (registeredUsers.length > MAX_USERS_STORED) {
registeredUsers.shift();
}
writeStorageJson(USERS_KEY, registeredUsers);
}

function signInWithEmail(emailInput, passwordInput) {
const cleanEmail = normalizeEmail(emailInput);
if (!isValidEmail(cleanEmail)) {
const failCount = recordFailedAttempt(cleanEmail || "invalid_email");
appendAuditRecord("email_login_rejected", "Invalid email format (#" + failCount + ")");
return {
ok: false,
error: "Lütfen geçerli bir e-posta adresi girin (ör. kullanici@gmail.com)."
};
}
const pwCheck = evaluatePasswordRules(passwordInput);
if (!pwCheck.ok) {
const failCount = recordFailedAttempt(cleanEmail);
appendAuditRecord("password_login_rejected", "Password rule failed for " + cleanEmail + " (#" + failCount + ")");
return {
ok: false,
error: pwCheck.reason
};
}

clearFailedAttempts(cleanEmail);
currentSession = {
email: cleanEmail,
provider: "email",
signedInAt: new Date().toLocaleString("tr-TR"),
sessionToken: generateSessionTag()
};
writeStorageJson(SESSION_KEY, currentSession);
upsertUserProfile(cleanEmail, "email");
appendAuditRecord("email_login_success", "Signed in via email: " + cleanEmail);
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
signedInAt: new Date().toLocaleString("tr-TR"),
sessionToken: generateSessionTag()
};
writeStorageJson(SESSION_KEY, currentSession);
appendAuditRecord("social_login", "Signed in via provider: " + cleanProvider);
return {
ok: true,
session: getSession()
};
}

function signOutSession() {
const prevEmail = normalizeEmail(currentSession.email);
const prevProvider = normalizeText(currentSession.provider);
currentSession = {
email: "",
provider: "",
signedInAt: "",
sessionToken: ""
};
writeStorageJson(SESSION_KEY, currentSession);
appendAuditRecord("sign_out", prevEmail || prevProvider || "guest");
return getSession();
}

function getSession() {
return {
email: normalizeEmail(currentSession.email),
provider: normalizeText(currentSession.provider),
signedInAt: normalizeText(currentSession.signedInAt),
sessionToken: normalizeText(currentSession.sessionToken)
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
writeStorageJson(VIP_KEY, vipAllowList);
appendAuditRecord("vip_added", cleanTarget);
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
writeStorageJson(VIP_KEY, vipAllowList);
appendAuditRecord("vip_removed", cleanTarget);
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
writeStorageJson(VIP_KEY, vipAllowList);
appendAuditRecord("vip_reset", OWNER_EMAIL);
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
const logs = readStorageJson(LOGS_KEY, []);
logs.push({
id: "log_" + Date.now() + "_" + Math.floor(Math.random() * 10000),
user: who,
prompt: cleanPrompt,
reply: cleanReply.slice(0, 600),
time: new Date().toLocaleString("tr-TR")
});
if (logs.length > MAX_LOG_ITEMS) {
logs.shift();
}
return writeStorageJson(LOGS_KEY, logs);
}

function getLogs() {
if (!isOwner()) {
return [];
}
const logs = readStorageJson(LOGS_KEY, []);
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
const trail = readStorageJson(AUDIT_KEY, []);
return Array.isArray(trail) ? trail.slice() : [];
}

function clearLogs() {
if (!isOwner()) {
return "Bu işlem yalnızca kurucu hesaba özeldir.";
}
writeStorageJson(LOGS_KEY, []);
appendAuditRecord("logs_cleared", "Owner cleared conversation logs");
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
lines.push((i + 1) + ". " + u.email + " | Yöntem: " + u.provider + " | Ziyaret: " + (u.visits || 1) + " | Son görülme: " + u.lastSeen);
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
logCount: isOwner() ? getLogs().length : 0,
userCount: isOwner() ? getRegisteredUsers().length : 0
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
const passCheck = evaluatePasswordRules(passVal);
if (!mailOk) {
return {
valid: false,
message: "Geçerli bir e-posta adresi girin."
};
}
if (!passCheck.ok) {
return {
valid: false,
message: passCheck.reason
};
}
return {
valid: true,
message: "Geçerli giriş bilgileri."
};
}

function syncAdminUiVisibility() {
runSafe(function() {
const adminBtn = document.getElementById("btn-open-admin");
const adminModal = document.getElementById("modal-admin");
const ownerFlag = isOwner();
if (adminBtn) {
adminBtn.classList.toggle("hidden", !ownerFlag);
}
if (!ownerFlag && adminModal) {
adminModal.classList.add("hidden");
}
});
}

function refreshAdminPanelDom() {
runSafe(function() {
if (!isOwner()) {
return;
}
const vipListEl = document.getElementById("admin-vip-list");
const logsListEl = document.getElementById("admin-logs-list");
if (vipListEl) {
const vips = getVipList();
vipListEl.textContent = vips.length > 0 ? vips.join("\n") : "-";
}
if (logsListEl) {
const logs = getLogs();
if (logs.length === 0) {
logsListEl.textContent = "Henüz kayıt yok.";
} else {
const lines = logs.map(function(entry, idx) {
return (idx + 1) + ". [" + (entry.time || "") + "] " + (entry.user || "Misafir") + "\nSoru: " + (entry.prompt || "") + "\nYanıt: " + (entry.reply || "");
});
logsListEl.textContent = lines.join("\n\n");
}
}
});
}

function bindAuthAndAdminDom() {
runSafe(function() {
const authModal = document.getElementById("modal-auth");
const openAuthBtn = document.getElementById("btn-open-auth");
const closeAuthBtn = document.getElementById("btn-close-auth");
const submitAuthBtn = document.getElementById("btn-submit-auth");
const emailInput = document.getElementById("auth-email-field");
const passInput = document.getElementById("auth-password-field");
const alertBox = document.getElementById("auth-alert");

const adminModal = document.getElementById("modal-admin");
const openAdminBtn = document.getElementById("btn-open-admin");
const closeAdminBtn = document.getElementById("btn-close-admin");
const addVipBtn = document.getElementById("btn-admin-vip-add");
const removeVipBtn = document.getElementById("btn-admin-vip-remove");
const vipInput = document.getElementById("admin-vip-email-input");

if (openAuthBtn && authModal) {
openAuthBtn.addEventListener("click", function() {
if (alertBox) alertBox.classList.add("hidden");
authModal.classList.remove("hidden");
if (emailInput) emailInput.focus();
});
}

if (closeAuthBtn && authModal) {
closeAuthBtn.addEventListener("click", function() {
authModal.classList.add("hidden");
});
}

if (submitAuthBtn) {
submitAuthBtn.addEventListener("click", function() {
const mVal = emailInput ? emailInput.value : "";
const pVal = passInput ? passInput.value : "";
const res = signInWithEmail(mVal, pVal);
if (!res.ok) {
if (alertBox) {
alertBox.textContent = res.error;
alertBox.classList.remove("hidden");
}
return;
}
if (alertBox) alertBox.classList.add("hidden");
if (emailInput) emailInput.value = "";
if (passInput) passInput.value = "";
syncAdminUiVisibility();
refreshAdminPanelDom();
if (authModal) authModal.classList.add("hidden");
if (window.KurtApp && typeof window.KurtApp.refreshAuth === "function") {
window.KurtApp.refreshAuth();
}
});
}

const socialButtons = document.querySelectorAll(".kurt-btn-social");
for (let i = 0; i < socialButtons.length; i += 1) {
socialButtons[i].addEventListener("click", function() {
const prov = socialButtons[i].getAttribute("data-auth-provider") || "Google";
signInWithProvider(prov);
syncAdminUiVisibility();
if (authModal) authModal.classList.add("hidden");
if (window.KurtApp && typeof window.KurtApp.refreshAuth === "function") {
window.KurtApp.refreshAuth();
}
});
}

if (openAdminBtn && adminModal) {
openAdminBtn.addEventListener("click", function() {
if (!isOwner()) {
return;
}
refreshAdminPanelDom();
adminModal.classList.remove("hidden");
});
}

if (closeAdminBtn && adminModal) {
closeAdminBtn.addEventListener("click", function() {
adminModal.classList.add("hidden");
});
}

if (addVipBtn && vipInput) {
addVipBtn.addEventListener("click", function() {
if (!isOwner()) return;
const val = vipInput.value;
if (val.trim()) {
addVip(val);
vipInput.value = "";
refreshAdminPanelDom();
}
});
}

if (removeVipBtn && vipInput) {
removeVipBtn.addEventListener("click", function() {
if (!isOwner()) return;
const val = vipInput.value;
if (val.trim()) {
removeVip(val);
vipInput.value = "";
refreshAdminPanelDom();
}
});
}

syncAdminUiVisibility();
refreshAdminPanelDom();
});
}

function initAuthModule() {
if (document.readyState === "loading") {
document.addEventListener("DOMContentLoaded", bindAuthAndAdminDom);
} else {
bindAuthAndAdminDom();
}
}

initAuthModule();

function createAuthController() {
return {
ownerEmail: OWNER_EMAIL,
signInWithEmail: signInWithEmail,
signInWithProvider: signInWithProvider,
loginEmail: signInWithEmail,
loginSocial: signInWithProvider,
signOutSession: signOutSession,
signOut: signOutSession,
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
validateLoginPayload: validateLoginPayload,
evaluatePasswordRules: evaluatePasswordRules,
getFailedAttemptCount: getFailedAttemptCount,
refreshAdminPanel: refreshAdminPanelDom
};
}

const authInstance = createAuthController();
window.KurtAuth = authInstance;
window.KurtAuthMeta = {
ownerEmail: OWNER_EMAIL,
version: "14.0",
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
function getOwnerEmailConstant() {
return OWNER_EMAIL;
}
window.getKurtOwnerEmail = getOwnerEmailConstant;
function getMaxFailedAttemptsLimit() {
return MAX_FAILED_ATTEMPTS;
}
window.getKurtMaxFailedAttempts = getMaxFailedAttemptsLimit;
function isCurrentUserSignedIn() {
const s = getSession();
return Boolean(s.email || s.provider);
}
window.isKurtUserSignedIn = isCurrentUserSignedIn;
function getCurrentSessionProvider() {
const s = getSession();
return s.provider || (s.email ? "email" : "none");
}
window.getKurtSessionProvider = getCurrentSessionProvider;
function getCurrentSessionToken() {
const s = getSession();
return s.sessionToken || "";
}
window.getKurtSessionToken = getCurrentSessionToken;
function countVipMembers() {
return isOwner() ? vipAllowList.length : 0;
}
window.countKurtVipMembers = countVipMembers;
function countRegisteredUsersSafe() {
return isOwner() ? registeredUsers.length : 0;
}
window.countKurtRegisteredUsers = countRegisteredUsersSafe;
function pingAuthModule() {
return {
alive: true,
version: "14.0",
signedIn: isCurrentUserSignedIn(),
isOwner: isOwner()
};
}
window.pingKurtAuthModule = pingAuthModule;
})();
