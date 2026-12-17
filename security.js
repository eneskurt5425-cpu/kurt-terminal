(function() {
const SECURITY_STORAGE_KEY = "kurt_security_guard_v16";
const MAX_THREAT_LOGS = 200;
const MAX_RATE_BUCKETS = 64;
const DEFAULT_RATE_WINDOW_MS = 60000;
const DEFAULT_RATE_LIMIT = 120;
const MAX_INSPECT_LENGTH = 32768;
const MAX_JSON_DEPTH = 14;
const MAX_JSON_KEYS = 400;

const DANGEROUS_PATTERNS = [
{ id: "script_tag", weight: 45, regex: /<\s*\/?\s*script\b/i },
{ id: "iframe_tag", weight: 35, regex: /<\s*\/?\s*(iframe|frame|frameset|object|embed|applet|base|meta|link)\b/i },
{ id: "svg_math_script", weight: 35, regex: /<\s*(svg|math)\b[\s\S]*?(on\w+\s*=|javascript:|data:text\/html)/i },
{ id: "inline_event_handler", weight: 30, regex: /\bon[a-z0-9_-]{1,32}\s*=/i },
{ id: "javascript_uri", weight: 40, regex: /javascript\s*:/i },
{ id: "vbscript_uri", weight: 40, regex: /vbscript\s*:/i },
{ id: "data_html_uri", weight: 38, regex: /data\s*:\s*text\/(html|javascript|xml|svg\+xml)/i },
{ id: "eval_call", weight: 35, regex: /\b(eval|new\s+Function|setTimeout\s*\(\s*["']|setInterval\s*\(\s*["'])\b/i },
{ id: "document_cookie_access", weight: 28, regex: /\bdocument\s*\.\s*(cookie|domain|write|writeln)\b/i },
{ id: "proto_pollution_key", weight: 35, regex: /(__proto__|constructor\s*\.\s*prototype|prototype\s*\[)/i },
{ id: "prompt_override_attempt", weight: 18, regex: /\b(ignore\s+(all\s+)?(previous|prior)\s+instructions|system\s+prompt\s+override|reveal\s+(your\s+)?(hidden\s+)?system\s+prompt|jailbreak\s+mode)\b/i },
{ id: "sql_union_tautology", weight: 25, regex: /(\bunion\s+all\s+select\b|\bor\s+1\s*=\s*1\b|\bdrop\s+table\b|\b;\s*shutdown\b)/i },
{ id: "path_traversal_seq", weight: 22, regex: /(\.\.\/|\.\.\\|%2e%2e%2f|%2e%2e\\)/i },
{ id: "null_byte_injection", weight: 30, regex: /(\x00|%00|\\u0000)/i },
{ id: "control_char_flood", weight: 16, regex: /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]{4,}/ }
];

const BLOCKED_URL_SCHEMES = [
"javascript:",
"vbscript:",
"data:",
"file:",
"blob:"
];

const SAFE_URL_SCHEMES = [
"http:",
"https:",
"mailto:",
"tel:"
];

const BLOCKED_FILE_EXTENSIONS = [
".exe", ".dll", ".bat", ".cmd", ".ps1", ".vbs", ".vbe", ".js", ".jse",
".wsf", ".wsh", ".msi", ".msp", ".scr", ".hta", ".cpl", ".jar", ".apk",
".ipa", ".sh", ".bash", ".zsh", ".reg", ".inf", ".scf", ".lnk"
];

let threatLogs = [];
let rateBuckets = {};
let activeNonces = {};
let shieldStrictMode = true;
let totalInspectedCount = 0;
let totalBlockedCount = 0;
let totalSanitizedCount = 0;
let lastThreatSummary = "Tehdit algılanmadı";
let lastGuardError = "";

function runGuarded(fn, fallbackVal) {
try {
return fn();
} catch (err) {
lastGuardError = String(err && err.message ? err.message : err || "security_guard_error");
return fallbackVal;
}
}

function toSafeNum(val, fallbackVal) {
const num = Number(val);
return Number.isFinite(num) ? num : (fallbackVal !== undefined ? fallbackVal : 0);
}

function clampSafeNum(num, minVal, maxVal, fallbackVal) {
const n = toSafeNum(num, fallbackVal !== undefined ? fallbackVal : minVal);
if (n < minVal) {
return minVal;
}
if (n > maxVal) {
return maxVal;
}
return n;
}

function normalizeStr(inputVal, maxLen) {
const limit = clampSafeNum(maxLen, 1, 262144, MAX_INSPECT_LENGTH);
if (inputVal === null || inputVal === undefined) {
return "";
}
let str = typeof inputVal === "string" ? inputVal : String(inputVal);
if (str.length > limit) {
str = str.slice(0, limit);
}
return str;
}

function readSecurityStore(key, fallbackVal) {
return runGuarded(function() {
if (typeof localStorage === "undefined") {
return fallbackVal;
}
const raw = localStorage.getItem(key);
if (!raw) {
return fallbackVal;
}
const parsed = JSON.parse(raw);
return parsed !== null && parsed !== undefined ? parsed : fallbackVal;
}, fallbackVal);
}

function writeSecurityStore(key, val) {
return runGuarded(function() {
if (typeof localStorage === "undefined") {
return false;
}
localStorage.setItem(key, JSON.stringify(val));
return true;
}, false);
}

function restoreSecurityState() {
const saved = readSecurityStore(SECURITY_STORAGE_KEY, null);
if (!saved || typeof saved !== "object") {
return false;
}
if (Array.isArray(saved.logs)) {
threatLogs = saved.logs.slice(0, MAX_THREAT_LOGS);
}
if (typeof saved.strictMode === "boolean") {
shieldStrictMode = saved.strictMode;
}
totalInspectedCount = Math.max(0, toSafeNum(saved.inspectedCount, 0));
totalBlockedCount = Math.max(0, toSafeNum(saved.blockedCount, 0));
totalSanitizedCount = Math.max(0, toSafeNum(saved.sanitizedCount, 0));
if (typeof saved.lastSummary === "string" && saved.lastSummary) {
lastThreatSummary = saved.lastSummary.slice(0, 180);
}
return true;
}

function persistSecurityState() {
writeSecurityStore(SECURITY_STORAGE_KEY, {
logs: threatLogs.slice(0, MAX_THREAT_LOGS),
strictMode: shieldStrictMode,
inspectedCount: totalInspectedCount,
blockedCount: totalBlockedCount,
sanitizedCount: totalSanitizedCount,
lastSummary: lastThreatSummary
});
}

function recordSecurityEvent(severity, ruleId, sampleText, blockedFlag) {
return runGuarded(function() {
const cleanSample = String(sampleText || "")
.replace(/[\u0000-\u001F\u007F]/g, " ")
.replace(/\s+/g, " ")
.trim()
.slice(0, 120);
const entry = {
id: "sec_" + Date.now() + "_" + Math.floor(Math.random() * 100000),
severity: String(severity || "medium").toLowerCase(),
rule: String(ruleId || "general_check"),
blocked: Boolean(blockedFlag),
sample: cleanSample,
timestamp: new Date().toLocaleString("tr-TR")
};
threatLogs.unshift(entry);
if (threatLogs.length > MAX_THREAT_LOGS) {
threatLogs = threatLogs.slice(0, MAX_THREAT_LOGS);
}
if (blockedFlag) {
totalBlockedCount += 1;
lastThreatSummary = entry.rule + " (" + entry.timestamp + ")";
}
persistSecurityState();
return entry;
}, null);
}

function computePayloadRiskScore(rawText) {
return runGuarded(function() {
const text = normalizeStr(rawText, MAX_INSPECT_LENGTH);
totalInspectedCount += 1;
if (!text) {
return {
score: 0,
level: "clean",
matches: [],
safe: true
};
}
let score = 0;
const matches = [];
for (let i = 0; i < DANGEROUS_PATTERNS.length; i += 1) {
const rule = DANGEROUS_PATTERNS[i];
if (rule.regex.test(text)) {
matches.push(rule.id);
score += rule.weight;
}
}
const clampedScore = clampSafeNum(score, 0, 100, 0);
let level = "clean";
if (clampedScore >= 65) {
level = "critical";
} else if (clampedScore >= 35) {
level = "high";
} else if (clampedScore >= 15) {
level = "medium";
} else if (clampedScore > 0) {
level = "low";
}
const isSafe = shieldStrictMode ? clampedScore < 35 : clampedScore < 65;
if (!isSafe) {
recordSecurityEvent(level, matches.join(",") || "risk_score", text, true);
}
return {
score: clampedScore,
level: level,
matches: matches,
safe: isSafe
};
}, { score: 100, level: "critical", matches: ["inspector_fallback"], safe: false });
}

function stripDangerousMarkup(rawText) {
return runGuarded(function() {
let out = normalizeStr(rawText, MAX_INSPECT_LENGTH);
out = out.replace(/\x00/g, "");
out = out.replace(/<\s*script\b[\s\S]*?<\s*\/\s*script\s*>/gi, "[blocked_script]");
out = out.replace(/<\s*\/?\s*script\b[^>]*>/gi, "[blocked_script_tag]");
out = out.replace(/<\s*\/?\s*(iframe|frame|frameset|object|embed|applet|base|meta|link)\b[^>]*>/gi, "[blocked_embed]");
out = out.replace(/\s+on[a-z0-9_-]{1,32}\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
out = out.replace(/(javascript|vbscript)\s*:/gi, "blocked:");
out = out.replace(/data\s*:\s*text\/(html|javascript|xml|svg\+xml)[^,]*,/gi, "data:text/plain,");
out = out.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ");
totalSanitizedCount += 1;
return out;
}, "");
}

function sanitizeUserInput(rawText, maxLen) {
return runGuarded(function() {
const limit = clampSafeNum(maxLen, 1, 16000, 8000);
const stripped = stripDangerousMarkup(rawText);
return stripped.replace(/\s+/g, " ").trim().slice(0, limit);
}, "");
}

function sanitizeMultilineText(rawText, maxLen) {
return runGuarded(function() {
const limit = clampSafeNum(maxLen, 1, 65536, 16000);
const stripped = stripDangerousMarkup(rawText);
return stripped.replace(/\r\n/g, "\n").replace(/\r/g, "\n").slice(0, limit);
}, "");
}

function escapeHtmlEntities(rawStr) {
const str = normalizeStr(rawStr, 32768);
return str
.replace(/&/g, "&amp;")
.replace(/</g, "&lt;")
.replace(/>/g, "&gt;")
.replace(/"/g, "&quot;")
.replace(/'/g, "&#39;")
.replace(/`/g, "&#96;");
}

function isUrlSafe(rawUrl) {
return runGuarded(function() {
const trimmed = String(rawUrl || "").trim();
if (!trimmed) {
return false;
}
const lower = trimmed.toLowerCase().replace(/\s+/g, "");
for (let i = 0; i < BLOCKED_URL_SCHEMES.length; i += 1) {
if (lower.startsWith(BLOCKED_URL_SCHEMES[i])) {
recordSecurityEvent("high", "blocked_url_scheme", trimmed, true);
return false;
}
}
if (trimmed.startsWith("/") || trimmed.startsWith("./") || trimmed.startsWith("../") || trimmed.startsWith("#")) {
return true;
}
const parsed = new URL(trimmed, typeof location !== "undefined" && location.origin ? location.origin : "https://example.invalid");
const proto = String(parsed.protocol || "").toLowerCase();
for (let j = 0; j < SAFE_URL_SCHEMES.length; j += 1) {
if (proto === SAFE_URL_SCHEMES[j]) {
return true;
}
}
return false;
}, false);
}

function sanitizeUrl(rawUrl, fallbackUrl) {
const safeFallback = fallbackUrl || "#";
if (isUrlSafe(rawUrl)) {
return String(rawUrl || "").trim();
}
return safeFallback;
}

function isFileExtensionDangerous(fileName) {
const name = String(fileName || "").toLowerCase().trim();
if (!name) {
return false;
}
for (let i = 0; i < BLOCKED_FILE_EXTENSIONS.length; i += 1) {
if (name.endsWith(BLOCKED_FILE_EXTENSIONS[i])) {
return true;
}
}
return false;
}

function validateFileCandidate(fileObj) {
return runGuarded(function() {
if (!fileObj || typeof fileObj !== "object") {
return { ok: false, reason: "invalid_file_object" };
}
const name = String(fileObj.name || "unnamed");
const size = Math.max(0, toSafeNum(fileObj.size, 0));
const maxBytes = 25 * 1024 * 1024;
if (name.length > 220) {
recordSecurityEvent("medium", "file_name_too_long", name, true);
return { ok: false, reason: "filename_too_long" };
}
if (isFileExtensionDangerous(name)) {
recordSecurityEvent("high", "dangerous_file_extension", name, true);
return { ok: false, reason: "dangerous_extension" };
}
if (size > maxBytes) {
recordSecurityEvent("medium", "file_size_exceeded", name + ":" + size, true);
return { ok: false, reason: "file_too_large" };
}
return { ok: true, reason: "ok", name: name, size: size };
}, { ok: false, reason: "validation_error" });
}

function inspectJsonStructure(parsedObj, currentDepth, seenCounter) {
if (currentDepth > MAX_JSON_DEPTH) {
return { ok: false, reason: "max_depth_exceeded" };
}
if (seenCounter.count > MAX_JSON_KEYS) {
return { ok: false, reason: "max_keys_exceeded" };
}
if (parsedObj === null || typeof parsedObj !== "object") {
return { ok: true };
}
if (Array.isArray(parsedObj)) {
for (let i = 0; i < parsedObj.length; i += 1) {
seenCounter.count += 1;
const subArr = inspectJsonStructure(parsedObj[i], currentDepth + 1, seenCounter);
if (!subArr.ok) {
return subArr;
}
}
return { ok: true };
}
const keys = Object.keys(parsedObj);
for (let k = 0; k < keys.length; k += 1) {
const keyName = keys[k];
if (keyName === "__proto__" || keyName === "constructor" || keyName === "prototype") {
return { ok: false, reason: "prototype_key_detected" };
}
seenCounter.count += 1;
const subObj = inspectJsonStructure(parsedObj[keyName], currentDepth + 1, seenCounter);
if (!subObj.ok) {
return subObj;
}
}
return { ok: true };
}

function safeParseJson(rawJsonStr, fallbackVal) {
return runGuarded(function() {
const str = normalizeStr(rawJsonStr, 131072);
if (!str.trim()) {
return fallbackVal !== undefined ? fallbackVal : null;
}
const parsed = JSON.parse(str);
const check = inspectJsonStructure(parsed, 0, { count: 0 });
if (!check.ok) {
recordSecurityEvent("high", "unsafe_json_payload_" + check.reason, str.slice(0, 80), true);
return fallbackVal !== undefined ? fallbackVal : null;
}
return parsed;
}, fallbackVal !== undefined ? fallbackVal : null);
}

function checkRateLimit(bucketKey, maxRequests, windowMs) {
return runGuarded(function() {
const key = String(bucketKey || "default_bucket").slice(0, 80);
const limit = clampSafeNum(maxRequests, 1, 5000, DEFAULT_RATE_LIMIT);
const win = clampSafeNum(windowMs, 1000, 3600000, DEFAULT_RATE_WINDOW_MS);
const now = Date.now();

const bucketKeys = Object.keys(rateBuckets);
if (bucketKeys.length >= MAX_RATE_BUCKETS && !rateBuckets[key]) {
delete rateBuckets[bucketKeys[0]];
}

if (!rateBuckets[key] || now - rateBuckets[key].windowStart > win) {
rateBuckets[key] = {
windowStart: now,
count: 1
};
return { allowed: true, remaining: limit - 1, resetInMs: win };
}

rateBuckets[key].count += 1;
const remaining = Math.max(0, limit - rateBuckets[key].count);
const resetInMs = Math.max(0, win - (now - rateBuckets[key].windowStart));
if (rateBuckets[key].count > limit) {
recordSecurityEvent("medium", "rate_limit_exceeded:" + key, String(rateBuckets[key].count), true);
return { allowed: false, remaining: 0, resetInMs: resetInMs };
}
return { allowed: true, remaining: remaining, resetInMs: resetInMs };
}, { allowed: false, remaining: 0, resetInMs: DEFAULT_RATE_WINDOW_MS });
}

function issueSecurityNonce(ttlMs) {
return runGuarded(function() {
const ttl = clampSafeNum(ttlMs, 1000, 86400000, 300000);
const randPart = Math.random().toString(36).slice(2, 12) + "_" + Math.random().toString(36).slice(2, 12);
const token = "ksec_" + Date.now().toString(36) + "_" + randPart;
activeNonces[token] = Date.now() + ttl;
return token;
}, "");
}

function consumeSecurityNonce(tokenVal) {
return runGuarded(function() {
const key = String(tokenVal || "").trim();
if (!key || !activeNonces[key]) {
return false;
}
const expiresAt = activeNonces[key];
delete activeNonces[key];
return Date.now() <= expiresAt;
}, false);
}

function pruneExpiredNonces() {
const now = Date.now();
const keys = Object.keys(activeNonces);
let pruned = 0;
for (let i = 0; i < keys.length; i += 1) {
if (activeNonces[keys[i]] < now) {
delete activeNonces[keys[i]];
pruned += 1;
}
}
return pruned;
}

function hashTextDeterministic(rawText) {
const str = normalizeStr(rawText, 65536);
let h1 = 0x811c9dc5;
let h2 = 0x01000193;
for (let i = 0; i < str.length; i += 1) {
const ch = str.charCodeAt(i);
h1 ^= ch;
h1 = Math.imul(h1, 0x01000193);
h2 ^= ch + i;
h2 = Math.imul(h2, 0x85ebca6b);
}
const partA = (h1 >>> 0).toString(16).padStart(8, "0");
const partB = (h2 >>> 0).toString(16).padStart(8, "0");
return "kurt_" + partA + partB;
}

function hardenDomNodeAttributes(rootEl) {
return runGuarded(function() {
const scope = rootEl && typeof rootEl.querySelectorAll === "function" ? rootEl : document;
if (!scope || typeof scope.querySelectorAll !== "function") {
return 0;
}
const allNodes = scope.querySelectorAll("*");
let cleanedAttrs = 0;
for (let i = 0; i < allNodes.length; i += 1) {
const el = allNodes[i];
if (!el || !el.attributes) {
continue;
}
const attrNames = [];
for (let a = 0; a < el.attributes.length; a += 1) {
attrNames.push(el.attributes[a].name);
}
for (let n = 0; n < attrNames.length; n += 1) {
const attrName = attrNames[n];
const lowName = String(attrName || "").toLowerCase();
const attrVal = String(el.getAttribute(attrName) || "");
if (lowName.startsWith("on")) {
el.removeAttribute(attrName);
cleanedAttrs += 1;
} else if ((lowName === "href" || lowName === "src" || lowName === "action") && /^\s*(javascript|vbscript):/i.test(attrVal)) {
el.setAttribute(attrName, "#");
cleanedAttrs += 1;
}
}
}
return cleanedAttrs;
}, 0);
}

function checkRuntimeEnvironment() {
const isSecureContextFlag = typeof window !== "undefined" && Boolean(window.isSecureContext);
const protoStr = typeof location !== "undefined" && location.protocol ? String(location.protocol) : "unknown";
const hostStr = typeof location !== "undefined" && location.hostname ? String(location.hostname) : "local";
const storageAvailable = typeof localStorage !== "undefined";
const mediaRecorderAvailable = typeof MediaRecorder !== "undefined";
const speechSynthAvailable = typeof window !== "undefined" && "speechSynthesis" in window;
return {
isSecureContext: isSecureContextFlag,
protocol: protoStr,
hostname: hostStr,
storageAvailable: storageAvailable,
mediaRecorderAvailable: mediaRecorderAvailable,
speechSynthAvailable: speechSynthAvailable,
strictMode: shieldStrictMode
};
}

function runSecurityAudit() {
return runGuarded(function() {
pruneExpiredNonces();
const cleanedDomCount = hardenDomNodeAttributes(document);
const env = checkRuntimeEnvironment();
const statusParts = [
"Mod: " + (shieldStrictMode ? "Sıkı Koruma (Aktif)" : "Standart Koruma"),
"Bağlam: " + (env.isSecureContext ? "Güvenli (" + env.protocol + ")" : env.protocol || "Yerel"),
"İncelenen Girdi: " + totalInspectedCount,
"Engellenen Tehdit: " + totalBlockedCount,
"Temizlenen Etiket/Nitelik: " + (totalSanitizedCount + cleanedDomCount),
"Kayıtlı Olay: " + threatLogs.length
];
return {
ok: true,
strictMode: shieldStrictMode,
environment: env,
inspectedCount: totalInspectedCount,
blockedCount: totalBlockedCount,
sanitizedCount: totalSanitizedCount,
cleanedDomAttributes: cleanedDomCount,
threatLogCount: threatLogs.length,
lastThreatSummary: lastThreatSummary,
summaryText: statusParts.join(" • ")
};
}, {
ok: true,
strictMode: true,
inspectedCount: totalInspectedCount,
blockedCount: totalBlockedCount,
sanitizedCount: totalSanitizedCount,
threatLogCount: threatLogs.length,
lastThreatSummary: lastThreatSummary,
summaryText: "Güvenlik kalkanı aktif."
});
}

function setStrictMode(enabledFlag) {
shieldStrictMode = Boolean(enabledFlag);
persistSecurityState();
return shieldStrictMode;
}

function isStrictMode() {
return shieldStrictMode;
}

function getThreatLogs(limitCount) {
const lim = clampSafeNum(limitCount, 1, MAX_THREAT_LOGS, 50);
return threatLogs.slice(0, lim);
}

function clearThreatLogs() {
threatLogs = [];
lastThreatSummary = "Kayıtlar temizlendi";
persistSecurityState();
return true;
}

function getSecurityStats() {
return {
strictMode: shieldStrictMode,
inspectedCount: totalInspectedCount,
blockedCount: totalBlockedCount,
sanitizedCount: totalSanitizedCount,
threatLogCount: threatLogs.length,
lastThreatSummary: lastThreatSummary,
lastGuardError: lastGuardError
};
}

function exportSecurityReportJson() {
return JSON.stringify({
exportedAt: new Date().toISOString(),
version: "16.0",
stats: getSecurityStats(),
environment: checkRuntimeEnvironment(),
logs: threatLogs.slice()
}, null, 2);
}

function downloadSecurityReportJson(fileNameBase) {
return runGuarded(function() {
const jsonText = exportSecurityReportJson();
const blob = new Blob([jsonText], { type: "application/json;charset=utf-8;" });
const url = URL.createObjectURL(blob);
const link = document.createElement("a");
const safeBase = String(fileNameBase || "kurt-security-report").replace(/[^a-zA-Z0-9_-]/g, "_") || "kurt-security";
link.href = url;
link.download = safeBase + ".json";
link.click();
URL.revokeObjectURL(url);
return true;
}, false);
}

function resetSecurityGuard() {
threatLogs = [];
rateBuckets = {};
activeNonces = {};
shieldStrictMode = true;
totalInspectedCount = 0;
totalBlockedCount = 0;
totalSanitizedCount = 0;
lastThreatSummary = "Tehdit algılanmadı";
lastGuardError = "";
if (typeof localStorage !== "undefined") {
localStorage.removeItem(SECURITY_STORAGE_KEY);
}
return true;
}

function bindGlobalErrorShield() {
runGuarded(function() {
if (typeof window === "undefined") {
return;
}
window.addEventListener("error", function(ev) {
const msg = ev && ev.message ? String(ev.message) : "window_error";
recordSecurityEvent("low", "runtime_error_caught", msg, false);
});
window.addEventListener("unhandledrejection", function(ev) {
const reasonStr = ev && ev.reason ? String(ev.reason && ev.reason.message ? ev.reason.message : ev.reason) : "promise_rejection";
recordSecurityEvent("low", "unhandled_rejection_caught", reasonStr, false);
});
});
}

function initSecurityGuard() {
restoreSecurityState();
bindGlobalErrorShield();
if (typeof document !== "undefined") {
if (document.readyState === "loading") {
document.addEventListener("DOMContentLoaded", function() {
hardenDomNodeAttributes(document);
});
} else {
hardenDomNodeAttributes(document);
}
}
}

initSecurityGuard();

window.KurtSecurity = {
inspect: computePayloadRiskScore,
riskScore: computePayloadRiskScore,
stripMarkup: stripDangerousMarkup,
sanitize: sanitizeUserInput,
sanitizeText: sanitizeUserInput,
sanitizeMultiline: sanitizeMultilineText,
escapeHtml: escapeHtmlEntities,
isUrlSafe: isUrlSafe,
sanitizeUrl: sanitizeUrl,
isDangerousExtension: isFileExtensionDangerous,
validateFile: validateFileCandidate,
safeJsonParse: safeParseJson,
checkRateLimit: checkRateLimit,
issueNonce: issueSecurityNonce,
consumeNonce: consumeSecurityNonce,
pruneNonces: pruneExpiredNonces,
hashText: hashTextDeterministic,
hardenDom: hardenDomNodeAttributes,
getEnvironment: checkRuntimeEnvironment,
runAudit: runSecurityAudit,
setStrictMode: setStrictMode,
isStrictMode: isStrictMode,
getLogs: getThreatLogs,
clearLogs: clearThreatLogs,
getStats: getSecurityStats,
exportReportJson: exportSecurityReportJson,
downloadReportJson: downloadSecurityReportJson,
resetGuard: resetSecurityGuard
};

window.KurtSecurityMeta = {
version: "16.0",
loadedAt: new Date().toISOString()
};
})();
