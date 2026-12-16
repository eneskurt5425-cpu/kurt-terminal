(function() {
let listening = false;
let speakingEnabled = true;
let speechRec = null;
let displayStream = null;
function buildRecognizer() {
const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!Ctor) {
return null;
}
const rec = new Ctor();
rec.continuous = true;
rec.interimResults = true;
rec.lang = "tr-TR";
rec.onresult = function(ev) {
if (window.speechSynthesis && window.speechSynthesis.speaking) {
window.speechSynthesis.cancel();
if (window.KurtAppendMsg) {
window.KurtAppendMsg("system", "Seni dinliyorum.");
}
}
let transcript = "";
for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
if (ev.results[i].isFinal) {
transcript += ev.results[i][0].transcript;
}
}
const clean = transcript.trim();
if (clean && window.KurtOnVoicePhrase) {
window.KurtOnVoicePhrase(clean);
}
};
rec.onend = function() {
if (listening) {
try {
rec.start();
} catch (err) {
}
}
};
return rec;
}
function speakText(text, langCode) {
if (!speakingEnabled || !window.speechSynthesis) {
return;
}
window.speechSynthesis.cancel();
const msg = new SpeechSynthesisUtterance(String(text || "").slice(0, 650));
const locales = {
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
msg.lang = locales[langCode] || "tr-TR";
msg.rate = 1.05;
window.speechSynthesis.speak(msg);
}
document.addEventListener("DOMContentLoaded", function() {
const listenBtn = document.getElementById("voice-listen-btn");
const speakBtn = document.getElementById("voice-speak-btn");
const shareBtn = document.getElementById("screen-share-btn");
const previewEl = document.getElementById("screen-preview");
if (listenBtn) {
listenBtn.addEventListener("click", function() {
if (!speechRec) {
speechRec = buildRecognizer();
}
if (!speechRec) {
if (window.KurtAppendMsg) {
window.KurtAppendMsg("system", "Bu tarayıcıda ses tanıma desteklenmiyor.");
}
return;
}
listening = !listening;
if (listening) {
try {
speechRec.start();
listenBtn.textContent = "Sesli Dinleme: Açık";
} catch (err) {
}
} else {
speechRec.stop();
listenBtn.textContent = "Sesli Dinleme: Kapalı";
}
});
}
if (speakBtn) {
speakBtn.addEventListener("click", function() {
speakingEnabled = !speakingEnabled;
if (!speakingEnabled && window.speechSynthesis) {
window.speechSynthesis.cancel();
}
speakBtn.textContent = speakingEnabled ? "Sesli Yanıt: Açık" : "Sesli Yanıt: Kapalı";
});
}
if (shareBtn && previewEl) {
shareBtn.addEventListener("click", async function() {
if (displayStream) {
displayStream.getTracks().forEach(function(tr) {
tr.stop();
});
displayStream = null;
previewEl.srcObject = null;
previewEl.classList.add("hidden");
shareBtn.textContent = "Ekran Paylaş";
return;
}
try {
displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
previewEl.srcObject = displayStream;
previewEl.classList.remove("hidden");
shareBtn.textContent = "Paylaşımı Durdur";
displayStream.getVideoTracks()[0].addEventListener("ended", function() {
displayStream = null;
previewEl.classList.add("hidden");
shareBtn.textContent = "Ekran Paylaş";
});
} catch (err) {
}
});
}
});
window.KurtVoice = {
speak: speakText
};
})();
