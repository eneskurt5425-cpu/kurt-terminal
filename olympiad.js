(function() {
const STORAGE_KEY = "kurt_ai_olympiad_logs_v1";
const EXAM_PROFILES = {
LGS: { label: "LGS Matematik", penaltyRatio: 3, style: "Yeni nesil okuma, görsel/tablo yorumlama ve çok adımlı temel beceri." },
TUBITAK: { label: "TÜBİTAK Ortaokul", penaltyRatio: 4, style: "Derin sayı teorisi, kombinatorik, geometrik inşa ve ispat sezgisidir." },
UAMO: { label: "UAMO", penaltyRatio: 0, style: "Uluslararası olimpiyat problem çözme, parite, değişmezlik ve yapısal analiz." },
ADAMAT: { label: "ADAMAT", penaltyRatio: 4, style: "Hızlı ve doğru akıl yürütme, çarpanlara ayırma ve mantık kurgusu." },
KANGURU: { label: "Kanguru Matematik", penaltyRatio: 0, style: "Görsel uzamsal muhakeme, eleme stratejisi ve pratik modelleme." },
TML: { label: "Türkiye Matematik Ligi", penaltyRatio: 4, style: "Zaman yönetimi, aşamalı zorluk ve temel kavramlarda hatasız işlem." }
};

const TOPIC_GUIDES = {
sayilar: {
title: "Sayı Teorisi & Basamak",
hint: "Bölünebilme kurallarını çarpanlarına ayırarak kontrol edin; basamak değerini 10'un kuvvetleri cinsinden yazın.",
sample: "Benzer Soru: Rakamları farklı üç basamaklı bir sayının onlar basamağı 2 artırılıp yüzler basamağı 1 azaltılırsa sayı değeri 2 + (-100) = -98 değişir."
},
cebirsel: {
title: "Denklem & Özdeşlik",
hint: "Ortak çarpan parantezine almayı ve tam kare / iki kare farkı özdeşliklerini erken fark edin.",
sample: "Benzer Soru: x + y = 9 ve x - y = 3 ise (x + y)*(x - y) özdeşliğinden x^2 - y^2 = 27 doğrudan bulunur."
},
geometri: {
title: "Geometri & Simetri",
hint: "Yardımcı doğru çizerek ikizkenar üçgen, paralellik ve açıortay ilişkilerini görünür kılın.",
sample: "Benzer Soru: Paralel iki doğru arasında Z veya U kuralı ile taşınan açılar ortak kenarlı üçgenlerde gizli eşitlik üretir."
},
kombinatorik: {
title: "Sayma, Olasılık & Mantık",
hint: "İstenen durumu doğrudan saymak zor ise tüm durumlardan istenmeyen durumu çıkarın.",
sample: "Benzer Soru: 5 farklı sorudan en az birini çözme olasılığı veya seçimi, tüm alt kümelerden hiç seçmeme durumunu çıkararak kolaylaşır."
}
};

let logs = loadLogs();

function loadLogs() {
try {
const raw = localStorage.getItem(STORAGE_KEY);
const parsed = raw ? JSON.parse(raw) : [];
return Array.isArray(parsed) ? parsed : [];
} catch (err) {
return [];
}
}

function saveLogs() {
try {
localStorage.setItem(STORAGE_KEY, JSON.stringify(logs.slice(-120)));
} catch (err) {
}
}

function toNonNegInt(val) {
const num = Math.floor(Number(val || 0));
return Number.isFinite(num) && num > 0 ? num : 0;
}

function computeNet(correct, wrong, penaltyRatio) {
const ratio = Number(penaltyRatio || 0);
if (ratio <= 0) {
return Number(correct.toFixed(2));
}
return Number((correct - wrong / ratio).toFixed(2));
}

function buildStrategyText(examKey, topicKey, c, w, b, mins) {
const exam = EXAM_PROFILES[examKey] || EXAM_PROFILES.LGS;
const topic = TOPIC_GUIDES[topicKey] || TOPIC_GUIDES.sayilar;
const net = computeNet(c, w, exam.penaltyRatio);
const totalAnswered = c + w;
const accuracy = totalAnswered > 0 ? Math.round((c / totalAnswered) * 100) : 0;
const pace = mins > 0 ? ((c + w + b) / mins).toFixed(2) : "0.00";

const lines = [];
lines.push("Sınav: " + exam.label + " | Konu: " + topic.title);
lines.push("Doğru: " + c + " | Yanlış: " + w + " | Boş: " + b + " | Net: " + net);
lines.push("İşaretlenenlerde Doğruluk: %" + accuracy + " | Tempo: " + pace + " soru/dk");
lines.push("Sınav Karakteri: " + exam.style);

if (w > Math.max(2, Math.floor(c * 0.25)) && exam.penaltyRatio > 0) {
lines.push("Öneri: Yanlış sayısı yüksek; emin olunmayan şıklarda eleme yapamıyorsanız boş bırakmak neti korur.");
} else if (b > c) {
lines.push("Öneri: Boş sayısı fazla; süreyi bölümlere ayırıp ilk turda tanıdık kalıpları hızla tamamlayın.");
} else {
lines.push("Öneri: Doğruluk dengesi güçlü; süre başına zor soru pratiğini artırın.");
}

lines.push("Konu İpucu: " + topic.hint);
lines.push(topic.sample);
return lines.join("\n");
}

function analyzeFromDom() {
const examEl = document.getElementById("oly-exam-select");
const topicEl = document.getElementById("oly-topic-select");
const cEl = document.getElementById("oly-correct-input");
const wEl = document.getElementById("oly-wrong-input");
const bEl = document.getElementById("oly-blank-input");
const tEl = document.getElementById("oly-time-input");
const outEl = document.getElementById("oly-output-box");

const examKey = examEl ? examEl.value : "LGS";
const topicKey = topicEl ? topicEl.value : "sayilar";
const c = toNonNegInt(cEl ? cEl.value : 0);
const w = toNonNegInt(wEl ? wEl.value : 0);
const b = toNonNegInt(bEl ? bEl.value : 0);
const mins = toNonNegInt(tEl ? tEl.value : 0);

const text = buildStrategyText(examKey, topicKey, c, w, b, mins);
logs.push({
exam: examKey,
topic: topicKey,
c: c,
w: w,
b: b,
mins: mins,
ts: Date.now()
});
saveLogs();

if (outEl) {
outEl.textContent = text;
}
if (typeof window.KurtAppendMsg === "function") {
window.KurtAppendMsg("kurt", text);
}
return text;
}

function showHintOnly() {
const topicEl = document.getElementById("oly-topic-select");
const outEl = document.getElementById("oly-output-box");
const key = topicEl ? topicEl.value : "sayilar";
const info = TOPIC_GUIDES[key] || TOPIC_GUIDES.sayilar;
const msg = info.title + "\nİpucu: " + info.hint + "\n" + info.sample;
if (outEl) {
outEl.textContent = msg;
}
}

function getSummary() {
if (logs.length === 0) {
return "";
}
const last = logs[logs.length - 1];
return "Olimpiyat Kayıt=" + logs.length + " | Son=" + last.exam + "/" + last.topic;
}

document.addEventListener("DOMContentLoaded", function() {
const analyzeBtn = document.getElementById("oly-analyze-btn");
const hintBtn = document.getElementById("oly-hint-btn");
if (analyzeBtn) {
analyzeBtn.addEventListener("click", analyzeFromDom);
}
if (hintBtn) {
hintBtn.addEventListener("click", showHintOnly);
}
});

window.KurtOlympiad = {
analyzeFromDom: analyzeFromDom,
showHintOnly: showHintOnly,
getSummary: getSummary
};
})();
