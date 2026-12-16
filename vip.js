(function() {
function isVipActive() {
return Boolean(window.KurtAuth && window.KurtAuth.isOwnerSession());
}
function getResponseMultiplier() {
if (!isVipActive()) {
return 2;
}
const turboChk = document.getElementById("turbo-mode-toggle");
return (!turboChk || turboChk.checked) ? 4 : 2;
}
function runDiagnostics() {
if (!isVipActive()) {
return "";
}
const memStats = window.KurtMemory ? window.KurtMemory.dumpStats() : { entries: 0, traits: 0 };
const connSummary = window.KurtConnectors ? window.KurtConnectors.getActiveSummary() : "";
return [
"KURT AI 4x VIP Çekirdek Tanı Raporu:",
"- Analiz & Derinlik Katsayısı: " + getResponseMultiplier() + "x (Standart Katman: 2x)",
"- Kalıcı Hafıza Kaydı: " + memStats.entries + " satır | Profil Notu: " + memStats.traits,
"- Aktif Bağlayıcı Durumu: " + (connSummary || "Seçili bağlayıcı yok")
].join("\n");
}
window.KurtVip = {
isVipActive: isVipActive,
getResponseMultiplier: getResponseMultiplier,
runDiagnostics: runDiagnostics
};
})();
