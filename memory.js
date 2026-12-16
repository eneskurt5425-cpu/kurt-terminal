(function() {
const MEM_KEY = "kurt_ai_memory_v4";
const PROFILE_KEY = "kurt_ai_traits_v4";
let tempMode = false;
function setTempMode(enabled) {
tempMode = Boolean(enabled);
}
function isTempMode() {
return tempMode;
}
function extractTraits(text) {
const clean = String(text || "").trim();
if (!clean) {
return [];
}
const traits = [];
const patterns = [
/adım\s+([a-zA-ZçğıöşüÇĞİÖŞÜ0-9\s]{2,30})/i,
/ben\s+([a-zA-ZçğıöşüÇĞİÖŞÜ0-9\s]{2,35})/i,
/sevdiğim\s+([a-zA-ZçğıöşüÇĞİÖŞÜ0-9\s]{2,35})/i,
/hedefim\s+([a-zA-ZçğıöşüÇĞİÖŞÜ0-9\s]{2,40})/i
];
patterns.forEach(function(rx) {
const m = clean.match(rx);
if (m && m[1]) {
traits.push(m[1].trim());
}
});
return traits;
}
function recordEntry(role, text) {
if (tempMode || role === "system") {
return;
}
const cleanText = String(text || "").trim();
if (!cleanText) {
return;
}
try {
const list = JSON.parse(localStorage.getItem(MEM_KEY) || "[]");
list.push({
role: role,
text: cleanText,
at: Date.now()
});
localStorage.setItem(MEM_KEY, JSON.stringify(list.slice(-500)));
if (role === "user") {
const foundTraits = extractTraits(cleanText);
if (foundTraits.length) {
const existingTraits = JSON.parse(localStorage.getItem(PROFILE_KEY) || "[]");
foundTraits.forEach(function(tr) {
if (!existingTraits.includes(tr)) {
existingTraits.push(tr);
}
});
localStorage.setItem(PROFILE_KEY, JSON.stringify(existingTraits.slice(-100)));
}
}
} catch (err) {
}
}
function findRelevantContext(query) {
if (tempMode) {
return "";
}
const q = String(query || "").toLowerCase();
const tokens = q.split(/[^a-zA-ZçğıöşüÇĞİÖŞÜ0-9]+/).filter(function(w) {
return w.length >= 3;
});
try {
const traits = JSON.parse(localStorage.getItem(PROFILE_KEY) || "[]");
const matchedTraits = traits.filter(function(t) {
const lowT = t.toLowerCase();
return tokens.some(function(tok) {
return lowT.includes(tok) || tok.includes(lowT);
});
});
const list = JSON.parse(localStorage.getItem(MEM_KEY) || "[]");
let bestSnippet = "";
for (let i = list.length - 1; i >= 0; i -= 1) {
const itemText = String(list[i].text || "");
const lowItem = itemText.toLowerCase();
const hit = tokens.some(function(tok) {
return lowItem.includes(tok);
});
if (hit && !lowItem.includes("kurt ai (")) {
bestSnippet = itemText.slice(0, 160);
break;
}
}
const parts = [];
if (matchedTraits.length) {
parts.push("Hatırlanan Özellikler: " + matchedTraits.join(", "));
}
if (bestSnippet) {
parts.push("Önceki Kayıt: " + bestSnippet);
}
return parts.join(" | ");
} catch (err) {
return "";
}
}
function dumpStats() {
try {
const list = JSON.parse(localStorage.getItem(MEM_KEY) || "[]");
const traits = JSON.parse(localStorage.getItem(PROFILE_KEY) || "[]");
return {
entries: list.length,
traits: traits.length
};
} catch (err) {
return { entries: 0, traits: 0 };
}
}
window.KurtMemory = {
setTempMode: setTempMode,
isTempMode: isTempMode,
recordEntry: recordEntry,
findRelevantContext: findRelevantContext,
dumpStats: dumpStats
};
})();
