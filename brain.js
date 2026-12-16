(function() {
function safeEvalMath(expr) {
const normalized = String(expr || "")
.replace(/,/g, ".")
.replace(/\^/g, "**")
.replace(/[^0-9+\-*/().\s*]/g, "")
.trim();
if (!normalized || !/[0-9]/.test(normalized)) {
return null;
}
if (!/^[0-9+\-*/().\s*]+$/.test(normalized)) {
return null;
}
try {
const fn = new Function("\"use strict\"; return (" + normalized + ");");
const result = fn();
if (typeof result === "number" && Number.isFinite(result)) {
return result;
}
return null;
} catch (err) {
return null;
}
}

function detectMathExpression(query) {
const cleaned = String(query || "").trim();
const candidateMatch = cleaned.match(/[0-9][0-9+\-*/().^\s,]{1,90}[0-9]/);
if (!candidateMatch) {
return null;
}
const rawExpr = candidateMatch[0];
const value = safeEvalMath(rawExpr);
if (value === null) {
return null;
}
return { expr: rawExpr.trim(), value: value };
}

function classifyDomain(query) {
const low = String(query || "").toLowerCase();
if (
low.includes("oran") ||
low.includes("orantı") ||
low.includes("yüzde") ||
low.includes("hız") ||
low.includes("yol") ||
low.includes("zaman") ||
low.includes("denklem") ||
low.includes("sayı") ||
low.includes("geometri") ||
low.includes("matematik") ||
low.includes("soru")
) {
return "math-logic";
}
if (
low.includes("kod") ||
low.includes("hata") ||
low.includes("bug") ||
low.includes("html") ||
low.includes("css") ||
low.includes("javascript") ||
low.includes("python") ||
low.includes("algoritma") ||
low.includes("fonksiyon")
) {
return "code-debug";
}
if (
low.includes("sensör") ||
low.includes("motor") ||
low.includes("devre") ||
low.includes("voltaj") ||
low.includes("akım") ||
low.includes("mesafe") ||
low.includes("röle") ||
low.includes("sürücü")
) {
return "hardware-logic";
}
return "general-synthesis";
}

function buildSimilarProblem(domain) {
if (domain === "math-logic") {
return [
"Benzer Soru Şablonu: Bir öğrenci her gün düzenli olarak 24 soru çözüyor ve her 3 yanlışta 1 doğru düşecek şekilde net hesabı yapıyor.",
"Eğer öğrenci 15 doğru ve 6 yanlış yaparsa neti 15 - (6 / 3) = 13 olur.",
"Benzer kalıpta önce verilen toplam adet veya oran belirlenir, ardından birim dönüşümü yapılıp tek adımda sonuca gidilir."
].join("\n");
}
if (domain === "code-debug") {
return [
"Benzer Problem Şablonu: Bir listedeki bozuk veya boş kayıtları ayıklarken doğrudan işlemek yerine önce geçerli veriyi filtreleyip sonra dönüştürmek hatayı azaltır.",
"Eğer dizi boş gelirse erken çıkış yapmak veya varsayılan değer döndürmek tanımsız okuma hatalarını önler."
].join("\n");
}
if (domain === "hardware-logic") {
return [
"Benzer Problem Şablonu: Bir çıkış hattı tetiklenmediğinde önce güç ve ortak toprak (GND) bağlantısı, sonra sinyal pini ve son olarak kontrol koşulu sırayla test edilir.",
"Her katmanı tek tek doğrulamak arızanın sensörde mi, kabloda mı yoksa kod koşulunda mı olduğunu netleştirir."
].join("\n");
}
return [
"Benzer Durum Şablonu: Karmaşık bir konuyu çözmek için önce temel kuralı tek bir cümleyle kurmak, ardından günlük hayattan somut bir örnekle sınamak en kalıcı öğrenme yoludur."
].join("\n");
}

function buildStepGuide(domain, elevated) {
if (domain === "math-logic") {
const base = [
"1. Adım: Sorudaki verilen sayıları, birimleri ve istenen büyüklüğü ayrı ayrı yaz.",
"2. Adım: Benzer bir sayısal örnekle kurguyu test et ve oran/ilişkiyi kur.",
"3. Adım: İşlemleri parantez ve işlem önceliğine göre sırayla uygula.",
"4. Adım: Bulduğun sonucu başlangıç koşuluna koyarak sağlama yap."
];
if (elevated) {
base.push("5. Adım (Derin Doğrulama): Alternatif çözüm yolunu karşılaştır ve çeldirici şıkların hangi hata tipinden doğduğunu not et.");
}
return base;
}
if (domain === "code-debug") {
const base = [
"1. Adım: Beklenen çıktı ile oluşan çıktıyı net biçimde karşılaştır.",
"2. Adım: Girdi değerlerini, null/boş durumları ve tip dönüşümlerini kontrol et.",
"3. Adım: En küçük çalışan parçayı izole edip adımı tek tek doğrula."
];
if (elevated) {
base.push("4. Adım (Derin Doğrulama): Yan etkileri, bellek/zaman karmaşıklığını ve tekrarlanan mantığı sadeleştir.");
}
return base;
}
if (domain === "hardware-logic") {
const base = [
"1. Adım: Besleme gerilimini ve ortak referans hattını doğrula.",
"2. Adım: Girdi sinyalinin durumunu ve eşik değerini ölç.",
"3. Adım: Çıkış yükünün çalışma sınırını kontrol et."
];
if (elevated) {
base.push("4. Adım (Derin Doğrulama): Parazit, gecikme süresi ve sürekli çalışma kararlılığını test et.");
}
return base;
}
const base = [
"1. Adım: Konunun temel tanımını en sade cümleyle belirle.",
"2. Adım: Benzer bir örnekle ana mantığı somutlaştır.",
"3. Adım: Sonucu kısa ve net bir özetle bağla."
];
if (elevated) {
base.push("4. Adım (Derin Doğrulama): Eksik kalan varsayımları ve farklı kullanım senaryolarını listele.");
}
return base;
}

function buildAnalogy(query, domain) {
const low = String(query || "").toLowerCase();
if (low.includes("hafıza") || low.includes("bellek") || low.includes("memory")) {
return "Çalışma masası üzerindeki not defteri gibidir: sık kullanılan bilgi masada durur, arşivden gerektiğinde çekilir.";
}
if (domain === "math-logic") {
return "Bir hedefi vururken önce rüzgâr ve mesafeyi ölçüp sonra nişan almaya benzer; doğru kurgu hatayı sıfıra yaklaştırır.";
}
if (domain === "code-debug") {
return "Zincirin halkalarını tek tek kontrol etmeye benzer; kopuk halka bulunup birleştiğinde sistem akıcı çalışır.";
}
if (domain === "hardware-logic") {
return "Su borusu hattına benzer; basınç (gerilim), debi (akım) ve vana (anahtar/kontrol) dengeli olduğunda akış kesilmez.";
}
return "Karmaşık bir bütünü anlamlı parçalara bölmek, büyük bir yapıyı sağlam temelle adım adım kurmaya benzer.";
}

function reasonAboutQuery(query, researchSummary, elevated, mediaSummary) {
const q = String(query || "").trim();
const domain = classifyDomain(q);
const mathRes = detectMathExpression(q);
const steps = buildStepGuide(domain, Boolean(elevated));
const similarBlock = buildSimilarProblem(domain);
const analogyText = buildAnalogy(q, domain);
const lines = [];

lines.push("Çözüm Alanı: " + domain);
if (mathRes) {
lines.push("Doğrudan Matematik Çözümü: " + mathRes.expr + " = " + mathRes.value);
}
if (researchSummary) {
lines.push("Kaynak Özeti: " + researchSummary);
} else if (!mathRes) {
lines.push("Ana Odak: '" + q + "' konusu için sade ve adım adım çözüm planı oluşturuldu.");
}

lines.push("Analoji: " + analogyText);
lines.push(similarBlock);
lines.push("Adım Adım Çözüm Rehberi:\n" + steps.join("\n"));

if (elevated) {
const wordCount = q.split(/\s+/).filter(Boolean).length;
lines.push(
"Derin İnceleme: Girdi " +
wordCount +
" kelime olarak işlendi; kenar durumlar ve alternatif adımlar eklendi." +
(mediaSummary ? " Yüklü medya bağlamı (" + mediaSummary + ") dikkate alındı." : "")
);
}

return lines.join("\n\n");
}

window.KurtBrain = {
reasonAboutQuery: reasonAboutQuery,
safeEvalMath: safeEvalMath,
classifyDomain: classifyDomain
};
})();
