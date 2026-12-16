(function() {
const VOICE_PREFS_KEY = "kurt_live_voice_prefs_v1";
let prefs = loadPrefs();
let recognition = null;
let isListening = false;
let isSpeaking = false;
let currentLang = "tr";
let lastTopic = "";
let onPhraseCallback = null;

function loadPrefs() {
try {
const raw = localStorage.getItem(VOICE_PREFS_KEY);
const parsed = raw ? JSON.parse(raw) : null;
if (parsed && typeof parsed === "object") {
return {
enabled: parsed.enabled !== false,
interruptOnSpeech: parsed.interruptOnSpeech !== false,
rate: Number(parsed.rate) || 1.02,
pitch: Number(parsed.pitch) || 1.0,
voiceName: String(parsed.voiceName || "")
};
}
} catch (err) {
}
return {
enabled: true,
interruptOnSpeech: true,
rate: 1.02,
pitch: 1.0,
voiceName: ""
};
}

function savePrefs() {
try {
localStorage.setItem(VOICE_PREFS_KEY, JSON.stringify(prefs));
} catch (err) {
}
}

function mapLocale(langCode) {
const c = String(langCode || "tr").toLowerCase();
const table = {
tr: "tr-TR",
en: "en-US",
de: "de-DE",
fr: "fr-FR",
es: "es-ES",
ar: "ar-SA",
ru: "ru-RU",
ja: "ja-JP",
zh: "zh-CN",
ko: "ko-KR",
it: "it-IT",
pt: "pt-PT",
az: "az-AZ"
};
return table[c] || "tr-TR";
}

function getAvailableVoices() {
if (typeof window.speechSynthesis === "undefined") {
return [];
}
return window.speechSynthesis.getVoices() || [];
}

function populateVoiceSelect(selectId) {
const el = document.getElementById(selectId || "voice-select");
if (!el) {
return;
}
const voices = getAvailableVoices();
el.innerHTML = "";
const autoOpt = document.createElement("option");
autoOpt.value = "";
autoOpt.textContent = "Otomatik En Uygun Ses";
el.appendChild(autoOpt);

voices.forEach(function(v) {
const opt = document.createElement("option");
opt.value = v.name;
opt.textContent = v.name + " (" + v.lang + ")";
if (prefs.voiceName && prefs.voiceName === v.name) {
opt.selected = true;
}
el.appendChild(opt);
});
}

function pickVoice(langCode) {
const voices = getAvailableVoices();
if (!voices || voices.length === 0) {
return null;
}
if (prefs.voiceName) {
const exact = voices.find(function(v) {
return v.name === prefs.voiceName;
});
if (exact) {
return exact;
}
}
const targetLocale = mapLocale(langCode).split("-")[0].toLowerCase();
const langMatch = voices.find(function(v) {
return String(v.lang || "").toLowerCase().startsWith(targetLocale);
});
return langMatch || voices[0];
}

function interruptSpeechNow(reasonText) {
isSpeaking = false;
try {
if (typeof window.speechSynthesis !== "undefined") {
window.speechSynthesis.cancel();
}
} catch (err) {
}
const statusEl = document.getElementById("live-voice-state");
if (statusEl && reasonText) {
statusEl.textContent = "Canlı Ses: " + reasonText;
}
}

function speakUpdatedExplanation(text, langCode) {
if (!prefs.enabled) {
return;
}
if (typeof window.speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined") {
return;
}
const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 600);
if (!clean) {
return;
}
interruptSpeechNow();
const utter = new SpeechSynthesisUtterance(clean);
utter.lang = mapLocale(langCode || currentLang);
utter.rate = Math.max(0.6, Math.min(1.8, Number(prefs.rate) || 1.02));
utter.pitch = Math.max(0.5, Math.min(1.8, Number(prefs.pitch) || 1.0));
const chosen = pickVoice(langCode || currentLang);
if (chosen) {
utter.voice = chosen;
}
utter.onstart = function() {
isSpeaking = true;
const statusEl = document.getElementById("live-voice-state");
if (statusEl) {
statusEl.textContent = "Canlı Ses: Anlatıyor (Araya girersen anında durur)";
}
};
utter.onend = function() {
isSpeaking = false;
const statusEl = document.getElementById("live-voice-state");
if (statusEl) {
statusEl.textContent = isListening ? "Canlı Ses: Dinliyor" : "Canlı Ses: Hazır";
}
};
utter.onerror = function() {
isSpeaking = false;
};
try {
window.speechSynthesis.speak(utter);
} catch (err) {
isSpeaking = false;
}
}

function analyzeInterruption(spokenText) {
const clean = String(spokenText || "").trim();
const low = clean.toLowerCase();
let mode = "güncelleme";
if (low.includes("dur") || low.includes("sus") || low.includes("kes")) {
mode = "duraklat";
} else if (low.includes("farklı") || low.includes("değiştir") || low.includes("başka")) {
mode = "yeniden-kurgula";
} else if (low.includes("daha kısa") || low.includes("özet")) {
mode = "kısalt";
} else if (low.includes("detay") || low.includes("neden") || low.includes("nasıl")) {
mode = "derinleştir";
}
const words = clean.split(/\s+/).filter(Boolean);
const focus = words.slice(0, 6).join(" ");
if (focus) {
lastTopic = focus;
}
return {
mode: mode,
focus: focus,
previousTopic: lastTopic,
raw: clean
};
}

function handleSpokenChunk(transcript) {
const clean = String(transcript || "").trim();
if (!clean) {
return;
}
if (prefs.interruptOnSpeech) {
interruptSpeechNow("Araya girildi • Konuşma analiz ediliyor");
}
const analysis = analyzeInterruption(clean);
const outEl = document.getElementById("live-voice-transcript");
if (outEl) {
outEl.textContent = "Sen Dedin: \"" + clean + "\" | Mod: " + analysis.mode;
}
if (analysis.mode === "duraklat" && clean.split(/\s+/).length <= 2) {
return;
}
if (typeof onPhraseCallback === "function") {
onPhraseCallback(clean, analysis);
}
}

function startLiveConversation(langCode, callback) {
if (langCode) {
currentLang = langCode;
}
if (typeof callback === "function") {
onPhraseCallback = callback;
}
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
const listenBtn = document.getElementById("voice-listen-btn");
const statusEl = document.getElementById("live-voice-state");

if (!SpeechRec) {
if (statusEl) {
statusEl.textContent = "Canlı Ses: Tarayıcı SpeechRecognition desteklemiyor";
}
return;
}

if (isListening && recognition) {
try {
recognition.stop();
} catch (err) {
}
isListening = false;
if (listenBtn) {
listenBtn.textContent = "Sesli Dinleme: Kapalı";
}
if (statusEl) {
statusEl.textContent = "Canlı Ses: Kapalı";
}
return;
}

interruptSpeechNow("Mikrofon açılıyor");
recognition = new SpeechRec();
recognition.lang = mapLocale(currentLang);
recognition.continuous = true;
recognition.interimResults = true;
recognition.maxAlternatives = 1;

recognition.onstart = function() {
isListening = true;
if (listenBtn) {
listenBtn.textContent = "Sesli Dinleme: Açık";
}
if (statusEl) {
statusEl.textContent = "Canlı Ses: Dinliyor (Konuşunca anlatım anında durur)";
}
};

recognition.onspeechstart = function() {
if (prefs.interruptOnSpeech && isSpeaking) {
interruptSpeechNow("Sen konuştun • Anlatım durduruldu");
}
};

recognition.onresult = function(event) {
if (!event || !event.results) {
return;
}
const idx = event.resultIndex || 0;
const res = event.results[idx];
if (!res || !res[0]) {
return;
}
const interimText = String(res[0].transcript || "").trim();
if (interimText && prefs.interruptOnSpeech && isSpeaking) {
interruptSpeechNow("Araya girildi • Dinleniyor");
}
if (res.isFinal && interimText) {
handleSpokenChunk(interimText);
} else if (interimText) {
const outEl = document.getElementById("live-voice-transcript");
if (outEl) {
outEl.textContent = "Dinleniyor: " + interimText;
}
}
};

recognition.onerror = function() {
isListening = false;
if (listenBtn) {
listenBtn.textContent = "Sesli Dinleme: Kapalı";
}
};

recognition.onend = function() {
if (isListening) {
try {
recognition.start();
} catch (err) {
isListening = false;
if (listenBtn) {
listenBtn.textContent = "Sesli Dinleme: Kapalı";
}
}
}
};

try {
recognition.start();
} catch (err) {
isListening = false;
}
}

function stopLiveConversation() {
isListening = false;
interruptSpeechNow("Durduruldu");
if (recognition) {
try {
recognition.stop();
} catch (err) {
}
}
const listenBtn = document.getElementById("voice-listen-btn");
if (listenBtn) {
listenBtn.textContent = "Sesli Dinleme: Kapalı";
}
}

function bindVoiceControls() {
const voiceSel = document.getElementById("voice-select");
const rateInp = document.getElementById("voice-rate-input");
const pitchInp = document.getElementById("voice-pitch-input");
const speakToggle = document.getElementById("voice-speak-btn");
const stopBtn = document.getElementById("voice-stop-btn");

populateVoiceSelect("voice-select");
if (typeof window.speechSynthesis !== "undefined") {
window.speechSynthesis.onvoiceschanged = function() {
populateVoiceSelect("voice-select");
};
}

if (rateInp) {
rateInp.value = String(prefs.rate);
rateInp.addEventListener("change", function() {
prefs.rate = Math.max(0.6, Math.min(1.8, Number(rateInp.value) || 1.02));
savePrefs();
});
}

if (pitchInp) {
pitchInp.value = String(prefs.pitch);
pitchInp.addEventListener("change", function() {
prefs.pitch = Math.max(0.5, Math.min(1.8, Number(pitchInp.value) || 1.0));
savePrefs();
});
}

if (voiceSel) {
voiceSel.addEventListener("change", function() {
prefs.voiceName = voiceSel.value;
savePrefs();
speakUpdatedExplanation("Ses tercihi güncellendi.", currentLang);
});
}

if (speakToggle) {
speakToggle.textContent = prefs.enabled ? "Sesli Yanıt: Açık" : "Sesli Yanıt: Kapalı";
speakToggle.addEventListener("click", function() {
prefs.enabled = !prefs.enabled;
speakToggle.textContent = prefs.enabled ? "Sesli Yanıt: Açık" : "Sesli Yanıt: Kapalı";
if (!prefs.enabled) {
interruptSpeechNow("Sesli yanıt kapatıldı");
}
savePrefs();
});
}

if (stopBtn) {
stopBtn.addEventListener("click", function() {
interruptSpeechNow("Ses susturuldu");
});
}
}

document.addEventListener("DOMContentLoaded", bindVoiceControls);

window.KurtLiveVoice = {
startLiveConversation: startLiveConversation,
stopLiveConversation: stopLiveConversation,
speakUpdatedExplanation: speakUpdatedExplanation,
interruptSpeechNow: interruptSpeechNow,
analyzeInterruption: analyzeInterruption,
setLanguage: function(lang) {
currentLang = String(lang || "tr");
}
};
})();
