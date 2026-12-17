(function() {
const CODE_STORAGE_KEY = "kurt_code_engine_v11";
const MAX_CODE_SNIPPETS = 60;
const MAX_SOURCE_CHARS = 50000;
const DEFAULT_LANGUAGE = "javascript";

let currentLanguage = DEFAULT_LANGUAGE;
let snippetHistory = [];
let totalGeneratedCount = 0;
let totalAuditsCount = 0;
let lastGeneratedCode = "";
let lastAuditReport = null;
let lastErrorText = "";

function runSafe(fn, fallbackVal) {
try {
return fn();
} catch (err) {
lastErrorText = String(err && err.message ? err.message : err || "code_error");
return fallbackVal;
}
}

function clampCodeNum(val, minVal, maxVal, fallbackVal) {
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

function sanitizeCodeText(rawText, maxLen) {
const limit = clampCodeNum(maxLen, 1, MAX_SOURCE_CHARS, MAX_SOURCE_CHARS);
return String(rawText || "")
.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
.slice(0, limit);
}

function normalizeLanguageKey(rawLang) {
const low = String(rawLang || "").toLowerCase().trim();
if (low.includes("py")) {
return "python";
}
if (low.includes("html") || low.includes("css") || low.includes("web")) {
return "html";
}
if (low.includes("ts") || low.includes("typescript")) {
return "typescript";
}
if (low.includes("c++") || low.includes("cpp")) {
return "cpp";
}
return "javascript";
}

function readCodeStorage(key, fallbackVal) {
return runSafe(function() {
const raw = localStorage.getItem(key);
if (!raw) {
return fallbackVal;
}
const parsed = JSON.parse(raw);
return parsed !== null && parsed !== undefined ? parsed : fallbackVal;
}, fallbackVal);
}

function writeCodeStorage(key, dataVal) {
return runSafe(function() {
localStorage.setItem(key, JSON.stringify(dataVal));
return true;
}, false);
}

function restoreCodeState() {
const saved = readCodeStorage(CODE_STORAGE_KEY, null);
if (!saved || typeof saved !== "object") {
return false;
}
currentLanguage = normalizeLanguageKey(saved.language || DEFAULT_LANGUAGE);
totalGeneratedCount = Math.max(0, Number(saved.totalGenerated) || 0);
totalAuditsCount = Math.max(0, Number(saved.totalAudits) || 0);
lastGeneratedCode = sanitizeCodeText(saved.lastCode || "", MAX_SOURCE_CHARS);
if (Array.isArray(saved.snippets)) {
snippetHistory = saved.snippets.slice(0, MAX_CODE_SNIPPETS);
}
return true;
}

function persistCodeState() {
writeCodeStorage(CODE_STORAGE_KEY, {
language: currentLanguage,
totalGenerated: totalGeneratedCount,
totalAudits: totalAuditsCount,
lastCode: lastGeneratedCode.slice(0, 12000),
snippets: snippetHistory.slice(0, MAX_CODE_SNIPPETS)
});
}

function buildJavaScriptTemplate(goalText, isEn) {
const g = String(goalText || "").toLowerCase();
if (g.includes("asal") || g.includes("prime")) {
return isEn
? "function isPrimeNumber(n) {\n  const val = Math.trunc(Number(n));\n  if (!Number.isFinite(val) || val < 2) return false;\n  if (val === 2) return true;\n  if (val % 2 === 0) return false;\n  const limit = Math.floor(Math.sqrt(val));\n  for (let d = 3; d <= limit; d += 2) {\n    if (val % d === 0) return false;\n  }\n  return true;\n}"
: "function asalSayiMi(sayi) {\n  const n = Math.trunc(Number(sayi));\n  if (!Number.isFinite(n) || n < 2) return false;\n  if (n === 2) return true;\n  if (n % 2 === 0) return false;\n  const sinir = Math.floor(Math.sqrt(n));\n  for (let bolen = 3; bolen <= sinir; bolen += 2) {\n    if (n % bolen === 0) return false;\n  }\n  return true;\n}";
}
if (g.includes("sırala") || g.includes("sort")) {
return isEn
? "function sortNumbersAsc(list) {\n  const arr = Array.isArray(list) ? list.filter(Number.isFinite) : [];\n  return arr.slice().sort((a, b) => a - b);\n}"
: "function sayilariSirala(dizi) {\n  const liste = Array.isArray(dizi) ? dizi.filter(Number.isFinite) : [];\n  return liste.slice().sort((a, b) => a - b);\n}";
}
return isEn
? "function processSafeRecords(records) {\n  const items = Array.isArray(records) ? records : [];\n  const valid = items.filter((item) => item !== null && typeof item === \"object\");\n  return {\n    total: items.length,\n    validCount: valid.length,\n    items: valid\n  };\n}"
: "function guvenliKayitIsle(kayitlar) {\n  const liste = Array.isArray(kayitlar) ? kayitlar : [];\n  const gecerli = liste.filter((k) => k !== null && typeof k === \"object\");\n  return {\n    toplam: liste.length,\n    gecerliSayisi: gecerli.length,\n    kayitlar: gecerli\n  };\n}";
}

function buildPythonTemplate(goalText, isEn) {
const g = String(goalText || "").toLowerCase();
if (g.includes("asal") || g.includes("prime")) {
return "import math\n\ndef is_prime(num: int) -> bool:\n    n = int(num)\n    if n < 2:\n        return False\n    if n == 2:\n        return True\n    if n % 2 == 0:\n        return False\n    limit = math.isqrt(n)\n    for divisor in range(3, limit + 1, 2):\n        if n % divisor == 0:\n            return False\n    return True";
}
if (g.includes("sırala") || g.includes("sort")) {
return "def sort_numeric_values(values):\n    clean = [float(v) for v in values if isinstance(v, (int, float)) and not isinstance(v, bool)]\n    return sorted(clean)";
}
return isEn
? "def summarize_values(values):\n    clean = [float(v) for v in values if isinstance(v, (int, float)) and not isinstance(v, bool)]\n    if not clean:\n        return {\"count\": 0, \"min\": 0.0, \"max\": 0.0, \"avg\": 0.0}\n    return {\n        \"count\": len(clean),\n        \"min\": round(min(clean), 4),\n        \"max\": round(max(clean), 4),\n        \"avg\": round(sum(clean) / len(clean), 4)\n    }"
: "def deger_ozeti_cikar(sayilar):\n    temiz = [float(s) for s in sayilar if isinstance(s, (int, float)) and not isinstance(s, bool)]\n    if not temiz:\n        return {\"adet\": 0, \"en_kucuk\": 0.0, \"en_buyuk\": 0.0, \"ortalama\": 0.0}\n    return {\n        \"adet\": len(temiz),\n        \"en_kucuk\": round(min(temiz), 4),\n        \"en_buyuk\": round(max(temiz), 4),\n        \"ortalama\": round(sum(temiz) / len(temiz), 4)\n    }";
}

function buildHtmlTemplate(goalText, isEn) {
const titleLabel = sanitizeCodeText(goalText, 60) || (isEn ? "KURT Module Panel" : "KURT Modül Paneli");
return "<section class=\"kurt-panel\">\n  <header class=\"kurt-panel-header\">\n    <h2>" + titleLabel + "</h2>\n  </header>\n  <div class=\"kurt-panel-body\">\n    <p>" + (isEn ? "Structured and responsive component." : "Düzenli ve duyarlı arayüz bileşeni.") + "</p>\n  </div>\n</section>";
}

function buildTypeScriptTemplate(goalText, isEn) {
const namePart = sanitizeCodeText(goalText, 40) || "KurtMetric";
return "export interface " + namePart.replace(/[^a-zA-Z0-9]/g, "") + "Result {\n  ok: boolean;\n  value: number;\n  note: string;\n}\n\nexport function computeMetric(inputVal: number): MetricResult {\n  const safeVal = Number.isFinite(inputVal) ? inputVal : 0;\n  return {\n    ok: Number.isFinite(inputVal),\n    value: safeVal,\n    note: \"" + (isEn ? "Computed safely" : "Güvenli hesaplandı") + "\"\n  };\n}";
}

function buildCppTemplate(goalText, isEn) {
return "#include <iostream>\n#include <vector>\n\nint sumValues(const std::vector<int>& items) {\n    int total = 0;\n    for (int v : items) {\n        total += v;\n    }\n    return total;\n}\n\nint main() {\n    std::vector<int> sample = {10, 20, 30};\n    std::cout << \"Sum: \" << sumValues(sample) << \"\\n\";\n    return 0;\n}";
}

function generateCodeSnippet(langOrGoal, goalOrLang) {
return runSafe(function() {
const firstStr = String(langOrGoal || "");
const secondStr = String(goalOrLang || "");
let chosenLang = currentLanguage;
let goalDesc = firstStr;
let isEn = false;

if (["javascript", "js", "python", "py", "html", "css", "typescript", "ts", "cpp", "c++"].includes(firstStr.toLowerCase().trim())) {
chosenLang = normalizeLanguageKey(firstStr);
goalDesc = secondStr || "veri işleme";
} else {
const lowFirst = firstStr.toLowerCase();
if (lowFirst.includes("python")) chosenLang = "python";
else if (lowFirst.includes("html") || lowFirst.includes("css")) chosenLang = "html";
else if (lowFirst.includes("typescript") || lowFirst.includes("ts")) chosenLang = "typescript";
else if (lowFirst.includes("c++") || lowFirst.includes("cpp")) chosenLang = "cpp";
else if (lowFirst.includes("javascript") || lowFirst.includes("js")) chosenLang = "javascript";

if (secondStr.toLowerCase() === "en" || /\b(write|create|generate|function|sort|prime|code)\b/i.test(firstStr)) {
isEn = secondStr.toLowerCase() === "en" || !/[çğıöşüÇĞİÖŞÜ]/.test(firstStr);
}
}

currentLanguage = chosenLang;
let codeOut = "";
if (chosenLang === "python") {
codeOut = buildPythonTemplate(goalDesc, isEn);
} else if (chosenLang === "html") {
codeOut = buildHtmlTemplate(goalDesc, isEn);
} else if (chosenLang === "typescript") {
codeOut = buildTypeScriptTemplate(goalDesc, isEn);
} else if (chosenLang === "cpp") {
codeOut = buildCppTemplate(goalDesc, isEn);
} else {
codeOut = buildJavaScriptTemplate(goalDesc, isEn);
}

lastGeneratedCode = codeOut;
totalGeneratedCount += 1;
snippetHistory.unshift({
id: "snip_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
language: chosenLang,
goal: sanitizeCodeText(goalDesc, 120),
lineCount: codeOut.split(/\r?\n/).length,
createdAt: new Date().toLocaleString("tr-TR")
});
if (snippetHistory.length > MAX_CODE_SNIPPETS) {
snippetHistory = snippetHistory.slice(0, MAX_CODE_SNIPPETS);
}
persistCodeState();
return codeOut;
}, "");
}

function auditCodeSource(rawSource) {
return runSafe(function() {
const src = sanitizeCodeText(rawSource, MAX_SOURCE_CHARS);
const lines = src.split(/\r?\n/);
let parenBalance = 0;
let braceBalance = 0;
let bracketBalance = 0;
let parenMismatches = 0;
let braceMismatches = 0;
let bracketMismatches = 0;

for (let i = 0; i < src.length; i += 1) {
const ch = src[i];
if (ch === "(") parenBalance += 1;
else if (ch === ")") {
parenBalance -= 1;
if (parenBalance < 0) {
parenMismatches += 1;
parenBalance = 0;
}
} else if (ch === "{") braceBalance += 1;
else if (ch === "}") {
braceBalance -= 1;
if (braceBalance < 0) {
braceMismatches += 1;
braceBalance = 0;
}
} else if (ch === "[") bracketBalance += 1;
else if (ch === "]") {
bracketBalance -= 1;
if (bracketBalance < 0) {
bracketMismatches += 1;
bracketBalance = 0;
}
}
}

const totalUnclosed = Math.abs(parenBalance) + Math.abs(braceBalance) + Math.abs(bracketBalance) + parenMismatches + braceMismatches + bracketMismatches;
const nonEmptyLines = lines.filter(function(l) { return l.trim().length > 0; }).length;
const hasEvalDanger = /\beval\s*\(|\bnew\s+Function\s*\(/i.test(src);
const isBalanced = totalUnclosed === 0;

const report = {
lineCount: lines.length,
nonEmptyLines: nonEmptyLines,
charCount: src.length,
parenBalance: parenBalance,
braceBalance: braceBalance,
bracketBalance: bracketBalance,
totalUnclosed: totalUnclosed,
hasEvalDanger: hasEvalDanger,
isBalanced: isBalanced,
summaryText: (isBalanced ? "Parantez ve blok yapısı dengeli." : "Parantez veya blok dengesizliği tespit edildi.") +
" | Satır: " + lines.length +
" | (): " + parenBalance +
" | {}: " + braceBalance +
" | []: " + bracketBalance +
(hasEvalDanger ? " | Uyarı: dinamik kod çalıştırma ifadesi var." : " | Dinamik çalıştırma riski yok.")
};

lastAuditReport = report;
totalAuditsCount += 1;
persistCodeState();
return report;
}, {
lineCount: 0,
nonEmptyLines: 0,
charCount: 0,
parenBalance: 0,
braceBalance: 0,
bracketBalance: 0,
totalUnclosed: 0,
hasEvalDanger: false,
isBalanced: false,
summaryText: "Denetim yapılamadı."
});
}

function normalizeIndentation(rawSource, indentSpaces) {
const spaces = clampCodeNum(indentSpaces || 2, 1, 8, 2);
const unitIndent = " ".repeat(spaces);
const lines = sanitizeCodeText(rawSource, MAX_SOURCE_CHARS).split(/\r?\n/);
let level = 0;
const formatted = [];

for (let i = 0; i < lines.length; i += 1) {
const trimmed = lines[i].trim();
if (!trimmed) {
formatted.push("");
continue;
}
if (/^[}\]\)]/.test(trimmed)) {
level = Math.max(0, level - 1);
}
formatted.push(unitIndent.repeat(level) + trimmed);
if (/[\{\[\(]\s*$/.test(trimmed) && !/[}\]\)]\s*;?\s*$/.test(trimmed)) {
level += 1;
}
}
return formatted.join("\n");
}

function stripEmptyLines(rawSource) {
const lines = sanitizeCodeText(rawSource, MAX_SOURCE_CHARS).split(/\r?\n/);
return lines.filter(function(line) {
return line.trim().length > 0;
}).join("\n");
}

function countCodeLines(rawSource) {
const src = String(rawSource || "");
if (!src) {
return 0;
}
return src.split(/\r?\n/).length;
}

function extractFunctionSignatures(rawSource) {
const src = sanitizeCodeText(rawSource, MAX_SOURCE_CHARS);
const lines = src.split(/\r?\n/);
const found = [];
for (let i = 0; i < lines.length; i += 1) {
const line = lines[i].trim();
if (/^(function\s+[a-zA-Z0-9_]+\s*\(|async\s+function\s+[a-zA-Z0-9_]+\s*\(|def\s+[a-zA-Z0-9_]+\s*\(|export\s+function\s+[a-zA-Z0-9_]+\s*\()/.test(line)) {
found.push({
lineNumber: i + 1,
signature: line.slice(0, 120)
});
}
}
return found;
}

function getCodeEngineStats() {
return {
language: currentLanguage,
totalGenerated: totalGeneratedCount,
totalAudits: totalAuditsCount,
snippetCount: snippetHistory.length,
hasLastCode: Boolean(lastGeneratedCode),
lastAuditBalanced: lastAuditReport ? Boolean(lastAuditReport.isBalanced) : null,
lastError: lastErrorText
};
}

function getSnippetHistory() {
return snippetHistory.slice();
}

function clearSnippetHistory() {
snippetHistory = [];
lastGeneratedCode = "";
lastAuditReport = null;
persistCodeState();
return true;
}

function resetCodeEngine() {
currentLanguage = DEFAULT_LANGUAGE;
snippetHistory = [];
totalGeneratedCount = 0;
totalAuditsCount = 0;
lastGeneratedCode = "";
lastAuditReport = null;
lastErrorText = "";
localStorage.removeItem(CODE_STORAGE_KEY);
return true;
}

function bindCodeStudioUi() {
runSafe(function() {
const genBtn = document.getElementById("btn-generate-code-modal");
const auditBtn = document.getElementById("btn-audit-code-modal");
const langSelect = document.getElementById("code-lang-select");
const goalInput = document.getElementById("code-goal-input");
const editorArea = document.getElementById("code-editor-area");
const auditBox = document.getElementById("code-audit-box");

if (langSelect) {
langSelect.addEventListener("change", function() {
currentLanguage = normalizeLanguageKey(langSelect.value);
persistCodeState();
});
}

if (genBtn && editorArea) {
genBtn.addEventListener("click", function() {
const langVal = langSelect ? langSelect.value : currentLanguage;
const goalVal = goalInput && goalInput.value.trim() ? goalInput.value.trim() : "veri analizi";
const outCode = generateCodeSnippet(langVal, goalVal);
editorArea.value = outCode;
if (auditBox) {
const rep = auditCodeSource(outCode);
auditBox.textContent = rep.summaryText;
}
});
}

if (auditBtn && editorArea && auditBox) {
auditBtn.addEventListener("click", function() {
const rep = auditCodeSource(editorArea.value);
auditBox.textContent = rep.summaryText;
});
}

if (editorArea && lastGeneratedCode && !editorArea.value) {
editorArea.value = lastGeneratedCode;
}
});
}

function initCodeEngine() {
restoreCodeState();
if (document.readyState === "loading") {
document.addEventListener("DOMContentLoaded", bindCodeStudioUi);
} else {
bindCodeStudioUi();
}
}

initCodeEngine();

window.KurtCode = {
generate: generateCodeSnippet,
generateCode: generateCodeSnippet,
audit: auditCodeSource,
auditCode: auditCodeSource,
formatIndent: normalizeIndentation,
stripEmptyLines: stripEmptyLines,
countLines: countCodeLines,
extractFunctions: extractFunctionSignatures,
getStats: getCodeEngineStats,
getSnippets: getSnippetHistory,
clearSnippets: clearSnippetHistory,
resetEngine: resetCodeEngine,
normalizeLanguage: normalizeLanguageKey
};

window.KurtCodeMeta = {
version: "11.0",
loadedAt: new Date().toISOString()
};
function verifyKurtCodeEngine() {
const sample = generateCodeSnippet("javascript", "asal sayı kontrolü");
const rep = auditCodeSource(sample);
return Boolean(sample && rep && rep.isBalanced);
}
window.verifyKurtCodeEngine = verifyKurtCodeEngine;
function getSupportedCodeLanguages() {
return ["javascript", "python", "html", "typescript", "cpp"];
}
window.getKurtSupportedCodeLanguages = getSupportedCodeLanguages;
function isCodeLanguageSupported(langKey) {
return getSupportedCodeLanguages().includes(normalizeLanguageKey(langKey));
}
window.isKurtCodeLanguageSupported = isCodeLanguageSupported;
function getLastGeneratedCodeText() {
return lastGeneratedCode;
}
window.getKurtLastGeneratedCode = getLastGeneratedCodeText;
function getLastCodeAuditSummary() {
return lastAuditReport ? lastAuditReport.summaryText : "";
}
window.getKurtLastCodeAuditSummary = getLastCodeAuditSummary;
function getTotalGeneratedCodeCount() {
return totalGeneratedCount;
}
window.getKurtTotalGeneratedCodeCount = getTotalGeneratedCodeCount;
function getTotalCodeAuditsCount() {
return totalAuditsCount;
}
window.getKurtTotalCodeAuditsCount = getTotalCodeAuditsCount;
function getLastCodeErrorText() {
return lastErrorText;
}
window.getKurtLastCodeError = getLastCodeErrorText;
function countFunctionsInCode(rawSource) {
return extractFunctionSignatures(rawSource).length;
}
window.countKurtFunctionsInCode = countFunctionsInCode;
function searchSnippetsByGoal(queryText) {
const q = String(queryText || "").toLowerCase().trim();
if (!q) {
return [];
}
return snippetHistory.filter(function(item) {
return String(item.goal || "").toLowerCase().includes(q) || String(item.language || "").toLowerCase().includes(q);
});
}
window.searchKurtSnippets = searchSnippetsByGoal;
function exportCodeEngineJson() {
return JSON.stringify({
exportedAt: new Date().toISOString(),
stats: getCodeEngineStats(),
snippets: snippetHistory,
lastAudit: lastAuditReport
}, null, 2);
}
window.exportKurtCodeEngineJson = exportCodeEngineJson;
function buildCodeMetricsLine() {
return "Dil: " + currentLanguage + " | Üretilen: " + totalGeneratedCount + " | Denetlenen: " + totalAuditsCount;
}
window.buildKurtCodeMetricsLine = buildCodeMetricsLine;
function pingCodeEngine() {
return {
alive: true,
version: "11.0",
language: currentLanguage
};
}
window.pingKurtCodeEngine = pingCodeEngine;
})();
