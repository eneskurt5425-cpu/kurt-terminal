(function() {
let isListening = false;
let autoSpeak = true;
let recognition = null;
let screenStream = null;
function initSpeech() {
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!SpeechRec) {
return null;
}
const rec = new SpeechRec();
rec.continuous = true;
rec.interimResults = true;
rec.lang = "tr-TR";
rec.onresult = function(event) {
if (window.speechSynthesis && window.speechSynthesis.speaking) {
window.speechSynthesis.cancel();
if (window.KurtAppendMsg) {
window.KurtAppendMsg("system", "Seni dinliyorum.");
}
}
let finalTranscript = "";
for (let i = event.resultIndex; i < event.results.length; i += 1) {
if (event.results[i].isFinal) {
finalTranscript += event.results[i][0].transcript;
}
}
const clean = finalTranscript.trim();
if (clean && window.KurtHandleVoiceInput) {
window.KurtHandleVoiceInput(clean);
}
};
rec.onend = function() {
if (isListening) {
try {
rec.start();
} catch (err) {
}
}
};
return rec;
}
function speak(text, langCode) {
if (!autoSpeak || !window.speechSynthesis) {
return;
}
window.speechSynthesis.cancel();
const utter = new SpeechSynthesisUtterance(text);
const langMap = {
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
utter.lang = langMap[langCode] || "tr-TR";
utter.rate = 1.04;
window.speechSynthesis.speak(utter);
}
document.addEventListener("DOMContentLoaded", function() {
const listenBtn = document.getElementById("voice-listen-btn");
const speakBtn = document.getElementById("voice-speak-btn");
const screenBtn = document.getElementById("screen-share-btn");
const preview = document.getElementById("screen-preview");
if (listenBtn) {
listenBtn.addEventListener("click", function() {
if (!recognition) {
recognition = initSpeech();
}
if (!recognition) {
if (window.KurtAppendMsg) {
window.KurtAppendMsg("system", "Tarayıcı ses tanıma desteği bulunamadı.");
}
return;
}
isListening = !isListening;
if (isListening) {
try {
recognition.start();
listenBtn.textContent = "Sesli Dinleme: Açık";
} catch (err) {
}
} else {
recognition.stop();
listenBtn.textContent = "Sesli Dinleme: Kapalı";
}
});
}
if (speakBtn) {
speakBtn.addEventListener("click", function() {
autoSpeak = !autoSpeak;
if (!autoSpeak && window.speechSynthesis) {
window.speechSynthesis.cancel();
}
speakBtn.textContent = autoSpeak ? "Sesli Yanıt: Açık" : "Sesli Yanıt: Kapalı";
});
}
if (screenBtn && preview) {
screenBtn.addEventListener("click", async function() {
if (screenStream) {
screenStream.getTracks().forEach(function(t) {
t.stop();
});
screenStream = null;
preview.srcObject = null;
preview.classList.add("hidden");
screenBtn.textContent = "Ekran Paylaş";
return;
}
try {
screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
preview.srcObject = screenStream;
preview.classList.remove("hidden");
screenBtn.textContent = "Paylaşımı Durdur";
screenStream.getVideoTracks()[0].addEventListener("ended", function() {
screenStream = null;
preview.classList.add("hidden");
screenBtn.textContent = "Ekran Paylaş";
});
} catch (err) {
}
});
}
});
window.KurtVoice = {
speak: speak
};
})();
