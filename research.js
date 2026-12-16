(function() {
async function queryDuckDuckGo(q) {
try {
const endpoint = "https://api.duckduckgo.com/?q=" + encodeURIComponent(q) + "&format=json&no_html=1&skip_disambig=1";
const resp = await fetch(endpoint);
if (!resp.ok) {
return "";
}
const json = await resp.json();
return json.AbstractText || "";
} catch (err) {
return "";
}
}
async function queryWikipedia(q) {
try {
const cleanTerm = encodeURIComponent(String(q || "").trim());
if (!cleanTerm) {
return "";
}
const endpoint = "https://tr.wikipedia.org/api/rest_v1/page/summary/" + cleanTerm;
const resp = await fetch(endpoint);
if (!resp.ok) {
return "";
}
const json = await resp.json();
return json.extract || "";
} catch (err) {
return "";
}
}
function buildSourceLinks(q, isVip) {
const enc = encodeURIComponent(q);
const tag = encodeURIComponent(String(q || "").replace(/\s+/g, ""));
const list = [
"Web Arama: https://duckduckgo.com/?q=" + enc,
"Ansiklopedi: https://tr.wikipedia.org/wiki/Special:Search?search=" + enc
];
if (isVip) {
list.push("Google Arama: https://www.google.com/search?q=" + enc);
list.push("YouTube Kaynak: https://www.youtube.com/results?search_query=" + enc);
list.push("Instagram Etiket: https://www.instagram.com/explore/tags/" + tag + "/");
}
return list.join("\n");
}
async function investigate(query, isVip) {
const multiToggle = document.getElementById("multi-site-toggle");
const allowMulti = !multiToggle || multiToggle.checked;
let webExtract = "";
if (allowMulti) {
webExtract = await queryDuckDuckGo(query);
if (!webExtract) {
webExtract = await queryWikipedia(query);
}
}
const linksBlock = buildSourceLinks(query, isVip);
return {
summary: webExtract,
links: linksBlock
};
}
window.KurtResearch = {
investigate: investigate
};
})();
