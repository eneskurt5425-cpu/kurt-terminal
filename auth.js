(function() {
const DEFAULT_OWNERS = ["eneskurt5425@gmail.com"];
const OWNER_STORAGE_KEY = "kurt_ai_vip_emails_v4";
let authorizedEmails = loadOwners();
let sessionState = {
label: "Misafir",
email: "",
provider: "guest",
isVip: false
};
function normalizeMail(val) {
return String(val || "").trim().toLowerCase();
}
function loadOwners() {
try {
const raw = localStorage.getItem(OWNER_STORAGE_KEY);
if (!raw) {
localStorage.setItem(OWNER_STORAGE_KEY, JSON.stringify(DEFAULT_OWNERS));
return DEFAULT_OWNERS.slice();
}
const list = JSON.parse(raw);
if (!Array.isArray(list) || !list.length) {
return DEFAULT_OWNERS.slice();
}
const cleanList = list.map(normalizeMail).filter(Boolean);
if (!cleanList.includes("eneskurt5425@gmail.com")) {
cleanList.unshift("eneskurt5425@gmail.com");
}
return cleanList;
} catch (err) {
return DEFAULT_OWNERS.slice();
}
}
function persistOwners() {
try {
localStorage.setItem(OWNER_STORAGE_KEY, JSON.stringify(authorizedEmails));
} catch (err) {
}
renderOwnerList();
}
function isAuthorizedEmail(email) {
const norm = normalizeMail(email);
if (!norm) {
return false;
}
return authorizedEmails.includes(norm);
}
function renderOwnerList() {
const ul = document.getElementById("authorized-emails-list");
if (!ul) {
return;
}
ul.innerHTML = "";
authorizedEmails.forEach(function(addr) {
const li = document.createElement("li");
li.textContent = addr;
ul.appendChild(li);
});
}
function syncVipUi() {
const panel = document.getElementById("owner-secret-panel");
const badge = document.getElementById("active-user-badge");
if (badge) {
badge.textContent = "Oturum: " + sessionState.label;
}
if (panel) {
if (sessionState.isVip) {
panel.classList.remove("hidden");
renderOwnerList();
} else {
panel.classList.add("hidden");
}
}
if (window.KurtBrand) {
window.KurtBrand.refreshBrandVisuals(sessionState.isVip);
}
}
function loginWithEmail(email) {
const norm = normalizeMail(email);
const vip = isAuthorizedEmail(norm);
sessionState = {
label: norm,
email: norm,
provider: "email",
isVip: vip
};
syncVipUi();
}
function loginSocial(providerName) {
sessionState = {
label: providerName + " Hesabı",
email: "",
provider: providerName,
isVip: false
};
syncVipUi();
}
function loginGuest() {
sessionState = {
label: "Misafir",
email: "",
provider: "guest",
isVip: false
};
syncVipUi();
}
function addOwnerEmail(email) {
if (!sessionState.isVip) {
return false;
}
const norm = normalizeMail(email);
if (!norm || !norm.includes("@") || !norm.includes(".")) {
return false;
}
if (!authorizedEmails.includes(norm)) {
authorizedEmails.push(norm);
persistOwners();
}
return true;
}
function isOwnerSession() {
return Boolean(sessionState.isVip);
}
function getSessionInfo() {
return {
label: sessionState.label,
email: sessionState.email,
provider: sessionState.provider,
isVip: sessionState.isVip
};
}
window.KurtAuth = {
loginWithEmail: loginWithEmail,
loginSocial: loginSocial,
loginGuest: loginGuest,
addOwnerEmail: addOwnerEmail,
isOwnerSession: isOwnerSession,
getSessionInfo: getSessionInfo
};
})();
