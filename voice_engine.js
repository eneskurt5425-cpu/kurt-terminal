(function() {
const VOICE_STORAGE_KEY = "kurt_voice_state_v9";
const DEFAULT_RATE = 1.05;
const DEFAULT_PITCH = 1.0;
const DEFAULT_VOLUME = 1.0;
const MIN_PARAM = 0.5;
const MAX_PARAM = 2.0;
const MAX_QUEUE_LEN = 40;
const MAX_HISTORY_LEN = 120;

let isListeningActive = false;
let isSpeechEnabled = true;
let isCurrentlySpeaking = false;
let currentRate = DEFAULT_RATE;
let currentPitch = DEFAULT_PITCH;
let currentVolume = DEFAULT_VOLUME;
let selectedVoiceName = "";
let selectedLangCode = "tr-TR";
let recognitionInstance = null;
let speechQueue = [];
let heardHistory = [];
let spokenHistory = [];
let totalUtterancesCount = 0;
let totalInterruptsCount = 0;
let totalRecognitionsCount = 0;
let lastErrorText = "";
let lastHeardPhrase = "";
let lastSpokenPhrase = "";
let autoRestartListening = false;

function runSafe(fn, fallbackVal) {
try {
return fn();
} catch (err) {
lastErrorText = String(err && err.message ? err.message : err || "unknown error");
return fallbackVal;
}
}

function clampVoiceParam(val, minVal, maxVal, fallbackVal) {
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

function roundVoiceNum(val, decimals) {
const num = Number(val);
if (!Number.isFinite(num)) {
return 0;
}
const factor = Math.pow(10, clampVoiceParam(decimals, 0, 6, 2));
return Math.round(num * factor) / factor;
}

function normalizePhrase(rawText, maxChars) {
const limit = Math.max(1, Math.trunc(Number(maxChars) || 1200));
return String(rawText || "")
.replace(/[\u0000-\u001F\u007F]/g, " ")
.replace(/\s+/g, " ")
.trim()
.slice(0, limit);
}

function cleanTextForSpeech(rawText) {
let cleaned = String(rawText || "");
cleaned = cleaned.replace(/```[\s\S]*?```/g, " kod bloğu ");
cleaned = cleaned.replace(/`([^`]+)`/g, "$1");
cleaned = cleaned.replace(/\*\*([^*]+)\*\*/g, "$1");
cleaned = cleaned.replace(/\*([^*]+)\*/g, "$1");
cleaned = cleaned.replace(/#{1,6}\s*/g, "");
cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
cleaned = cleaned.replace(/\s+/g, " ").trim();
return cleaned;
}

function readVoiceStorage(key, fallbackVal) {
return runSafe(function() {
const raw = localStorage.getItem(key);
if (!raw) {
return fallbackVal;
}
const parsed = JSON.parse(raw);
return parsed !== null && parsed !== undefined ? parsed : fallbackVal;
}, fallbackVal);
}

function writeVoiceStorage(key, dataVal) {
return runSafe(function() {
localStorage.setItem(key, JSON.stringify(dataVal));
return true;
}, false);
}

function restoreVoiceState() {
const saved = readVoiceStorage(VOICE_STORAGE_KEY, null);
if (!saved || typeof saved !== "object") {
return false;
}
isSpeechEnabled = saved.speechEnabled !== false;
currentRate = clampVoiceParam(saved.rate, MIN_PARAM, MAX_PARAM, DEFAULT_RATE);
currentPitch = clampVoiceParam(saved.pitch, MIN_PARAM, MAX_PARAM, DEFAULT_PITCH);
currentVolume = clampVoiceParam(saved.volume, 0, 1, DEFAULT_VOLUME);
selectedVoiceName = String(saved.voiceName || "");
selectedLangCode = saved.lang === "en-US" ? "en-US" : "tr-TR";
if (Array.isArray(saved.heardHistory)) {
heardHistory = saved.heardHistory.slice(0, MAX_HISTORY_LEN);
}
if (Array.isArray(saved.spokenHistory)) {
spokenHistory = saved.spokenHistory.slice(0, MAX_HISTORY_LEN);
}
totalUtterancesCount = Math.max(0, Number(saved.totalUtterances) || 0);
totalInterruptsCount = Math.max(0, Number(saved.totalInterrupts) || 0);
totalRecognitionsCount = Math.max(0, Number(saved.totalRecognitions) || 0);
return true;
}

function persistVoiceState() {
writeVoiceStorage(VOICE_STORAGE_KEY, {
speechEnabled: isSpeechEnabled,
rate: currentRate,
pitch: currentPitch,
volume: currentVolume,
voiceName: selectedVoiceName,
lang: selectedLangCode,
heardHistory: heardHistory.slice(0, MAX_HISTORY_LEN),
spokenHistory: spokenHistory.slice(0, MAX_HISTORY_LEN),
totalUtterances: totalUtterancesCount,
totalInterrupts: totalInterruptsCount,
totalRecognitions: totalRecognitionsCount
});
}

function hasSpeechSynthesisSupport() {
return typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined" && typeof SpeechSynthesisUtterance !== "undefined";
}

function getSpeechRecognitionConstructor() {
if (typeof window === "undefined") {
return null;
}
return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function hasSpeechRecognitionSupport() {
return Boolean(getSpeechRecognitionConstructor());
}

function getAvailableVoicesList() {
if (!hasSpeechSynthesisSupport()) {
return [];
}
const rawList = window.speechSynthesis.getVoices();
return Array.isArray(rawList) ? rawList.slice() : [];
}

function findMatchingVoice(preferredName, langCode) {
const voices = getAvailableVoicesList();
if (voices.length === 0) {
return null;
}
if (preferredName) {
for (let i = 0; i < voices.length; i += 1) {
if (voices[i].name === preferredName) {
return voices[i];
}
}
}
const targetPrefix = String(langCode || selectedLangCode || "tr-TR").slice(0, 2).toLowerCase();
for (let j = 0; j < voices.length; j += 1) {
const vLang = String(voices[j].lang || "").toLowerCase();
if (vLang.startsWith(targetPrefix)) {
return voices[j];
}
}
return voices[0];
}

function updateVoiceStatusLabel(statusStr) {
runSafe(function() {
const el = document.getElementById("voice-live-status");
if (el) {
el.textContent = "Ses durumu: " + String(statusStr || "Hazır");
}
});
}

function updateHeardLabel(heardStr) {
runSafe(function() {
const el = document.getElementById("voice-heard-text");
if (el) {
el.textContent = "Algılanan konuşma: " + (String(heardStr || "").trim() || "Yok");
}
});
}

function syncVoiceToggleButtons() {
runSafe(function() {
const speakBtn = document.getElementById("btn-toggle-speak");
const listenBtn = document.getElementById("btn-toggle-listen");
if (speakBtn) {
speakBtn.textContent = isSpeechEnabled ? "Sesli Yanıt: Açık" : "Sesli Yanıt: Kapalı";
}
if (listenBtn) {
listenBtn.textContent = isListeningActive ? "Dinlemeyi Durdur" : "Sesli Dinlemeyi Başlat/Durdur";
}
});
}

function populateVoiceProfileSelect() {
runSafe(function() {
const selectEl = document.getElementById("voice-profile-select");
if (!selectEl) {
return;
}
const voices = getAvailableVoicesList();
selectEl.innerHTML = "";
if (voices.length === 0) {
const opt = document.createElement("option");
opt.value = "";
opt.textContent = "Varsayılan Sistem Sesi";
selectEl.appendChild(opt);
return;
}
for (let i = 0; i < voices.length; i += 1) {
const v = voices[i];
const opt = document.createElement("option");
opt.value = v.name;
opt.textContent = v.name + " (" + v.lang + ")";
if (v.name === selectedVoiceName) {
opt.selected = true;
}
selectEl.appendChild(opt);
}
});
}

function recordSpokenItem(textContent) {
const clean = normalizePhrase(textContent, 400);
if (!clean) {
return;
}
lastSpokenPhrase = clean;
spokenHistory.unshift({
text: clean,
lang: selectedLangCode,
time: new Date().toLocaleTimeString("tr-TR")
});
if (spokenHistory.length > MAX_HISTORY_LEN) {
spokenHistory = spokenHistory.slice(0, MAX_HISTORY_LEN);
}
totalUtterancesCount += 1;
persistVoiceState();
}

function recordHeardItem(textContent) {
const clean = normalizePhrase(textContent, 400);
if (!clean) {
return;
}
lastHeardPhrase = clean;
heardHistory.unshift({
text: clean,
lang: selectedLangCode,
time: new Date().toLocaleTimeString("tr-TR")
});
if (heardHistory.length > MAX_HISTORY_LEN) {
heardHistory = heardHistory.slice(0, MAX_HISTORY_LEN);
}
totalRecognitionsCount += 1;
updateHeardLabel(clean);
persistVoiceState();
}

function stopSpeakingNow(clearQueue) {
return runSafe(function() {
if (clearQueue !== false) {
speechQueue = [];
}
if (hasSpeechSynthesisSupport()) {
window.speechSynthesis.cancel();
}
if (isCurrentlySpeaking) {
totalInterruptsCount += 1;
}
isCurrentlySpeaking = false;
updateVoiceStatusLabel("Durduruldu");
persistVoiceState();
return true;
}, false);
}

function flushSpeechQueue() {
return runSafe(function() {
if (!isSpeechEnabled || !hasSpeechSynthesisSupport()) {
isCurrentlySpeaking = false;
return false;
}
if (isCurrentlySpeaking) {
return true;
}
if (speechQueue.length === 0) {
updateVoiceStatusLabel(isListeningActive ? "Dinleniyor" : "Hazır");
return false;
}
const nextItem = speechQueue.shift();
if (!nextItem || !nextItem.text) {
return flushSpeechQueue();
}
const utterance = new SpeechSynthesisUtterance(nextItem.text);
utterance.rate = clampVoiceParam(currentRate, MIN_PARAM, MAX_PARAM, DEFAULT_RATE);
utterance.pitch = clampVoiceParam(currentPitch, MIN_PARAM, MAX_PARAM, DEFAULT_PITCH);
utterance.volume = clampVoiceParam(currentVolume, 0, 1, DEFAULT_VOLUME);
utterance.lang = nextItem.lang || selectedLangCode || "tr-TR";

const chosenVoice = findMatchingVoice(selectedVoiceName, utterance.lang);
if (chosenVoice) {
utterance.voice = chosenVoice;
}

utterance.onstart = function() {
isCurrentlySpeaking = true;
updateVoiceStatusLabel("Konuşuyor");
};
utterance.onend = function() {
isCurrentlySpeaking = false;
recordSpokenItem(nextItem.text);
if (speechQueue.length > 0) {
flushSpeechQueue();
} else {
updateVoiceStatusLabel(isListeningActive ? "Dinleniyor" : "Hazır");
}
};
utterance.onerror = function() {
isCurrentlySpeaking = false;
if (speechQueue.length > 0) {
flushSpeechQueue();
} else {
updateVoiceStatusLabel("Hazır");
}
};

isCurrentlySpeaking = true;
window.speechSynthesis.speak(utterance);
return true;
}, false);
}

function speakText(rawText, options) {
return runSafe(function() {
if (!isSpeechEnabled) {
return false;
}
const prepared = cleanTextForSpeech(rawText);
if (!prepared) {
return false;
}
const opts = options && typeof options === "object" ? options : {};
if (opts.interrupt === true) {
stopSpeakingNow(true);
}
if (speechQueue.length >= MAX_QUEUE_LEN) {
speechQueue.shift();
}
speechQueue.push({
text: prepared,
lang: opts.lang || selectedLangCode || "tr-TR"
});
return flushSpeechQueue();
}, false);
}

function setSpeechEnabled(enabledFlag) {
isSpeechEnabled = Boolean(enabledFlag);
if (!isSpeechEnabled) {
stopSpeakingNow(true);
}
syncVoiceToggleButtons();
persistVoiceState();
return isSpeechEnabled;
}

function toggleSpeechEnabled() {
return setSpeechEnabled(!isSpeechEnabled);
}

function setVoiceRate(rateVal) {
currentRate = roundVoiceNum(clampVoiceParam(rateVal, MIN_PARAM, MAX_PARAM, DEFAULT_RATE), 2);
const ctrl = document.getElementById("voice-rate-ctrl");
if (ctrl) {
ctrl.value = String(currentRate);
}
persistVoiceState();
return currentRate;
}

function setVoicePitch(pitchVal) {
currentPitch = roundVoiceNum(clampVoiceParam(pitchVal, MIN_PARAM, MAX_PARAM, DEFAULT_PITCH), 2);
const ctrl = document.getElementById("voice-pitch-ctrl");
if (ctrl) {
ctrl.value = String(currentPitch);
}
persistVoiceState();
return currentPitch;
}

function setVoiceVolume(volVal) {
currentVolume = roundVoiceNum(clampVoiceParam(volVal, 0, 1, DEFAULT_VOLUME), 2);
persistVoiceState();
return currentVolume;
}

function setVoiceProfileByName(voiceName) {
selectedVoiceName = String(voiceName || "");
const sel = document.getElementById("voice-profile-select");
if (sel) {
sel.value = selectedVoiceName;
}
persistVoiceState();
return selectedVoiceName;
}

function setRecognitionLanguage(langCode) {
const clean = String(langCode || "").toLowerCase().startsWith("en") ? "en-US" : "tr-TR";
selectedLangCode = clean;
if (recognitionInstance) {
recognitionInstance.lang = selectedLangCode;
}
persistVoiceState();
return selectedLangCode;
}

function ensureRecognitionInstance() {
if (recognitionInstance) {
return recognitionInstance;
}
const RecCtor = getSpeechRecognitionConstructor();
if (!RecCtor) {
return null;
}
const rec = new RecCtor();
rec.continuous = false;
rec.interimResults = true;
rec.maxAlternatives = 1;
rec.lang = selectedLangCode;

rec.onstart = function() {
isListeningActive = true;
updateVoiceStatusLabel("Dinleniyor");
syncVoiceToggleButtons();
};

rec.onresult = function(event) {
if (!event || !event.results) {
return;
}
let finalTranscript = "";
let interimTranscript = "";
for (let i = event.resultIndex; i < event.results.length; i += 1) {
const resItem = event.results[i];
const altText = resItem && resItem[0] && resItem[0].transcript ? String(resItem[0].transcript) : "";
if (resItem.isFinal) {
finalTranscript += altText;
} else {
interimTranscript += altText;
}
}
if (interimTranscript) {
updateHeardLabel(interimTranscript.trim());
}
if (finalTranscript.trim()) {
const cleanFinal = finalTranscript.trim();
recordHeardItem(cleanFinal);
if (isCurrentlySpeaking) {
stopSpeakingNow(true);
}
dispatchHeardTranscript(cleanFinal);
}
};

rec.onerror = function(ev) {
lastErrorText = ev && ev.error ? String(ev.error) : "recognition_error";
isListeningActive = false;
updateVoiceStatusLabel("Dinleme Hatası");
syncVoiceToggleButtons();
};

rec.onend = function() {
isListeningActive = false;
syncVoiceToggleButtons();
if (autoRestartListening) {
setTimeout(function() {
if (autoRestartListening && !isListeningActive) {
startListening(true);
}
}, 250);
} else {
updateVoiceStatusLabel(isCurrentlySpeaking ? "Konuşuyor" : "Hazır");
}
};

recognitionInstance = rec;
return recognitionInstance;
}

function dispatchHeardTranscript(transcriptText) {
const clean = normalizePhrase(transcriptText, 1000);
if (!clean) {
return false;
}
if (window.KurtApp && typeof window.KurtApp.sendPrompt === "function") {
window.KurtApp.sendPrompt(clean);
return true;
}
const ta = document.getElementById("composer-textarea");
const formEl = document.getElementById("composer-form");
if (ta) {
ta.value = clean;
}
if (formEl && typeof formEl.requestSubmit === "function") {
formEl.requestSubmit();
return true;
}
return false;
}

function startListening(keepContinuous) {
return runSafe(function() {
autoRestartListening = Boolean(keepContinuous);
if (isCurrentlySpeaking) {
stopSpeakingNow(true);
}
const rec = ensureRecognitionInstance();
if (!rec) {
updateVoiceStatusLabel("Tarayıcı Mikrofon Desteği Yok");
return false;
}
rec.lang = selectedLangCode;
if (isListeningActive) {
return true;
}
rec.start();
return true;
}, false);
}

function stopListening() {
return runSafe(function() {
autoRestartListening = false;
if (recognitionInstance && isListeningActive) {
recognitionInstance.stop();
}
isListeningActive = false;
updateVoiceStatusLabel("Durduruldu");
syncVoiceToggleButtons();
return true;
}, false);
}

function toggleListening() {
if (isListeningActive || autoRestartListening) {
return stopListening();
}
return startListening(false);
}

function getVoiceEngineState() {
return {
listening: isListeningActive,
continuousListening: autoRestartListening,
speechEnabled: isSpeechEnabled,
speaking: isCurrentlySpeaking,
rate: currentRate,
pitch: currentPitch,
volume: currentVolume,
voiceName: selectedVoiceName,
lang: selectedLangCode,
queueLength: speechQueue.length,
heardCount: heardHistory.length,
spokenCount: spokenHistory.length,
totalUtterances: totalUtterancesCount,
totalInterrupts: totalInterruptsCount,
totalRecognitions: totalRecognitionsCount,
lastHeardPhrase: lastHeardPhrase,
lastSpokenPhrase: lastSpokenPhrase,
lastError: lastErrorText,
synthesisSupported: hasSpeechSynthesisSupport(),
recognitionSupported: hasSpeechRecognitionSupport()
};
}

function getHeardHistory() {
return heardHistory.slice();
}

function getSpokenHistory() {
return spokenHistory.slice();
}

function clearVoiceLogs() {
heardHistory = [];
spokenHistory = [];
lastHeardPhrase = "";
lastSpokenPhrase = "";
lastErrorText = "";
updateHeardLabel("");
persistVoiceState();
return true;
}

function resetVoiceSettingsToDefault() {
stopSpeakingNow(true);
stopListening();
isSpeechEnabled = true;
currentRate = DEFAULT_RATE;
currentPitch = DEFAULT_PITCH;
currentVolume = DEFAULT_VOLUME;
selectedVoiceName = "";
selectedLangCode = "tr-TR";
const rateCtrl = document.getElementById("voice-rate-ctrl");
const pitchCtrl = document.getElementById("voice-pitch-ctrl");
if (rateCtrl) rateCtrl.value = String(currentRate);
if (pitchCtrl) pitchCtrl.value = String(currentPitch);
populateVoiceProfileSelect();
syncVoiceToggleButtons();
updateVoiceStatusLabel("Hazır");
persistVoiceState();
return true;
}

function estimateSpeechDurationSec(rawText, rateOverride) {
const words = cleanTextForSpeech(rawText).split(/\s+/).filter(function(w) {
return w.length > 0;
});
const safeRate = clampVoiceParam(rateOverride || currentRate, MIN_PARAM, MAX_PARAM, DEFAULT_RATE);
const wordsPerSec = (145 / 60) * safeRate;
return roundVoiceNum(words.length / Math.max(0.4, wordsPerSec), 2);
}

function formatVoiceDiagnosticSummary() {
const st = getVoiceEngineState();
return [
"Konuşma Sentezi: " + (st.synthesisSupported ? "Var" : "Yok"),
"Ses Tanıma: " + (st.recognitionSupported ? "Var" : "Yok"),
"Sesli Yanıt: " + (st.speechEnabled ? "Açık" : "Kapalı"),
"Hız: " + st.rate + " | Ton: " + st.pitch,
"Konuşulan: " + st.totalUtterances + " | Kesinti: " + st.totalInterrupts + " | Duyulan: " + st.totalRecognitions
].join(" | ");
}

function bindVoiceModalControls() {
runSafe(function() {
const toggleListenBtn = document.getElementById("btn-toggle-listen");
const toggleSpeakBtn = document.getElementById("btn-toggle-speak");
const stopNowBtn = document.getElementById("btn-stop-speak-now");
const profileSelect = document.getElementById("voice-profile-select");
const rateInput = document.getElementById("voice-rate-ctrl");
const pitchInput = document.getElementById("voice-pitch-ctrl");

if (toggleListenBtn) {
toggleListenBtn.addEventListener("click", function() {
toggleListening();
});
}

if (toggleSpeakBtn) {
toggleSpeakBtn.addEventListener("click", function() {
toggleSpeechEnabled();
});
}

if (stopNowBtn) {
stopNowBtn.addEventListener("click", function() {
stopSpeakingNow(true);
});
}

if (profileSelect) {
profileSelect.addEventListener("change", function() {
setVoiceProfileByName(profileSelect.value);
});
}

if (rateInput) {
rateInput.value = String(currentRate);
rateInput.addEventListener("change", function() {
setVoiceRate(rateInput.value);
});
}

if (pitchInput) {
pitchInput.value = String(currentPitch);
pitchInput.addEventListener("change", function() {
setVoicePitch(pitchInput.value);
});
}

if (hasSpeechSynthesisSupport() && typeof window.speechSynthesis.addEventListener === "function") {
window.speechSynthesis.addEventListener("voiceschanged", function() {
populateVoiceProfileSelect();
});
}

populateVoiceProfileSelect();
syncVoiceToggleButtons();
updateVoiceStatusLabel("Hazır");
updateHeardLabel(lastHeardPhrase);
});
}

function initVoiceEngine() {
restoreVoiceState();
if (document.readyState === "loading") {
document.addEventListener("DOMContentLoaded", bindVoiceModalControls);
} else {
bindVoiceModalControls();
}
}

initVoiceEngine();

window.KurtVoice = {
speak: speakText,
speakText: speakText,
stopSpeaking: stopSpeakingNow,
stop: stopSpeakingNow,
startListening: startListening,
stopListening: stopListening,
toggleListening: toggleListening,
setSpeechEnabled: setSpeechEnabled,
toggleSpeechEnabled: toggleSpeechEnabled,
setRate: setVoiceRate,
setPitch: setVoicePitch,
setVolume: setVoiceVolume,
setVoiceProfile: setVoiceProfileByName,
setLanguage: setRecognitionLanguage,
getState: getVoiceEngineState,
getVoices: getAvailableVoicesList,
getHeardHistory: getHeardHistory,
getSpokenHistory: getSpokenHistory,
clearLogs: clearVoiceLogs,
resetDefaults: resetVoiceSettingsToDefault,
estimateDurationSec: estimateSpeechDurationSec,
formatSummary: formatVoiceDiagnosticSummary,
cleanTextForSpeech: cleanTextForSpeech
};

window.KurtVoiceMeta = {
version: "9.0",
loadedAt: new Date().toISOString()
};
function verifyKurtVoiceEngine() {
const st = getVoiceEngineState();
const est = estimateSpeechDurationSec("Merhaba Enes Başkan, ses motoru hazır.", 1.0);
return Boolean(st && typeof st.rate === "number" && est >= 0);
}
window.verifyKurtVoiceEngine = verifyKurtVoiceEngine;
function listVoiceNames() {
const list = getAvailableVoicesList();
const out = [];
for (let i = 0; i < list.length; i += 1) {
out.push(String(list[i].name || ""));
}
return out;
}
window.listKurtVoiceNames = listVoiceNames;
function countVoicesByLangPrefix(prefix) {
const p = String(prefix || "").toLowerCase();
const list = getAvailableVoicesList();
let count = 0;
for (let i = 0; i < list.length; i += 1) {
if (String(list[i].lang || "").toLowerCase().startsWith(p)) {
count += 1;
}
}
return count;
}
window.countKurtVoicesByLang = countVoicesByLangPrefix;
function hasTurkishVoiceAvailable() {
return countVoicesByLangPrefix("tr") > 0;
}
window.hasKurtTurkishVoice = hasTurkishVoiceAvailable;
function hasEnglishVoiceAvailable() {
return countVoicesByLangPrefix("en") > 0;
}
window.hasKurtEnglishVoice = hasEnglishVoiceAvailable;
function speakWithRateAndPitch(textVal, rateVal, pitchVal) {
setVoiceRate(rateVal);
setVoicePitch(pitchVal);
return speakText(textVal, { interrupt: true });
}
window.speakKurtCustom = speakWithRateAndPitch;
function interruptIfSpeaking() {
if (isCurrentlySpeaking) {
return stopSpeakingNow(true);
}
return false;
}
window.interruptKurtIfSpeaking = interruptIfSpeaking;
function queueSpeechSegment(segmentText) {
return speakText(segmentText, { interrupt: false });
}
window.queueKurtSpeechSegment = queueSpeechSegment;
function clearSpeechQueueOnly() {
speechQueue = [];
return true;
}
window.clearKurtSpeechQueue = clearSpeechQueueOnly;
function getSpeechQueueLength() {
return speechQueue.length;
}
window.getKurtSpeechQueueLength = getSpeechQueueLength;
function getLastHeardTranscript() {
return lastHeardPhrase;
}
window.getKurtLastHeardTranscript = getLastHeardTranscript;
function getLastSpokenTranscript() {
return lastSpokenPhrase;
}
window.getKurtLastSpokenTranscript = getLastSpokenTranscript;
function getLastVoiceError() {
return lastErrorText;
}
window.getKurtLastVoiceError = getLastVoiceError;
function setVoiceLangTurkish() {
return setRecognitionLanguage("tr-TR");
}
window.setKurtVoiceTurkish = setVoiceLangTurkish;
function setVoiceLangEnglish() {
return setRecognitionLanguage("en-US");
}
window.setKurtVoiceEnglish = setVoiceLangEnglish;
function isVoiceLangTurkish() {
return selectedLangCode === "tr-TR";
}
window.isKurtVoiceTurkish = isVoiceLangTurkish;
function isVoiceLangEnglish() {
return selectedLangCode === "en-US";
}
window.isKurtVoiceEnglish = isVoiceLangEnglish;
function adjustVoiceRateBy(deltaVal) {
return setVoiceRate(currentRate + (Number(deltaVal) || 0));
}
window.adjustKurtVoiceRate = adjustVoiceRateBy;
function adjustVoicePitchBy(deltaVal) {
return setVoicePitch(currentPitch + (Number(deltaVal) || 0));
}
window.adjustKurtVoicePitch = adjustVoicePitchBy;
function buildVoicePresetConfig(presetName) {
const key = String(presetName || "").toLowerCase();
if (key === "fast") {
setVoiceRate(1.3);
setVoicePitch(1.05);
return { rate: 1.3, pitch: 1.05 };
}
if (key === "calm") {
setVoiceRate(0.9);
setVoicePitch(0.95);
return { rate: 0.9, pitch: 0.95 };
}
setVoiceRate(DEFAULT_RATE);
setVoicePitch(DEFAULT_PITCH);
return { rate: DEFAULT_RATE, pitch: DEFAULT_PITCH };
}
window.applyKurtVoicePreset = buildVoicePresetConfig;
function exportVoiceHistoryJson() {
return JSON.stringify({
exportedAt: new Date().toISOString(),
state: getVoiceEngineState(),
heard: heardHistory,
spoken: spokenHistory
}, null, 2);
}
window.exportKurtVoiceHistoryJson = exportVoiceHistoryJson;
function searchHeardPhrases(queryStr) {
const q = String(queryStr || "").toLowerCase().trim();
if (!q) {
return [];
}
return heardHistory.filter(function(item) {
return String(item.text || "").toLowerCase().includes(q);
});
}
window.searchKurtHeardPhrases = searchHeardPhrases;
function searchSpokenPhrases(queryStr) {
const q = String(queryStr || "").toLowerCase().trim();
if (!q) {
return [];
}
return spokenHistory.filter(function(item) {
return String(item.text || "").toLowerCase().includes(q);
});
}
window.searchKurtSpokenPhrases = searchSpokenPhrases;
function getTotalVoiceInteractions() {
return totalUtterancesCount + totalRecognitionsCount;
}
window.getKurtTotalVoiceInteractions = getTotalVoiceInteractions;
function getInterruptionRatio() {
if (totalUtterancesCount <= 0) {
return 0;
}
return roundVoiceNum(totalInterruptsCount / totalUtterancesCount, 3);
}
window.getKurtInterruptionRatio = getInterruptionRatio;
function pingVoiceEngine() {
return {
alive: true,
version: "9.0",
listening: isListeningActive,
speaking: isCurrentlySpeaking
};
}
window.pingKurtVoiceEngine = pingVoiceEngine;
})();
