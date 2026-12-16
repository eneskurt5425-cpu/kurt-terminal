(function() {
const DEFAULT_OWNERS = ["eneskurt5425@gmail.com"];
const OWNER_STORAGE_KEY = "kurt_authorized_emails_v2";
const MEMORY_STORAGE_KEY = "kurt_auto_memory_v2";
let authorizedEmails = loadAuthorizedEmails();
let currentSession = {
userLabel: "Misafir",
email: "",
isOwner: false
};
function loadAuthorizedEmails() {
try {
const raw = localStorage.getItem(OWNER_STORAGE_KEY);
if (!raw) {
localStorage.setItem(OWNER_STORAGE_KEY, JSON.stringify(DEFAULT_OWNERS));
return DEFAULT_OWNERS.slice();
}
const parsed = JSON.parse(raw);
if (!Array.isArray(parsed) || parsed.length === 0) {
return DEFAULT_OWNERS.slice();
}
const normalized = parsed.map(function(e) {
return String(e).trim().toLowerCase();
});
if (!normalized.includes("eneskurt5425@gmail.com")) {
normalized.unshift("eneskurt5425@gmail.com");
}
return normalized;
} catch (err) {
return DEFAULT_OWNERS.slice();
}
}
function saveAuthorizedEmails() {
localStorage.setItem(OWNER_STORAGE_KEY, JSON.stringify(authorizedEmails));
renderAuthorizedEmailsList();
}
function checkIsOwnerEmail(email) {
if (!email) {
return false;
}
return authorizedEmails.includes(String(email).trim().toLowerCase());
}
function syncOwnerPanelVisibility() {
const panel = document.getElementById("owner-secret-panel");
if (!panel) {
return;
}
if (currentSession.isOwner) {
panel.classList.remove("hidden");
renderAuthorizedEmailsList();
} else {
panel.classList.add("hidden");
}
}
function renderAuthorizedEmailsList() {
const listEl = document.getElementById("authorized-emails-list");
if (!listEl) {
return;
}
listEl.innerHTML = "";
authorizedEmails.forEach(function(mail) {
const li = document.createElement("li");
li.textContent = mail;
listEl.appendChild(li);
});
}
function updateSessionBadge() {
const badge = document.getElementById("active-user-badge");
if (badge) {
badge.textContent = "Oturum: " + currentSession.userLabel;
}
syncOwnerPanelVisibility();
}
function loginWithEmail(email) {
const clean = String(email).trim().toLowerCase();
const isOwner = checkIsOwnerEmail(clean);
currentSession = {
userLabel: clean,
email: clean,
isOwner: isOwner
};
updateSessionBadge();
}
function loginSocial(provider) {
currentSession = {
userLabel: provider + " Hesabı",
email: "",
isOwner: false
};
updateSessionBadge();
}
function loginGuest() {
currentSession = {
userLabel: "Misafir",
email: "",
isOwner: false
};
updateSessionBadge();
}
function addAuthorizedEmail(email) {
if (!currentSession.isOwner) {
return;
}
const clean = String(email).trim().toLowerCase();
if (!clean || !clean.includes("@")) {
return;
}
if (!authorizedEmails.includes(clean)) {
authorizedEmails.push(clean);
saveAuthorizedEmails();
}
}
function isOwnerSession() {
return Boolean(currentSession.isOwner);
}
function saveMemoryItem(role, content) {
try {
if (role === "system") {
return;
}
const existing = JSON.parse(localStorage.getItem(MEMORY_STORAGE_KEY) || "[]");
existing.push({
role: role,
content: content,
ts: Date.now()
});
localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(existing.slice(-300)));
} catch (err) {
}
}
function recallRelevant(queryText) {
try {
const existing = JSON.parse(localStorage.getItem(MEMORY_STORAGE_KEY) || "[]");
const words = String(queryText).toLowerCase().split(/\s+/).filter(function(w) {
return w.length > 3;
});
for (let i = existing.length - 1; i >= 0; i -= 1) {
const entryText = String(existing[i].content || "").toLowerCase();
for (let j = 0; j < words.length; j += 1) {
if (entryText.includes(words[j])) {
return existing[i].content.slice(0, 140);
}
}
}
return "";
} catch (err) {
return "";
}
}
window.KurtAuth = {
loginWithEmail: loginWithEmail,
loginSocial: loginSocial,
loginGuest: loginGuest,
addAuthorizedEmail: addAuthorizedEmail,
isOwnerSession: isOwnerSession,
saveMemoryItem: saveMemoryItem,
recallRelevant: recallRelevant
};
})();
