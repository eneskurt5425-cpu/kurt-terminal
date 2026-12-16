(function() {
function isElevatedSession() {
return Boolean(window.KurtAuth && window.KurtAuth.isOwnerSession());
}
function getDepthLevel() {
if (!isElevatedSession()) {
return 1;
}
const turboChk = document.getElementById("turbo-mode-toggle");
return (!turboChk || turboChk.checked) ? 2 : 1;
}
function runDiagnostics() {
if (!isElevatedSession()) {
return "";
}
const memStats = window.KurtMemory ? window.KurtMemory.dumpStats() : { entries: 0, traits: 0 };
const connSummary = window.KurtConnectors ? window.KurtConnectors.getActiveSummary() : "";
return [
"Çekirdek Tanı Raporu:",
"- Derinlik Seviyesi: " + (getDepthLevel() === 2 ? "Yüksek" : "Standart"),
"- Kalıcı Hafıza Kaydı: " + memStats.entries + " satır | Profil Notu: " + memStats.traits,
"- Aktif Bağlayıcı Durumu: " + (connSummary || "Seçili bağlayıcı yok")
].join("\n");
}
window.KurtVip = {
isVipActive: isElevatedSession,
getResponseMultiplier: getDepthLevel,
runDiagnostics: runDiagnostics
};
})();
