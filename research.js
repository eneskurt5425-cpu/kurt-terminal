(function() {
function startLiveClock() {
const badge = document.getElementById("live-clock-badge");
if (!badge) {
return;
}
function tick() {
const now = new Date();
badge.textContent = now.toLocaleTimeString("tr-TR");
}
tick();
setInterval(tick, 1000);
}
function getActiveConnectorSummary() {
const checked = Array.from(document.querySelectorAll(".conn-toggle:checked")).map(function(el) {
return el.getAttribute("data-conn");
});
if (!checked.length) {
return "";
}
const now = new Date();
const parts = [];
if (checked.includes("clock")) {
parts.push("Saat=" + now.toLocaleTimeString("tr-TR"));
}
if (checked.includes("calendar")) {
parts.push("Tarih=" + now.toLocaleDateString("tr-TR"));
}
if (checked.includes("sheets")) {
const table = document.getElementById("kurt-sheet-table");
const rows = table ? table.tBodies[0].rows.length : 0;
parts.push("E-Tablo Satır=" + rows);
}
if (checked.includes("notes")) {
parts.push("Notlar=Aktif");
}
return parts.join(" | ");
}
async function fetchDuckDuckGoSummary(query) {
try {
const url = "https://api.duckduckgo.com/?q=" + encodeURIComponent(query) + "&format=json&no_html=1&skip_disambig=1";
const res = await fetch(url);
if (!res.ok) {
return "";
}
const data = await res.json();
return data.AbstractText || "";
} catch (err) {
return "";
}
}
async function fetchWikipediaSummary(query) {
try {
const url = "https://tr.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(query.trim());
const res = await fetch(url);
if (!res.ok) {
return "";
}
const data = await res.json();
return data.extract || "";
} catch (err) {
return "";
}
}
function buildSadeExplanation(query, webFindings, isVip) {
const encoded = encodeURIComponent(query);
const lines = [];
lines.push("1) İstek ve Problem Tanımı: \"" + query + "\" konusu incelendi.");
if (webFindings) {
lines.push("2) Kaynak Taraması Bulgusu: " + webFindings);
} else {
lines.push("2) Kaynak Taraması: Açık ansiklopedik özetlerde doğrudan eşleşme bulunmadı; mantıksal çözüm adımları uygulandı.");
}
lines.push("3) Sade Çözüm Mantığı: Konuyu temel parçalara ayırın, verilen şartları kontrol edin ve doğrulama adımını tamamlayın.");
if (isVip) {
lines.push("4) Genişletilmiş Araştırma Bağlantıları:");
lines.push("- Google: https://www.google.com/search?q=" + encoded);
lines.push("- YouTube: https://www.youtube.com/results?search_query=" + encoded);
lines.push("- Instagram Etiket: https://www.instagram.com/explore/tags/" + encodeURIComponent(query.replace(/\s+/g, "")) + "/");
}
return lines.join("\n");
}
async function investigateQuery(query, isVip) {
const ddg = await fetchDuckDuckGoSummary(query);
const wiki = ddg ? "" : await fetchWikipediaSummary(query);
const finding = ddg || wiki;
return buildSadeExplanation(query, finding, isVip);
}
document.addEventListener("DOMContentLoaded", function() {
startLiveClock();
document.querySelectorAll(".conn-toggle").forEach(function(chk) {
chk.addEventListener("change", function() {
const active = Array.from(document.querySelectorAll(".conn-toggle:checked")).map(function(el) {
return el.parentElement.textContent.trim();
});
const badge = document.getElementById("connector-status-badge");
if (badge) {
badge.textContent = "Bağlayıcı: " + (active.length ? active.join(", ") : "Yok");
}
});
});
});
window.KurtResearch = {
investigateQuery: investigateQuery,
getActiveConnectorSummary: getActiveConnectorSummary
};
})();
