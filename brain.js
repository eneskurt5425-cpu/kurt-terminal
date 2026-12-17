(function() {
const responseCache = new Map();
const MAX_CACHE_SIZE = 500;
const MATH_EPSILON = 1e-12;

function runSafe(fn, fallbackValue) {
try {
return fn();
} catch (err) {
return fallbackValue;
}
}

function memoizeAnswer(cacheKey, computeFn) {
return runSafe(function() {
if (responseCache.has(cacheKey)) {
return responseCache.get(cacheKey);
}
const result = computeFn();
if (responseCache.size >= MAX_CACHE_SIZE) {
const firstEntry = responseCache.keys().next().value;
responseCache.delete(firstEntry);
}
responseCache.set(cacheKey, result);
return result;
}, computeFn());
}

function clearBrainCache() {
responseCache.clear();
return true;
}

function getBrainCacheStats() {
return {
entries: responseCache.size,
maxEntries: MAX_CACHE_SIZE
};
}

function detectLanguage(rawText) {
const source = String(rawText || "");
const lower = source.toLowerCase();
if (
lower.includes("you speaking english") ||
lower.includes("speak english") ||
lower.includes("in english") ||
lower.includes("ingilizce konuş") ||
lower.includes("english please") ||
lower.includes("switch to english")
) {
return "en";
}
if (
lower.includes("türkçe konuş") ||
lower.includes("in turkish") ||
lower.includes("speak turkish") ||
lower.includes("turkish please") ||
lower.includes("türkçeye geç")
) {
return "tr";
}
const trimmed = source.trim();
if (/^(hello|hi|hey|what is|how are you|who made you|who created you|write code|create a|solve|explain|calculate|help me)\b/i.test(trimmed)) {
return "en";
}
const englishWords = ["the ", "and ", "with ", "for ", "this ", "that ", "from ", "into ", "please ", "question", "answer", "code", "math"];
let enHits = 0;
for (let i = 0; i < englishWords.length; i += 1) {
if (lower.includes(englishWords[i])) {
enHits += 1;
}
}
const turkishChars = /[çğıöşüÇĞİÖŞÜ]|kaç\b|nedir\b|nasıl\b|soru\b|kod\b|hesapla\b|kök\b/i;
if (enHits >= 2 && !turkishChars.test(lower)) {
return "en";
}
return null;
}

function normalizeMathExpression(rawExpr) {
let expr = String(rawExpr || "").toLowerCase();
expr = expr.replace(/,/g, ".");
expr = expr.replace(/×/g, "*").replace(/÷/g, "/");
expr = expr.replace(/\^/g, "**");
expr = expr.replace(/\bpi\b|π/g, "Math.PI");
expr = expr.replace(/\be\b/g, "Math.E");
expr = expr.replace(/karekök\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.sqrt($1)");
expr = expr.replace(/karekök\s*([0-9]+(?:\.[0-9]+)?)/gi, "Math.sqrt($1)");
expr = expr.replace(/kök\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.sqrt($1)");
expr = expr.replace(/kök\s*([0-9]+(?:\.[0-9]+)?)/gi, "Math.sqrt($1)");
expr = expr.replace(/√\s*\(\s*([0-9.+*/\-\s]+)\s*\)/g, "Math.sqrt($1)");
expr = expr.replace(/√\s*([0-9]+(?:\.[0-9]+)?)/g, "Math.sqrt($1)");
expr = expr.replace(/sqrt\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.sqrt($1)");
expr = expr.replace(/sqrt\s*([0-9]+(?:\.[0-9]+)?)/gi, "Math.sqrt($1)");
expr = expr.replace(/küpkök\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.cbrt($1)");
expr = expr.replace(/küpkök\s*([0-9]+(?:\.[0-9]+)?)/gi, "Math.cbrt($1)");
expr = expr.replace(/cbrt\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.cbrt($1)");
expr = expr.replace(/mutlak\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.abs($1)");
expr = expr.replace(/abs\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.abs($1)");
expr = expr.replace(/sin\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.sin(($1)*Math.PI/180)");
expr = expr.replace(/cos\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.cos(($1)*Math.PI/180)");
expr = expr.replace(/tan\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.tan(($1)*Math.PI/180)");
expr = expr.replace(/log10\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.log10($1)");
expr = expr.replace(/ln\s*\(\s*([0-9.+*/\-\s]+)\s*\)/gi, "Math.log($1)");
return expr;
}

function hasBalancedParentheses(str) {
let depth = 0;
for (let i = 0; i < str.length; i += 1) {
const ch = str[i];
if (ch === "(") {
depth += 1;
} else if (ch === ")") {
depth -= 1;
if (depth < 0) {
return false;
}
}
}
return depth === 0;
}

function evaluateMathExpression(query) {
return runSafe(function() {
const text = String(query || "");
if (!/[0-9√+\-*/^]|kök|karekök|küpkök|sqrt|cbrt|\bpi\b|π|mutlak|sin|cos|tan|log10|ln\b/i.test(text)) {
return null;
}
const prepared = normalizeMathExpression(text)
.replace(/(kaç\s*eder|kaçtır|kaç|nedir|sonucu|hesapla|bul|çöz|what\s+is|equals|=|\?)/gi, " ")
.replace(/[^0-9+\-*/().\sMathsqrPIabcinotlgE*]/g, " ")
.replace(/\s+/g, " ")
.trim();

if (!prepared || !/[0-9]/.test(prepared)) {
return null;
}
if (!/[+\-*/]|Math\./.test(prepared)) {
return null;
}
if (!hasBalancedParentheses(prepared)) {
return null;
}

const executor = new Function("\"use strict\"; return (" + prepared + ");");
const rawValue = executor();
if (typeof rawValue !== "number" || !Number.isFinite(rawValue)) {
return null;
}
const cleanNum = Math.abs(rawValue) < MATH_EPSILON ? 0 : Number(rawValue.toFixed(6));
const isIrrationalOrTrig = /kök|karekök|küpkök|√|sqrt|cbrt|\bpi\b|π|sin|cos|tan|log10|ln\b/i.test(text);
return {
expression: text.replace(/\?/g, "").trim(),
result: cleanNum,
approx: isIrrationalOrTrig ? " (yaklaşık)" : ""
};
}, null);
}

function evaluateScoreAndNet(query) {
return runSafe(function() {
const lower = String(query || "").toLowerCase();
if (!lower.includes("net") && !lower.includes("puan")) {
return null;
}
const matches = String(query).match(/\d+(?:[.,]\d+)?/g) || [];
const numbers = matches.map(function(m) {
return Number(m.replace(",", "."));
});
if (numbers.length < 2) {
return null;
}
const correctCount = numbers[0];
const wrongCount = numbers[1];
const netScore = Number((correctCount - wrongCount / 3).toFixed(2));
const baseScore = numbers[2] !== undefined ? numbers[2] : 200;
const coef = numbers[3] !== undefined ? numbers[3] : 3.5;
const estimatedScore = Number((baseScore + netScore * coef).toFixed(2));
return {
correct: correctCount,
wrong: wrongCount,
net: netScore,
baseScore: baseScore,
coef: coef,
score: estimatedScore
};
}, null);
}

function solveQuadraticEquation(a, b, c) {
const numA = Number(a);
const numB = Number(b);
const numC = Number(c);
if (!Number.isFinite(numA) || !Number.isFinite(numB) || !Number.isFinite(numC) || numA === 0) {
return { hasRealRoots: false, delta: 0, roots: [] };
}
const delta = numB * numB - 4 * numA * numC;
if (delta < 0) {
return { hasRealRoots: false, delta: delta, roots: [] };
}
if (Math.abs(delta) < MATH_EPSILON) {
const root = Number((-numB / (2 * numA)).toFixed(6));
return { hasRealRoots: true, delta: 0, roots: [root] };
}
const sqrtD = Math.sqrt(delta);
const r1 = Number(((-numB - sqrtD) / (2 * numA)).toFixed(6));
const r2 = Number(((-numB + sqrtD) / (2 * numA)).toFixed(6));
return { hasRealRoots: true, delta: Number(delta.toFixed(6)), roots: [r1, r2] };
}

function gcdTwo(a, b) {
let x = Math.abs(Math.trunc(Number(a) || 0));
let y = Math.abs(Math.trunc(Number(b) || 0));
while (y !== 0) {
const temp = y;
y = x % y;
x = temp;
}
return x;
}

function lcmTwo(a, b) {
const x = Math.abs(Math.trunc(Number(a) || 0));
const y = Math.abs(Math.trunc(Number(b) || 0));
if (x === 0 || y === 0) {
return 0;
}
return Math.abs(Math.trunc((x / gcdTwo(x, y)) * y));
}

function isPrimeNumber(n) {
const val = Math.trunc(Number(n) || 0);
if (val < 2) {
return false;
}
if (val === 2) {
return true;
}
if (val % 2 === 0) {
return false;
}
const limit = Math.floor(Math.sqrt(val));
for (let d = 3; d <= limit; d += 2) {
if (val % d === 0) {
return false;
}
}
return true;
}

function buildQuestionResponse(query, lang) {
const lower = String(query || "").toLowerCase();
const isEn = lang === "en";
if (lower.includes("geometri") || lower.includes("üçgen") || lower.includes("dikdörtgen") || lower.includes("alan") || lower.includes("geometry")) {
return isEn
? "Problem (Geometry): A rectangle has sides 16 cm and 9 cm, and a triangle has base 18 cm and height 12 cm. Compare their areas.\n\nA) Rectangle is larger by 36 cm2\nB) Triangle is larger by 36 cm2\nC) Both areas are equal\nD) Rectangle is 108 cm2 and triangle is 144 cm2\n\nStep-by-step solution:\n1) Area of rectangle = 16 * 9 = 144 cm2.\n2) Area of triangle = (18 * 12) / 2 = 108 cm2.\n3) Difference = 144 - 108 = 36 cm2.\nCorrect answer: A."
: "Soru (Geometri): Kenar uzunlukları 16 cm ve 9 cm olan bir dikdörtgen ile tabanı 18 cm, yüksekliği 12 cm olan bir üçgenin alanlarını karşılaştırınız.\n\nA) Dikdörtgenin alanı 36 cm2 daha büyüktür\nB) Üçgenin alanı 36 cm2 daha büyüktür\nC) İki şeklin alanı birbirine eşittir\nD) Dikdörtgen 108 cm2, üçgen 144 cm2'dir\n\nAdım adım çözüm:\n1) Dikdörtgen alanı = 16 * 9 = 144 cm2.\n2) Üçgen alanı = (18 * 12) / 2 = 108 cm2.\n3) Fark = 144 - 108 = 36 cm2.\nDoğru şık: A.";
}
if (lower.includes("oran") || lower.includes("yüzde") || lower.includes("hız") || lower.includes("yol") || lower.includes("percent") || lower.includes("rate")) {
return isEn
? "Problem (Rate & Percent): A car travels at 90 km/h for 2 hours and then at 60 km/h for 1.5 hours. What is the total distance?\n\nA) 240 km\nB) 250 km\nC) 270 km\nD) 300 km\n\nStep-by-step solution:\n1) First leg = 90 * 2 = 180 km.\n2) Second leg = 60 * 1.5 = 90 km.\n3) Total distance = 180 + 90 = 270 km.\nCorrect answer: C."
: "Soru (Oran, Hız ve Yüzde): Bir araç 2 saat boyunca 90 km/sa hızla, ardından 1,5 saat boyunca 60 km/sa hızla gidiyor. Toplam kaç km yol alır?\n\nA) 240 km\nB) 250 km\nC) 270 km\nD) 300 km\n\nAdım adım çözüm:\n1) İlk yol = 90 * 2 = 180 km.\n2) İkinci yol = 60 * 1,5 = 90 km.\n3) Toplam yol = 180 + 90 = 270 km.\nDoğru şık: C.";
}
if (lower.includes("cebir") || lower.includes("denklem") || lower.includes("üslü") || lower.includes("kök") || lower.includes("algebra")) {
return isEn
? "Problem (Algebra): If 3x + 7 = 28, what is the value of 2x^2 - 5?\n\nA) 93\nB) 95\nC) 97\nD) 99\n\nStep-by-step solution:\n1) 3x = 28 - 7 = 21 -> x = 7.\n2) x^2 = 49 -> 2 * 49 = 98.\n3) 98 - 5 = 93.\nCorrect answer: A."
: "Soru (Cebir & Denklem): 3x + 7 = 28 olduğuna göre 2x^2 - 5 ifadesinin değeri kaçtır?\n\nA) 93\nB) 95\nC) 97\nD) 99\n\nAdım adım çözüm:\n1) 3x = 28 - 7 = 21 -> x = 7.\n2) x^2 = 49 -> 2 * 49 = 98.\n3) 98 - 5 = 93.\nDoğru şık: A.";
}
return isEn
? "Problem (Number Theory & Logic): The sum of three consecutive odd integers is 81. What is the largest integer?\n\nA) 25\nB) 27\nC) 29\nD) 31\n\nStep-by-step solution:\n1) Middle integer = 81 / 3 = 27.\n2) Consecutive odd integers = 25, 27, 29.\n3) Largest integer = 29.\nCorrect answer: C."
: "Soru (Sayı & Mantık): Ardışık üç tek tam sayının toplamı 81 ise bu sayıların en büyüğü kaçtır?\n\nA) 25\nB) 27\nC) 29\nD) 31\n\nAdım adım çözüm:\n1) Ortanca sayı = 81 / 3 = 27.\n2) Ardışık tek sayılar = 25, 27, 29.\n3) En büyük sayı = 29.\nDoğru şık: C.";
}

function buildCodeResponse(query, lang) {
const lower = String(query || "").toLowerCase();
if (lower.includes("python")) {
return "```python\ndef analyze_dataset(numbers):\n    clean = [float(v) for v in numbers if isinstance(v, (int, float)) and not isinstance(v, bool)]\n    if not clean:\n        return {\"count\": 0, \"min\": 0.0, \"max\": 0.0, \"sum\": 0.0, \"avg\": 0.0}\n    total = sum(clean)\n    return {\n        \"count\": len(clean),\n        \"min\": round(min(clean), 4),\n        \"max\": round(max(clean), 4),\n        \"sum\": round(total, 4),\n        \"avg\": round(total / len(clean), 4)\n    }\n```";
}
if (lower.includes("html") || lower.includes("css")) {
return "```html\n<section class=\"kurt-card\">\n  <header class=\"kurt-card-head\">\n    <h3>KURT Modül Kartı</h3>\n  </header>\n  <p class=\"kurt-card-body\">Temiz, duyarlı ve hatasız arayüz bileşeni.</p>\n</section>\n```";
}
if (lang === "en") {
return "```javascript\nfunction kurtStats(values) {\n  const list = Array.isArray(values) ? values.filter(Number.isFinite) : [];\n  if (list.length === 0) {\n    return { count: 0, sum: 0, avg: 0 };\n  }\n  const sum = list.reduce((acc, item) => acc + item, 0);\n  return {\n    count: list.length,\n    sum: Number(sum.toFixed(4)),\n    avg: Number((sum / list.length).toFixed(4))\n  };\n}\n```";
}
return "```javascript\nfunction kurtIstatistik(degerler) {\n  const liste = Array.isArray(degerler) ? degerler.filter(Number.isFinite) : [];\n  if (liste.length === 0) {\n    return { adet: 0, toplam: 0, ortalama: 0 };\n  }\n  const toplam = liste.reduce((top, eleman) => top + eleman, 0);\n  return {\n    adet: liste.length,\n    toplam: Number(toplam.toFixed(4)),\n    ortalama: Number((toplam / liste.length).toFixed(4))\n  };\n}\n```";
}

function buildResearchPlan(topic, lang) {
const cleanTopic = String(topic || "").trim() || (lang === "en" ? "General Topic" : "Genel Konu");
if (lang === "en") {
return "Research & Analysis Plan for \"" + cleanTopic + "\":\n1. Define core concepts, terminology, and scope.\n2. Break down key mechanisms, formulas, or cause-effect chains.\n3. Compare alternative approaches with pros, cons, and edge cases.\n4. Verify with concrete examples, step-by-step checks, and summary takeaways.";
}
return "\"" + cleanTopic + "\" için Araştırma ve Analiz Planı:\n1. Temel kavramları, tanımı ve kapsam sınırlarını netleştir.\n2. İşleyiş adımlarını, formülleri veya neden-sonuç zincirini çıkar.\n3. Alternatif yaklaşımları avantaj, dezavantaj ve sınır durumlarıyla karşılaştır.\n4. Somut örneklerle test et, doğrulama yap ve kısa özet çıkar.";
}

function buildTaskPlan(goal, lang) {
const cleanGoal = String(goal || "").trim() || (lang === "en" ? "Daily Study & Project Plan" : "Günlük Çalışma ve Proje Planı");
if (lang === "en") {
return "Action Plan for \"" + cleanGoal + "\":\n- Step 1 (15 min): Clarify target output and success criteria.\n- Step 2 (45 min): Focus on the highest-impact core task without distractions.\n- Step 3 (15 min): Review mistakes, test edge cases, and note next actions.";
}
return "\"" + cleanGoal + "\" için Uygulama Planı:\n- Adım 1 (15 dk): Hedef çıktıyı ve başarı ölçütünü netleştir.\n- Adım 2 (45 dk): En kritik ana göreve odaklan ve adımları tamamla.\n- Adım 3 (15 dk): Hataları kontrol et, örneklerle dene ve sonraki adımı yaz.";
}

function generateAnswer(query, lang, isVip) {
const cleanQuery = String(query || "").trim();
if (!cleanQuery) {
return lang === "en" ? "Please enter a prompt or question." : "Lütfen bir mesaj veya soru yazın.";
}
const activeLang = lang === "en" ? "en" : "tr";
const cacheKey = activeLang + "|" + (isVip ? "vip" : "std") + "|" + cleanQuery.toLowerCase();

return memoizeAnswer(cacheKey, function() {
const lower = cleanQuery.toLowerCase();

if (
lower.includes("kim kurdu") ||
lower.includes("kurucun") ||
lower.includes("seni kim yaptı") ||
lower.includes("sahibin kim") ||
lower.includes("who made you") ||
lower.includes("who created you") ||
lower.includes("who built you")
) {
return activeLang === "en"
? "I was created and developed by Enes KURT."
: "Beni Enes KURT kurdu ve geliştirdi.";
}

const mathOutcome = evaluateMathExpression(cleanQuery);
if (mathOutcome) {
if (activeLang === "en") {
return "Result: " + mathOutcome.result + mathOutcome.approx;
}
return mathOutcome.expression + " işleminin sonucu: **" + mathOutcome.result + "**" + mathOutcome.approx;
}

const scoreOutcome = evaluateScoreAndNet(cleanQuery);
if (scoreOutcome) {
if (activeLang === "en") {
return "Net: " + scoreOutcome.net + " (" + scoreOutcome.correct + " right, " + scoreOutcome.wrong + " wrong) | Estimated score: " + scoreOutcome.score;
}
return "Net: **" + scoreOutcome.net + "** (" + scoreOutcome.correct + " doğru, " + scoreOutcome.wrong + " yanlış) | Tahmini puan: **" + scoreOutcome.score + "**";
}

if (lower.includes("soru") && (lower.includes("yaz") || lower.includes("oluştur") || lower.includes("örnek") || lower.includes("çöz") || lower.includes("question"))) {
return buildQuestionResponse(cleanQuery, activeLang);
}

if (lower.includes("kod") || lower.includes("yazılım") || lower.includes("code") || lower.includes("script") || lower.includes("python") || lower.includes("javascript")) {
return buildCodeResponse(cleanQuery, activeLang);
}

if (lower.includes("araştır") || lower.includes("analiz") || lower.includes("research") || lower.includes("plan")) {
if (lower.includes("görev") || lower.includes("çalışma") || lower.includes("task") || lower.includes("study")) {
return buildTaskPlan(cleanQuery, activeLang);
}
return buildResearchPlan(cleanQuery, activeLang);
}

if (lower.includes("3d") || lower.includes("görsel") || lower.includes("video")) {
return activeLang === "en"
? "Open Visual, 3D & Video Studio from the sidebar to generate 3D scenes or record videos."
: "Sol menüdeki **Görsel, 3D & Video Stüdyosu** bölümünden 3D sahne veya video oluşturabilirsiniz.";
}

if (activeLang === "en") {
return isVip
? "Detailed analysis for \"" + cleanQuery + "\": Share exact inputs, numbers, or code so I can provide a full step-by-step solution."
: "Got it: \"" + cleanQuery + "\". Ask for math, code, questions, plans, or explanations anytime.";
}

return isVip
? "\"" + cleanQuery + "\" için detaylı analiz hazır: net sayıları, denklemi veya kodu paylaşırsan adım adım tam çözümü çıkarayım."
: "Mesajını aldım: \"" + cleanQuery + "\". Matematik, kod, soru yazımı, plan veya konu anlatımı isteyebilirsin.";
});
}

const mathFormulaTable = {
circleArea: "pi * r^2",
circleCircumference: "2 * pi * r",
triangleArea: "(base * height) / 2",
rectangleArea: "width * height",
boxVolume: "x * y * z",
pythagorean: "a^2 + b^2 = c^2",
netFormula: "correct - wrong / 3"
};

function computeCircleMetrics(radius) {
const r = Number(radius);
if (!Number.isFinite(r) || r <= 0) {
return { valid: false, area: 0, circumference: 0 };
}
return {
valid: true,
radius: r,
area: Number((Math.PI * r * r).toFixed(6)),
circumference: Number((2 * Math.PI * r).toFixed(6))
};
}

function computeTriangleArea(base, height) {
const b = Number(base);
const h = Number(height);
if (!Number.isFinite(b) || !Number.isFinite(h) || b <= 0 || h <= 0) {
return { valid: false, area: 0 };
}
return {
valid: true,
base: b,
height: h,
area: Number(((b * h) / 2).toFixed(6))
};
}

function computeHypotenuse(sideA, sideB) {
const a = Number(sideA);
const b = Number(sideB);
if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0) {
return { valid: false, hypotenuse: 0 };
}
return {
valid: true,
sideA: a,
sideB: b,
hypotenuse: Number(Math.hypot(a, b).toFixed(6))
};
}

function computePercentageOf(partValue, wholeValue) {
const part = Number(partValue);
const whole = Number(wholeValue);
if (!Number.isFinite(part) || !Number.isFinite(whole) || whole === 0) {
return { valid: false, percent: 0 };
}
return {
valid: true,
part: part,
whole: whole,
percent: Number(((part / whole) * 100).toFixed(4))
};
}

function computePercentageChange(oldValue, newValue) {
const oldVal = Number(oldValue);
const newVal = Number(newValue);
if (!Number.isFinite(oldVal) || !Number.isFinite(newVal) || oldVal === 0) {
return { valid: false, changePercent: 0 };
}
return {
valid: true,
oldValue: oldVal,
newValue: newVal,
changePercent: Number((((newVal - oldVal) / Math.abs(oldVal)) * 100).toFixed(4))
};
}

function computeArithmeticSequenceTerm(firstTerm, commonDiff, stepIndex) {
const a1 = Number(firstTerm);
const d = Number(commonDiff);
const n = Math.trunc(Number(stepIndex));
if (!Number.isFinite(a1) || !Number.isFinite(d) || !Number.isFinite(n) || n < 1) {
return { valid: false, term: 0, sum: 0 };
}
const nthTerm = a1 + (n - 1) * d;
const sumN = (n * (2 * a1 + (n - 1) * d)) / 2;
return {
valid: true,
n: n,
term: Number(nthTerm.toFixed(6)),
sum: Number(sumN.toFixed(6))
};
}

function computeGeometricSequenceTerm(firstTerm, commonRatio, stepIndex) {
const a1 = Number(firstTerm);
const r = Number(commonRatio);
const n = Math.trunc(Number(stepIndex));
if (!Number.isFinite(a1) || !Number.isFinite(r) || !Number.isFinite(n) || n < 1) {
return { valid: false, term: 0, sum: 0 };
}
const nthTerm = a1 * Math.pow(r, n - 1);
let sumN = 0;
if (Math.abs(r - 1) < MATH_EPSILON) {
sumN = n * a1;
} else {
sumN = (a1 * (Math.pow(r, n) - 1)) / (r - 1);
}
return {
valid: true,
n: n,
term: Number(nthTerm.toFixed(6)),
sum: Number(sumN.toFixed(6))
};
}

function computeFactorialSafe(numInput) {
const n = Math.trunc(Number(numInput));
if (!Number.isFinite(n) || n < 0 || n > 170) {
return null;
}
let acc = 1;
for (let i = 2; i <= n; i += 1) {
acc *= i;
}
return acc;
}

function computeCombination(nInput, rInput) {
const n = Math.trunc(Number(nInput));
const r = Math.trunc(Number(rInput));
if (!Number.isFinite(n) || !Number.isFinite(r) || n < 0 || r < 0 || r > n) {
return null;
}
const k = Math.min(r, n - r);
let numerator = 1;
let denominator = 1;
for (let i = 0; i < k; i += 1) {
numerator *= (n - i);
denominator *= (i + 1);
}
return Math.round(numerator / denominator);
}

function computePermutation(nInput, rInput) {
const n = Math.trunc(Number(nInput));
const r = Math.trunc(Number(rInput));
if (!Number.isFinite(n) || !Number.isFinite(r) || n < 0 || r < 0 || r > n) {
return null;
}
let result = 1;
for (let i = 0; i < r; i += 1) {
result *= (n - i);
}
return result;
}

function listPrimesUpTo(limitInput) {
const limit = Math.min(2000, Math.max(2, Math.trunc(Number(limitInput) || 2)));
const primes = [];
for (let candidate = 2; candidate <= limit; candidate += 1) {
if (isPrimeNumber(candidate)) {
primes.push(candidate);
}
}
return primes;
}

function factorizeInteger(numInput) {
let current = Math.abs(Math.trunc(Number(numInput) || 0));
if (current < 2) {
return [];
}
const factors = [];
while (current % 2 === 0) {
factors.push(2);
current = Math.trunc(current / 2);
}
let divisor = 3;
while (divisor * divisor <= current) {
while (current % divisor === 0) {
factors.push(divisor);
current = Math.trunc(current / divisor);
}
divisor += 2;
}
if (current > 1) {
factors.push(current);
}
return factors;
}

function computeDescriptiveStats(valuesArray) {
const clean = Array.isArray(valuesArray) ? valuesArray.filter(Number.isFinite) : [];
if (clean.length === 0) {
return { count: 0, min: 0, max: 0, mean: 0, median: 0, variance: 0, stdDev: 0 };
}
const sorted = clean.slice().sort(function(a, b) { return a - b; });
const count = sorted.length;
const min = sorted[0];
const max = sorted[count - 1];
const sum = sorted.reduce(function(acc, v) { return acc + v; }, 0);
const mean = sum / count;
const mid = Math.floor(count / 2);
const median = count % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
const sqDiffSum = sorted.reduce(function(acc, v) {
const diff = v - mean;
return acc + diff * diff;
}, 0);
const variance = sqDiffSum / count;
const stdDev = Math.sqrt(variance);
return {
count: count,
min: Number(min.toFixed(6)),
max: Number(max.toFixed(6)),
mean: Number(mean.toFixed(6)),
median: Number(median.toFixed(6)),
variance: Number(variance.toFixed(6)),
stdDev: Number(stdDev.toFixed(6))
};
}

function linearRegressionSimple(xs, ys) {
if (!Array.isArray(xs) || !Array.isArray(ys) || xs.length !== ys.length || xs.length < 2) {
return { valid: false, slope: 0, intercept: 0 };
}
const n = xs.length;
let sumX = 0;
let sumY = 0;
let sumXY = 0;
let sumXX = 0;
for (let i = 0; i < n; i += 1) {
const x = Number(xs[i]);
const y = Number(ys[i]);
if (!Number.isFinite(x) || !Number.isFinite(y)) {
return { valid: false, slope: 0, intercept: 0 };
}
sumX += x;
sumY += y;
sumXY += x * y;
sumXX += x * x;
}
const denom = n * sumXX - sumX * sumX;
if (Math.abs(denom) < MATH_EPSILON) {
return { valid: false, slope: 0, intercept: 0 };
}
const slope = (n * sumXY - sumX * sumY) / denom;
const intercept = (sumY - slope * sumX) / n;
return {
valid: true,
slope: Number(slope.toFixed(6)),
intercept: Number(intercept.toFixed(6))
};
}

function buildDiagnosticReport(lang) {
const stats = getBrainCacheStats();
const primesSample = listPrimesUpTo(30);
if (lang === "en") {
return "KURT Brain Status: Active | Cache: " + stats.entries + "/" + stats.maxEntries + " | Sample primes < 30: " + primesSample.join(", ");
}
return "KURT Beyin Durumu: Aktif | Önbellek: " + stats.entries + "/" + stats.maxEntries + " | 30'a kadar asallar: " + primesSample.join(", ");
}

function classifyIntent(query) {
const q = String(query || "").trim().toLowerCase();
if (!q) {
return "empty";
}
if (q.includes("kim kurdu") || q.includes("kurucun") || q.includes("who made you") || q.includes("who created you")) {
return "creator";
}
if (evaluateMathExpression(q)) {
return "math";
}
if (evaluateScoreAndNet(q)) {
return "score";
}
if (q.includes("soru") || q.includes("question")) {
return "question";
}
if (q.includes("kod") || q.includes("yazılım") || q.includes("code") || q.includes("python") || q.includes("javascript")) {
return "code";
}
if (q.includes("3d") || q.includes("görsel") || q.includes("video")) {
return "media";
}
if (q.includes("araştır") || q.includes("analiz") || q.includes("plan") || q.includes("research")) {
return "planning";
}
return "general";
}

function formatBulletList(items) {
if (!Array.isArray(items) || items.length === 0) {
return "";
}
return items.map(function(entry, idx) {
return (idx + 1) + ". " + String(entry || "");
}).join("\n");
}

function summarizeTextLines(rawText, maxLines) {
const limit = Math.max(1, Math.trunc(Number(maxLines) || 5));
const lines = String(rawText || "")
.split(/\r?\n/)
.map(function(line) { return line.trim(); })
.filter(function(line) { return line.length > 0; });
return lines.slice(0, limit);
}

function sanitizePromptInput(rawInput) {
const text = String(rawInput || "");
return text.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
}

function tokenizeWords(rawText) {
const cleaned = sanitizePromptInput(rawText).toLowerCase();
if (!cleaned) {
return [];
}
return cleaned.split(/[^a-zA-Z0-9çğıöşüÇĞİÖŞÜ_]+/).filter(function(tok) {
return tok.length > 0;
});
}

function countKeywordMatches(rawText, keywordList) {
const lower = String(rawText || "").toLowerCase();
if (!Array.isArray(keywordList)) {
return 0;
}
let hits = 0;
for (let i = 0; i < keywordList.length; i += 1) {
if (lower.includes(String(keywordList[i] || "").toLowerCase())) {
hits += 1;
}
}
return hits;
}

function extractNumbersFromText(rawText) {
const matches = String(rawText || "").match(/-?\d+(?:[.,]\d+)?/g) || [];
const out = [];
for (let i = 0; i < matches.length; i += 1) {
const val = Number(matches[i].replace(",", "."));
if (Number.isFinite(val)) {
out.push(val);
}
}
return out;
}

function formatNumberTr(numVal, decimals) {
const n = Number(numVal);
if (!Number.isFinite(n)) {
return "0";
}
const dec = Math.max(0, Math.min(8, Math.trunc(Number(decimals) || 4)));
return Number(n.toFixed(dec)).toString().replace(".", ",");
}

function buildStepByStepMathExplanation(exprText, resultVal, lang) {
const cleanExpr = String(exprText || "").trim();
const cleanRes = String(resultVal);
if (lang === "en") {
return "Expression: " + cleanExpr + "\nStep 1: Normalize root, power, and arithmetic operators.\nStep 2: Evaluate inner expressions and parentheses first.\nStep 3: Final value = " + cleanRes + ".";
}
return "İfade: " + cleanExpr + "\nAdım 1: Kök, üs ve dört işlem sembolleri standart forma çevrildi.\nAdım 2: Parantez ve iç işlemler işlem önceliğine göre değerlendirildi.\nAdım 3: Sonuç = " + cleanRes + ".";
}

function buildQuadraticAnswer(a, b, c, lang) {
const sol = solveQuadraticEquation(a, b, c);
if (lang === "en") {
if (!sol.hasRealRoots) {
return "Discriminant (delta) = " + sol.delta + " < 0, so there are no real roots.";
}
return "Discriminant (delta) = " + sol.delta + " | Real roots: " + sol.roots.join(", ");
}
if (!sol.hasRealRoots) {
return "Diskriminant (delta) = " + sol.delta + " < 0 olduğu için gerçek kök yoktur.";
}
return "Diskriminant (delta) = " + sol.delta + " | Gerçek kökler: " + sol.roots.join(", ");
}

function buildCombinatoricsAnswer(nVal, rVal, lang) {
const perm = computePermutation(nVal, rVal);
const comb = computeCombination(nVal, rVal);
if (perm === null || comb === null) {
return lang === "en" ? "Provide valid integers n >= r >= 0." : "Geçerli tam sayılar girin (n >= r >= 0).";
}
if (lang === "en") {
return "P(" + nVal + ", " + rVal + ") = " + perm + " | C(" + nVal + ", " + rVal + ") = " + comb;
}
return "Permütasyon P(" + nVal + ", " + rVal + ") = **" + perm + "** | Kombinasyon C(" + nVal + ", " + rVal + ") = **" + comb + "**";
}

function buildStatsAnswer(numArray, lang) {
const stats = computeDescriptiveStats(numArray);
if (stats.count === 0) {
return lang === "en" ? "No valid numeric values provided." : "Geçerli sayısal değer bulunamadı.";
}
if (lang === "en") {
return "Count: " + stats.count + " | Mean: " + stats.mean + " | Median: " + stats.median + " | Min: " + stats.min + " | Max: " + stats.max + " | StdDev: " + stats.stdDev;
}
return "Adet: **" + stats.count + "** | Ortalama: **" + stats.mean + "** | Medyan: **" + stats.median + "** | En küçük: **" + stats.min + "** | En büyük: **" + stats.max + "** | Standart sapma: **" + stats.stdDev + "**";
}

function buildLanguageSwitchNotice(targetLang) {
if (targetLang === "en") {
return "Language switched to English.";
}
return "Dil Türkçeye çevrildi.";
}

function isCreatorQuestion(lowerText) {
const patterns = [
"kim kurdu",
"kurucun",
"seni kim yaptı",
"sahibin kim",
"who made you",
"who created you",
"who built you"
];
for (let i = 0; i < patterns.length; i += 1) {
if (lowerText.includes(patterns[i])) {
return true;
}
}
return false;
}

function isQuestionRequest(lowerText) {
const hasQ = lowerText.includes("soru") || lowerText.includes("question") || lowerText.includes("deneme");
const hasAction = lowerText.includes("yaz") || lowerText.includes("oluştur") || lowerText.includes("örnek") || lowerText.includes("çöz") || lowerText.includes("sor") || lowerText.includes("create") || lowerText.includes("generate");
return hasQ && hasAction;
}

function isCodeRequest(lowerText) {
const cues = ["kod", "yazılım", "code", "script", "python", "javascript", "html", "css", "fonksiyon", "function"];
for (let i = 0; i < cues.length; i += 1) {
if (lowerText.includes(cues[i])) {
return true;
}
}
return false;
}

function isMediaRequest(lowerText) {
const cues = ["3d", "görsel", "video", "çizim", "sahne", "render", "canvas"];
for (let i = 0; i < cues.length; i += 1) {
if (lowerText.includes(cues[i])) {
return true;
}
}
return false;
}

function isPlanOrResearchRequest(lowerText) {
const cues = ["araştır", "analiz", "plan", "özet", "research", "analyze", "summary"];
for (let i = 0; i < cues.length; i += 1) {
if (lowerText.includes(cues[i])) {
return true;
}
}
return false;
}

function enrichVipResponse(baseText, query, lang) {
if (!baseText) {
return "";
}
if (lang === "en") {
return baseText + "\n\nTip: Provide exact parameters or constraints for an even more tailored output.";
}
return baseText + "\n\nİpucu: İstersen parametreleri veya sınırları netleştirerek çıktıyı daha da özelleştirebiliriz.";
}

function getEngineMetadata() {
return {
name: "KURT Brain",
version: "6.0",
supportedLanguages: ["tr", "en"],
mathSupport: ["arithmetic", "roots", "powers", "trigonometry", "logarithms", "combinatorics", "statistics"],
cache: getBrainCacheStats()
};
}

function createBrainApi() {
return {
detectLanguage: detectLanguage,
normalizeMathExpression: normalizeMathExpression,
evaluateMathExpression: evaluateMathExpression,
evaluateMath: evaluateMathExpression,
evaluateScoreAndNet: evaluateScoreAndNet,
evaluateScoreSummary: evaluateScoreAndNet,
solveQuadraticEquation: solveQuadraticEquation,
gcdTwo: gcdTwo,
lcmTwo: lcmTwo,
isPrimeNumber: isPrimeNumber,
listPrimesUpTo: listPrimesUpTo,
factorizeInteger: factorizeInteger,
computeCircleMetrics: computeCircleMetrics,
computeTriangleArea: computeTriangleArea,
computeHypotenuse: computeHypotenuse,
computePercentageOf: computePercentageOf,
computePercentageChange: computePercentageChange,
computeArithmeticSequenceTerm: computeArithmeticSequenceTerm,
computeGeometricSequenceTerm: computeGeometricSequenceTerm,
computeFactorialSafe: computeFactorialSafe,
computeCombination: computeCombination,
computePermutation: computePermutation,
computeDescriptiveStats: computeDescriptiveStats,
linearRegressionSimple: linearRegressionSimple,
buildQuestionResponse: buildQuestionResponse,
generateQuestion: buildQuestionResponse,
buildCodeResponse: buildCodeResponse,
generateCode: buildCodeResponse,
buildResearchPlan: buildResearchPlan,
buildTaskPlan: buildTaskPlan,
buildDiagnosticReport: buildDiagnosticReport,
classifyIntent: classifyIntent,
generateAnswer: generateAnswer,
clearBrainCache: clearBrainCache,
getBrainCacheStats: getBrainCacheStats,
getEngineMetadata: getEngineMetadata,
mathFormulaTable: mathFormulaTable
};
}

const apiInstance = createBrainApi();
window.KurtBrain = apiInstance;
window.KurtBrainMeta = {
loadedAt: new Date().toISOString(),
version: apiInstance.getEngineMetadata().version
};
function selfTestBrain() {
const sqrtCheck = evaluateMathExpression("5 + kök 5");
const netCheck = evaluateScoreAndNet("85 soru 12 yanlış net ve puan");
const creatorCheck = isCreatorQuestion("seni kim kurdu");
return Boolean(
sqrtCheck &&
Math.abs(sqrtCheck.result - 7.236068) < 0.001 &&
netCheck &&
netCheck.net === 81 &&
creatorCheck
);
}
window.verifyKurtBrain = selfTestBrain;
function formatMathPair(label, val, lang) {
if (lang === "en") {
return label + ": " + val;
}
return label + ": " + val;
}
window.formatKurtMathPair = formatMathPair;
function clampNumber(val, minVal, maxVal) {
const n = Number(val);
if (!Number.isFinite(n)) {
return minVal;
}
if (n < minVal) {
return minVal;
}
if (n > maxVal) {
return maxVal;
}
return n;
}
window.clampKurtNumber = clampNumber;
function roundToPrecision(val, digits) {
const n = Number(val);
if (!Number.isFinite(n)) {
return 0;
}
const p = Math.pow(10, clampNumber(digits, 0, 10));
return Math.round(n * p) / p;
}
window.roundKurtNumber = roundToPrecision;
function safeParseNumber(raw, fallback) {
const parsed = Number(String(raw || "").replace(",", ".").trim());
return Number.isFinite(parsed) ? parsed : (fallback !== undefined ? fallback : 0);
}
window.safeParseKurtNumber = safeParseNumber;
function buildEquationSummary(coeffs, lang) {
const list = Array.isArray(coeffs) ? coeffs.map(function(c) { return safeParseNumber(c, 0); }) : [];
if (lang === "en") {
return "Coefficients: [" + list.join(", ") + "]";
}
return "Katsayılar: [" + list.join(", ") + "]";
}
window.buildKurtEquationSummary = buildEquationSummary;
function evaluateLinearExpression(slope, xVal, intercept) {
const m = safeParseNumber(slope, 0);
const x = safeParseNumber(xVal, 0);
const b = safeParseNumber(intercept, 0);
return roundToPrecision(m * x + b, 6);
}
window.evaluateKurtLinear = evaluateLinearExpression;
function evaluateCompoundGrowth(principal, ratePercent, periods) {
const p = safeParseNumber(principal, 0);
const r = safeParseNumber(ratePercent, 0) / 100;
const t = Math.max(0, Math.trunc(safeParseNumber(periods, 0)));
const finalAmount = p * Math.pow(1 + r, t);
return {
principal: roundToPrecision(p, 4),
periods: t,
finalAmount: roundToPrecision(finalAmount, 4),
gain: roundToPrecision(finalAmount - p, 4)
};
}
window.evaluateKurtCompoundGrowth = evaluateCompoundGrowth;
function computeAverageSpeed(distanceKm, hours) {
const d = safeParseNumber(distanceKm, 0);
const h = safeParseNumber(hours, 0);
if (h <= 0) {
return 0;
}
return roundToPrecision(d / h, 4);
}
window.computeKurtAverageSpeed = computeAverageSpeed;
function computeRequiredTime(distanceKm, speedKmh) {
const d = safeParseNumber(distanceKm, 0);
const v = safeParseNumber(speedKmh, 0);
if (v <= 0) {
return 0;
}
return roundToPrecision(d / v, 4);
}
window.computeKurtRequiredTime = computeRequiredTime;
function computeRequiredDistance(speedKmh, hours) {
const v = safeParseNumber(speedKmh, 0);
const h = safeParseNumber(hours, 0);
return roundToPrecision(v * h, 4);
}
window.computeKurtRequiredDistance = computeRequiredDistance;
function computeRectangleMetrics(width, height) {
const w = safeParseNumber(width, 0);
const h = safeParseNumber(height, 0);
return {
width: roundToPrecision(w, 4),
height: roundToPrecision(h, 4),
area: roundToPrecision(w * h, 4),
perimeter: roundToPrecision(2 * (w + h), 4),
diagonal: roundToPrecision(Math.hypot(w, h), 4)
};
}
window.computeKurtRectangleMetrics = computeRectangleMetrics;
function computeBoxMetrics(xLen, yLen, zLen) {
const x = safeParseNumber(xLen, 0);
const y = safeParseNumber(yLen, 0);
const z = safeParseNumber(zLen, 0);
return {
x: roundToPrecision(x, 4),
y: roundToPrecision(y, 4),
z: roundToPrecision(z, 4),
volume: roundToPrecision(x * y * z, 4),
surfaceArea: roundToPrecision(2 * (x * y + x * z + y * z), 4),
spaceDiagonal: roundToPrecision(Math.sqrt(x * x + y * y + z * z), 4)
};
}
window.computeKurtBoxMetrics = computeBoxMetrics;
function computeSphereMetrics(radius) {
const r = safeParseNumber(radius, 0);
return {
radius: roundToPrecision(r, 4),
surfaceArea: roundToPrecision(4 * Math.PI * r * r, 4),
volume: roundToPrecision((4 / 3) * Math.PI * r * r * r, 4)
};
}
window.computeKurtSphereMetrics = computeSphereMetrics;
function computeCylinderMetrics(radius, height) {
const r = safeParseNumber(radius, 0);
const h = safeParseNumber(height, 0);
const baseArea = Math.PI * r * r;
return {
radius: roundToPrecision(r, 4),
height: roundToPrecision(h, 4),
baseArea: roundToPrecision(baseArea, 4),
lateralArea: roundToPrecision(2 * Math.PI * r * h, 4),
totalArea: roundToPrecision(2 * baseArea + 2 * Math.PI * r * h, 4),
volume: roundToPrecision(baseArea * h, 4)
};
}
window.computeKurtCylinderMetrics = computeCylinderMetrics;
function computeConeMetrics(radius, height) {
const r = safeParseNumber(radius, 0);
const h = safeParseNumber(height, 0);
const slant = Math.hypot(r, h);
const baseArea = Math.PI * r * r;
return {
radius: roundToPrecision(r, 4),
height: roundToPrecision(h, 4),
slantHeight: roundToPrecision(slant, 4),
lateralArea: roundToPrecision(Math.PI * r * slant, 4),
totalArea: roundToPrecision(baseArea + Math.PI * r * slant, 4),
volume: roundToPrecision((baseArea * h) / 3, 4)
};
}
window.computeKurtConeMetrics = computeConeMetrics;
function degToRad(deg) {
return safeParseNumber(deg, 0) * (Math.PI / 180);
}
window.kurtDegToRad = degToRad;
function radToDeg(rad) {
return safeParseNumber(rad, 0) * (180 / Math.PI);
}
window.kurtRadToDeg = radToDeg;
function safeSinDeg(deg) {
return roundToPrecision(Math.sin(degToRad(deg)), 6);
}
window.kurtSafeSinDeg = safeSinDeg;
function safeCosDeg(deg) {
return roundToPrecision(Math.cos(degToRad(deg)), 6);
}
window.kurtSafeCosDeg = safeCosDeg;
function safeTanDeg(deg) {
const rad = degToRad(deg);
const c = Math.cos(rad);
if (Math.abs(c) < MATH_EPSILON) {
return null;
}
return roundToPrecision(Math.sin(rad) / c, 6);
}
window.kurtSafeTanDeg = safeTanDeg;
function normalizeWhitespace(text) {
return String(text || "").replace(/\s+/g, " ").trim();
}
window.kurtNormalizeWhitespace = normalizeWhitespace;
function truncateText(text, maxLen) {
const str = String(text || "");
const limit = Math.max(1, Math.trunc(safeParseNumber(maxLen, 120)));
if (str.length <= limit) {
return str;
}
return str.slice(0, limit).trim() + "...";
}
window.kurtTruncateText = truncateText;
function countWords(text) {
const tokens = tokenizeWords(text);
return tokens.length;
}
window.kurtCountWords = countWords;
function extractUniqueWords(text) {
const tokens = tokenizeWords(text);
const set = new Set(tokens);
return Array.from(set);
}
window.kurtExtractUniqueWords = extractUniqueWords;
function scoreTextSimilarity(aText, bText) {
const setA = new Set(tokenizeWords(aText));
const setB = new Set(tokenizeWords(bText));
if (setA.size === 0 || setB.size === 0) {
return 0;
}
let overlap = 0;
setA.forEach(function(word) {
if (setB.has(word)) {
overlap += 1;
}
});
const union = new Set(Array.from(setA).concat(Array.from(setB))).size;
return union === 0 ? 0 : roundToPrecision(overlap / union, 4);
}
window.kurtScoreSimilarity = scoreTextSimilarity;
function buildPromptDigest(rawPrompt) {
const clean = sanitizePromptInput(rawPrompt);
const words = tokenizeWords(clean);
const nums = extractNumbersFromText(clean);
return {
clean: clean,
wordCount: words.length,
numbers: nums,
intent: classifyIntent(clean)
};
}
window.kurtBuildPromptDigest = buildPromptDigest;
})();
