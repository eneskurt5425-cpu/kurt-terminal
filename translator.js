(function() {
const LANG_NAMES = {
tr: "Türkçe",
en: "English",
de: "Deutsch",
fr: "Français",
es: "Español",
ar: "العربية",
ru: "Русский",
ja: "日本語",
zh: "中文",
ko: "한국어",
it: "Italiano",
pt: "Português",
az: "Azərbaycan"
};

const QUICK_PHRASES = {
en: { greeting: "Hello, how can I help you?", step: "Let us solve this step by step." },
de: { greeting: "Hallo, wie kann ich helfen?", step: "Lass uns das Schritt für Schritt lösen." },
fr: { greeting: "Bonjour, comment puis-je aider ?", step: "Résolvons cela étape par étape." },
es: { greeting: "Hola, ¿cómo puedo ayudarte?", step: "Resolvamos esto paso a paso." },
ar: { greeting: "مرحبا، كيف يمكنني المساعدة؟", step: "لنحل هذا خطوة بخطوة." },
ru: { greeting: "Привет, чем я могу помочь?", step: "Решим это шаг за шагом." },
ja: { greeting: "こんにちは、どのようにお手伝いできますか？", step: "順を追って解決しましょう。" },
zh: { greeting: "你好，有什么可以帮你的？", step: "我们一步一步来解决。" },
ko: { greeting: "안녕하세요, 무엇을 도와드릴까요?", step: "단계별로 해결해 봅시다." },
az: { greeting: "Salam, necə kömək edə bilərəm?", step: "Bunu addım-addım həll edək." }
};

function buildLanguageGuide() {
const srcEl = document.getElementById("tr-source-input");
const targetEl = document.getElementById("tr-target-select");
const outEl = document.getElementById("tr-output-box");

const sourceText = (srcEl ? srcEl.value : "").trim();
const targetCode = targetEl ? targetEl.value : "en";
const targetName = LANG_NAMES[targetCode] || targetCode.toUpperCase();
const phrase = QUICK_PHRASES[targetCode] || QUICK_PHRASES.en;

const lines = [];
lines.push("Hedef Dil: " + targetName + " (" + targetCode.toUpperCase() + ")");
if (sourceText) {
lines.push("Kaynak Metin: " + sourceText);
lines.push("Kelime Sayısı: " + sourceText.split(/\s+/).filter(Boolean).length);
} else {
lines.push("Kaynak Metin: Boş (Genel dil rehberi üretildi)");
}
lines.push("Örnek Karşılama: " + phrase.greeting);
lines.push("Örnek Adım İfadesi: " + phrase.step);
lines.push("Komut Önerisi: Sohbete '" + targetName + " diline geç' yazarak yanıt dilini değiştirebilirsiniz.");

const output = lines.join("\n");
if (outEl) {
outEl.textContent = output;
}
return output;
}

function applyTargetLanguageToUi() {
const targetEl = document.getElementById("tr-target-select");
const langSelect = document.getElementById("lang-select");
const langConfirmBtn = document.getElementById("lang-confirm-btn");
const outEl = document.getElementById("tr-output-box");
const code = targetEl ? targetEl.value : "en";

if (langSelect) {
langSelect.value = code;
}
if (langConfirmBtn) {
langConfirmBtn.click();
}
const badge = document.getElementById("active-lang-badge");
if (badge) {
badge.textContent = "Dil: " + code.toUpperCase();
}
if (outEl) {
outEl.textContent = "Aktif dil güncellendi: " + (LANG_NAMES[code] || code.toUpperCase());
}
}

function getSummary() {
const targetEl = document.getElementById("tr-target-select");
return "Çeviri Hedef=" + (targetEl ? targetEl.value.toUpperCase() : "EN");
}

document.addEventListener("DOMContentLoaded", function() {
const runBtn = document.getElementById("tr-run-btn");
const applyBtn = document.getElementById("tr-apply-lang-btn");
if (runBtn) {
runBtn.addEventListener("click", buildLanguageGuide);
}
if (applyBtn) {
applyBtn.addEventListener("click", applyTargetLanguageToUi);
}
});

window.KurtTranslator = {
buildLanguageGuide: buildLanguageGuide,
applyTargetLanguageToUi: applyTargetLanguageToUi,
getSummary: getSummary
};
})();
