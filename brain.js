(function() {
const answerCache = new Map();
const MAX_CACHE = 300;

function safeRun(fn, fallback) {
try {
return fn();
} catch (err) {
return fallback;
}
}

function cacheResult(key, builder) {
return safeRun(function() {
if (answerCache.has(key)) {
return answerCache.get(key);
}
const out = builder();
if (answerCache.size >= MAX_CACHE) {
const oldest = answerCache.keys().next().value;
answerCache.delete(oldest);
}
answerCache.set(key, out);
return out;
}, builder());
}

function detectLanguage(text) {
const raw = String(text || "");
const low = raw.toLowerCase();
if (
low.includes("you speaking english") ||
low.includes("speak english") ||
low.includes("in english") ||
low.includes("ingilizce konuş") ||
low.includes("english please")
) {
return "en";
}
if (
low.includes("türkçe konuş") ||
low.includes("in turkish") ||
low.includes("speak turkish")
) {
return "tr";
}
if (/^(hello|hi|hey|what is|how are you|who made you|write code|create a|solve|explain)\b/i.test(raw.trim())) {
return "en";
}
return null;
}

function normalizeExpression(raw) {
let expr = String(raw || "").toLowerCase();
expr = expr.replace(/,/g, ".");
expr = expr.replace(/×/g, "*").replace(/÷/g, "/");
expr = expr.replace(/\^/g, "**");
expr = expr.replace(/π|pi\b/g, "Math.PI");
expr = expr.replace(/e\b/g, "Math.E");
expr = expr.replace(/kök\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.sqrt($1)");
expr = expr.replace(/kök\s*([0-9]+(?:\.[0-9]+)?)/gi, "Math.sqrt($1)");
expr = expr.replace(/√\s*\(\s*([0-9.+*/\-\s]+)\s*\)/g, "Math.sqrt($1)");
expr = expr.replace(/√\s*([0-9]+(?:\.[0-9]+)?)/g, "Math.sqrt($1)");
expr = expr.replace(/sqrt\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.sqrt($1)");
expr = expr.replace(/sqrt\s*([0-9]+(?:\.[0-9]+)?)/gi, "Math.sqrt($1)");
expr = expr.replace(/mutlak\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.abs($1)");
expr = expr.replace(/sin\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.sin(($1)*Math.PI/180)");
expr = expr.replace(/cos\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.cos(($1)*Math.PI/180)");
return expr;
}

function evaluateMath(query) {
return safeRun(function() {
const q = String(query || "");
if (!/[0-9√+\-*/^]|kök|sqrt|pi\b|π|mutlak|sin|cos/i.test(q)) {
return null;
}
const stripped = normalizeExpression(q)
.replace(/(kaç\s*eder|kaçtır|kaç|nedir|sonucu|hesapla|bul|what\s+is|equals|=|\?)/gi, " ")
.replace(/[^0-9+\-*/().\sMathsqrPIabsincoE*]/g, " ")
.replace(/\s+/g, " ")
.trim();

if (!stripped || !/[0-9]/.test(stripped)) {
return null;
}
if (!/[+\-*/]|Math\./.test(stripped)) {
return null;
}

const fn = new Function("\"use strict\"; return (" + stripped + ");");
const rawVal = fn();
if (typeof rawVal !== "number" || !Number.isFinite(rawVal)) {
return null;
}
const rounded = Number(rawVal.toFixed(6));
const approx = /kök|√|sqrt|pi\b|π|sin|cos/i.test(q) ? " (yaklaşık)" : "";
return {
promptText: q.replace(/\?/g, "").trim(),
result: rounded,
approx: approx
};
}, null);
}

function evaluateNetAndScore(query) {
return safeRun(function() {
const low = String(query || "").toLowerCase();
if (!low.includes("net") && !low.includes("puan")) {
return null;
}
const nums = (String(query).match(/\d+(?:[.,]\d+)?/g) || []).map(function(n) {
return Number(n.replace(",", "."));
});
if (nums.length < 2) {
return null;
}
const correct = nums[0];
const wrong = nums[1];
const net = Number((correct - wrong / 3).toFixed(2));
const base = nums[2] || 200;
const coef = nums[3] || 3.5;
const score = Number((base + net * coef).toFixed(2));
return { correct: correct, wrong: wrong, net: net, score: score };
}, null);
}

function buildQuestionSet(query, lang) {
const low = String(query || "").toLowerCase();
const isEn = lang === "en";
if (low.includes("geometri") || low.includes("üçgen") || low.includes("dikdörtgen") || low.includes("alan")) {
return isEn
? "Question (Geometry): A rectangle has sides 14 cm and 9 cm, and a triangle has base 12 cm and height 10 cm. Which area is larger?\n\nA) Rectangle (126 cm2)\nB) Triangle (60 cm2)\nC) Equal\nD) Cannot be determined\n\nSolution: 14 * 9 = 126 cm2 vs (12 * 10) / 2 = 60 cm2. Answer: A."
: "Soru (Geometri): Kenarları 14 cm ve 9 cm olan dikdörtgen ile tabanı 12 cm, yüksekliği 10 cm olan üçgenin alanları karşılaştırılıyor.\n\nA) Dikdörtgen (126 cm2)\nB) Üçgen (60 cm2)\nC) Alanlar eşit\nD) Belirlenemez\n\nÇözüm: Dikdörtgen = 14 * 9 = 126 cm2; Üçgen = (12 * 10) / 2 = 60 cm2. Doğru şık: A.";
}
if (low.includes("oran") || low.includes("yüzde") || low.includes("hız") || low.includes("yol")) {
return isEn
? "Question (Rate & Percent): A vehicle travels at 80 km/h for 2.5 hours. How far does it go?\n\nA) 160 km\nB) 180 km\nC) 200 km\nD) 220 km\n\nSolution: Distance = 80 * 2.5 = 200 km. Answer: C."
: "Soru (Oran & Hız): Saatlik 80 km hızla 2,5 saat giden araç kaç km yol alır?\n\nA) 160 km\nB) 180 km\nC) 200 km\nD) 220 km\n\nÇözüm: Yol = 80 * 2,5 = 200 km. Doğru şık: C.";
}
return isEn
? "Question (Logic): The sum of three consecutive odd integers is 81. What is the largest?\n\nA) 25\nB) 27\nC) 29\nD) 31\n\nSolution: Middle = 81 / 3 = 27 -> 25, 27, 29. Largest = 29. Answer: C."
: "Soru (Mantık): Ardışık üç tek tam sayının toplamı 81 ise en büyüğü kaçtır?\n\nA) 25\nB) 27\nC) 29\nD) 31\n\nÇözüm: Ortanca sayı = 81 / 3 = 27 -> 25, 27, 29. En büyüğü: 29. Doğru şık: C.";
}

function buildCodeSnippet(query, lang) {
const low = String(query || "").toLowerCase();
if (low.includes("python")) {
return "```python\ndef analyze_series(values):\n    nums = [float(x) for x in values if isinstance(x, (int, float)) and not isinstance(x, bool)]\n    if not nums:\n        return {\"count\": 0, \"sum\": 0.0, \"avg\": 0.0}\n    total = sum(nums)\n    return {\"count\": len(nums), \"sum\": round(total, 4), \"avg\": round(total / len(nums), 4)}\n```";
}
if (low.includes("html") || low.includes("css")) {
return "```html\n<div class=\"kurt-card\">\n  <h3>KURT Module</h3>\n  <p>Clean and responsive component.</p>\n</div>\n```";
}
if (lang === "en") {
return "```javascript\nfunction kurtAverage(list) {\n  const clean = Array.isArray(list) ? list.filter(Number.isFinite) : [];\n  if (clean.length === 0) return 0;\n  return Number((clean.reduce((a, b) => a + b, 0) / clean.length).toFixed(4));\n}\n```";
}
return "```javascript\nfunction kurtOrtalama(dizi) {\n  const temiz = Array.isArray(dizi) ? dizi.filter(Number.isFinite) : [];\n  if (temiz.length === 0) return 0;\n  return Number((temiz.reduce((a, b) => a + b, 0) / temiz.length).toFixed(4));\n}\n```";
}

function generateAnswer(query, lang, isVip) {
const q = String(query || "").trim();
if (!q) {
return lang === "en" ? "Please type a message." : "Lütfen bir mesaj yazın.";
}
const activeLang = lang === "en" ? "en" : "tr";
const key = activeLang + "|" + (isVip ? "1" : "0") + "|" + q.toLowerCase();

return cacheResult(key, function() {
const low = q.toLowerCase();

if (low.includes("kim kurdu") || low.includes("kurucun") || low.includes("who made you") || low.includes("who created you")) {
return activeLang === "en"
? "I was created and developed by Enes KURT."
: "Beni Enes KURT kurdu ve geliştirdi.";
}

const mathRes = evaluateMath(q);
if (mathRes) {
if (activeLang === "en") {
return "Result: " + mathRes.result + mathRes.approx;
}
return mathRes.promptText + " işleminin sonucu: **" + mathRes.result + "**" + mathRes.approx;
}

const netRes = evaluateNetAndScore(q);
if (netRes) {
if (activeLang === "en") {
return "Net: " + netRes.net + " (" + netRes.correct + " right, " + netRes.wrong + " wrong) | Estimated score: " + netRes.score;
}
return "Net hesabı: **" + netRes.net + "** (" + netRes.correct + " doğru, " + netRes.wrong + " yanlış) | Tahmini puan: **" + netRes.score + "**";
}

if (low.includes("soru") && (low.includes("yaz") || low.includes("oluştur") || low.includes("örnek") || low.includes("lgs") || low.includes("yks") || low.includes("question"))) {
return buildQuestionSet(q, activeLang);
}

if (low.includes("kod") || low.includes("yazılım") || low.includes("code") || low.includes("script") || low.includes("python") || low.includes("javascript")) {
return buildCodeSnippet(q, activeLang);
}

if (low.includes("3d") || low.includes("görsel") || low.includes("video")) {
return activeLang === "en"
? "Open Visual & 3D Studio from the left menu to generate 3D scenes or record videos."
: "Sol menüdeki **Görsel & 3D Stüdyo** bölümünden 3D sahne veya video oluşturabilirsiniz.";
}

if (activeLang === "en") {
return isVip
? "Detailed analysis for \"" + q + "\": Share exact numbers, code, or requirements and I will give you a complete step-by-step solution."
: "Got it: \"" + q + "\". Ask for math, code, questions, or explanations anytime.";
}

return isVip
? "\"" + q + "\" için detaylı analiz hazır: net sayıları, kodu veya problemi paylaşırsan adım adım tam çözümü çıkarayım."
: "Mesajını aldım: \"" + q + "\". Matematik, kod, soru yazımı veya konu anlatımı isteyebilirsin.";
});
}

window.KurtBrain = {
detectLanguage: detectLanguage,
evaluateMath: evaluateMath,
evaluateNetAndScore: evaluateNetAndScore,
buildQuestionSet: buildQuestionSet,
buildCodeSnippet: buildCodeSnippet,
generateAnswer: generateAnswer
};
})();
