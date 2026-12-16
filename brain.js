(function() {
const responseCache = new Map();
const CACHE_LIMIT = 200;

function cacheGetOrCompute(key, computeFn) {
try {
if (responseCache.has(key)) {
return responseCache.get(key);
}
const out = computeFn();
if (responseCache.size >= CACHE_LIMIT) {
const firstKey = responseCache.keys().next().value;
responseCache.delete(firstKey);
}
responseCache.set(key, out);
return out;
} catch (err) {
return computeFn();
}
}

function safeEvalMath(expr) {
try {
const cleaned = String(expr || "")
.replace(/,/g, ".")
.replace(/\^/g, "**")
.replace(/×/g, "*")
.replace(/÷/g, "/")
.replace(/[^0-9+\-*/().\s*]/g, "")
.trim();
if (!cleaned || !/[0-9]/.test(cleaned)) {
return null;
}
if (!/^[0-9+\-*/().\s*]+$/.test(cleaned)) {
return null;
}
const fn = new Function("\"use strict\"; return (" + cleaned + ");");
const val = fn();
if (typeof val === "number" && Number.isFinite(val)) {
return Number(val.toFixed(6));
}
return null;
} catch (err) {
return null;
}
}

function extractMath(text) {
const raw = String(text || "").trim();
const match = raw.match(/[0-9][0-9+\-*/().^×÷\s,]{1,100}[0-9]/);
if (!match) {
return null;
}
const expr = match[0];
const answer = safeEvalMath(expr);
if (answer === null) {
return null;
}
return { expr: expr.trim(), answer: answer };
}

function extractNumbers(text) {
const list = String(text || "").match(/-?\d+(?:[.,]\d+)?/g) || [];
return list.map(function(item) {
return Number(item.replace(",", "."));
}).filter(function(n) {
return Number.isFinite(n);
});
}

function detectTopic(query) {
const low = String(query || "").toLowerCase();
if (low.includes("3d") || low.includes("küp") || low.includes("piramit") || low.includes("modelleme") || low.includes("fusion")) {
return "3d-modeling";
}
if (low.includes("video") || low.includes("animasyon") || low.includes("sahne") || low.includes("render")) {
return "video-synthesis";
}
if (low.includes("soru yaz") || low.includes("soru oluştur") || low.includes("sınav") || low.includes("lgs") || low.includes("olimpiyat")) {
return "question-craft";
}
if (low.includes("kod") || low.includes("yazılım") || low.includes("javascript") || low.includes("python") || low.includes("html") || low.includes("css") || low.includes("hata")) {
return "software-engineering";
}
if (low.includes("araştır") || low.includes("nedir") || low.includes("kimdir") || low.includes("nasıl çalışır") || low.includes("bilgi")) {
return "research-analysis";
}
if (low.includes("devre") || low.includes("sensör") || low.includes("motor") || low.includes("esp32") || low.includes("arduino")) {
return "embedded-systems";
}
return "general-intelligence";
}

function craftQuestion(query) {
const low = String(query || "").toLowerCase();
if (low.includes("geometri") || low.includes("alan") || low.includes("üçgen") || low.includes("dikdörtgen")) {
return [
"Soru (Geometri): Kenar uzunlukları 14 cm ve 9 cm olan dikdörtgen ile tabanı 12 cm, yüksekliği 10 cm olan üçgenin alanları karşılaştırılıyor.",
"A) Dikdörtgenin alanı daha büyüktür",
"B) Üçgenin alanı daha büyüktür",
"C) İki şeklin alanı birbirine eşittir",
"D) Verilen bilgilerle karşılaştırma yapılamaz",
"Çözüm: Dikdörtgen alanı = 14 * 9 = 126 cm2; üçgen alanı = (12 * 10) / 2 = 60 cm2. Doğru yanıt: A."
].join("\n");
}
if (low.includes("oran") || low.includes("yüzde") || low.includes("karışım") || low.includes("hız")) {
return [
"Soru (Oran & Orantı): Sabit 72 km/sa hızla ilerleyen bir araç 2 saat 15 dakika yol alıyor. Aynı yolu 1 saat 30 dakikada tamamlamak için hızı kaç km/sa olmalıdır?",
"A) 96",
"B) 100",
"C) 108",
"D) 120",
"Çözüm: Yol = 72 * 2.25 = 162 km. 1.5 saatte aynı yol için hız = 162 / 1.5 = 108 km/sa. Doğru yanıt: C."
].join("\n");
}
return [
"Soru (Analitik Mantık): Ardışık dört çift tam sayının toplamı 100 ise bu sayıların en büyüğü ile en küçüğünün farkı kaçtır?",
"A) 4",
"B) 6",
"C) 8",
"D) 10",
"Çözüm: Sayılar n, n+2, n+4, n+6 olsun. Toplam = 4n + 12 = 100 => 4n = 88 => n = 22. Sayılar 22, 24, 26, 28 olur; en büyük ile en küçük arasındaki fark 28 - 22 = 6'dır. Doğru yanıt: B."
].join("\n");
}

function craftSoftware(query) {
const low = String(query || "").toLowerCase();
if (low.includes("python")) {
return [
"def analyze_numbers(items):",
"    valid = [float(x) for x in items if isinstance(x, (int, float)) and not isinstance(x, bool)]",
"    if not valid:",
"        return {\"count\": 0, \"total\": 0.0, \"average\": 0.0}",
"    total = sum(valid)",
"    return {\"count\": len(valid), \"total\": round(total, 4), \"average\": round(total / len(valid), 4)}"
].join("\n");
}
if (low.includes("html") || low.includes("css")) {
return [
"<section class=\"kurt-panel\">",
"  <header class=\"kurt-panel-head\">KURT AI Modül Kartı</header>",
"  <div class=\"kurt-panel-body\">Sade, okunabilir ve genişletilebilir arayüz bloğu.</div>",
"</section>"
].join("\n");
}
return [
"function kurtSafePipeline(inputList, mapperFn) {",
"  try {",
"    if (!Array.isArray(inputList)) return [];",
"    const fn = typeof mapperFn === \"function\" ? mapperFn : function(v) { return v; };",
"    return inputList.map(function(item) {",
"      try { return fn(item); } catch (err) { return null;",
"    }).filter(function(out) { return out !== null && out !== undefined; });",
"  } catch (err) {",
"    return [];",
"  }",
"}"
].join("\n");
}

function buildAnalogy(topic) {
if (topic === "3d-modeling") {
return "3D modelleme, üç boyutlu uzaydaki köşe noktalarını ışık ve perspektif kurallarıyla iki boyutlu ekrana iz düşürmeye benzer.";
}
if (topic === "video-synthesis") {
return "Video üretimi, peş peşe akan karelerin zamana bağlı değişimiyle akıcı bir hareket algısı oluşturmaya benzer.";
}
if (topic === "software-engineering") {
return "Sağlam yazılım, her parçası tek başına test edilebilir ve hata geldiğinde tüm sistemi devirmeden izole edebilen bir makine gibidir.";
}
if (topic === "question-craft") {
return "İyi soru kurgusu, veriyi sadeleştiren ve çeldiricileri mantıksal adımlarla ayıklayan bir eleme süzgecine benzer.";
}
return "Etkili akıl yürütme, karmaşık bir hedefi önce ana yapı taşlarına ayırıp sonra adımları sırayla doğrulamaktır.";
}

function reasonAboutQuery(query, researchSummary, isVip, mediaSummary) {
const q = String(query || "").trim();
if (!q) {
return "Lütfen bir soru, komut veya konu girin.";
}
const cacheKey = (isVip ? "VIP|" : "STD|") + q + "|" + String(researchSummary || "").slice(0, 90);
return cacheGetOrCompute(cacheKey, function() {
const topic = detectTopic(q);
const mathObj = extractMath(q);
const nums = extractNumbers(q);
const sections = [];

sections.push("KURT AI • Geliştirici: Enes KURT | Konu: " + topic + (isVip ? " | Katman: VIP" : ""));

if (mathObj) {
sections.push("Matematik Hesabı: " + mathObj.expr + " = " + mathObj.answer);
}

if (nums.length > 0) {
const sum = nums.reduce(function(a, b) { return a + b; }, 0);
const avg = Number((sum / nums.length).toFixed(4));
sections.push("Sayısal Veri Özeti: " + nums.length + " sayı | Toplam: " + Number(sum.toFixed(4)) + " | Ortalama: " + avg);
}

if (researchSummary) {
sections.push("Araştırma Sentezi: " + researchSummary);
}

if (topic === "question-craft") {
sections.push(craftQuestion(q));
} else if (topic === "software-engineering") {
sections.push("Örnek Yazılım Kodu:\n" + craftSoftware(q));
} else if (topic === "3d-modeling") {
sections.push("3D Üretim Yönlendirmesi: Görsel ve Video Stüdyosu üzerinden 3D perspektif sahnesi oluşturabilir, sahne açıklamasını özelleştirebilirsin.");
} else if (topic === "video-synthesis") {
sections.push("Video Üretim Yönlendirmesi: Görsel ve Video Stüdyosu üzerinden süre (3, 6 veya 10 saniye) ve stil seçerek oynatılabilir video üretebilirsin.");
} else if (topic === "embedded-systems") {
sections.push("Gömülü Sistem Analizi: Ortak toprak (GND) bağlantısı, besleme kararlılığı, lojik gerilim uyumu ve sensör/sürücü eşik değerleri birlikte kontrol edilmelidir.");
}

if (mediaSummary) {
sections.push("Aktif Medya Bağlamı: " + mediaSummary);
}

sections.push("Analoji: " + buildAnalogy(topic));

const steps = [
"1. Adım: Girdideki ana hedefi, verilen değerleri ve istenen sonucu netleştir.",
"2. Adım: İlgili kural, formül veya akış adımlarını sırayla uygula.",
"3. Adım: Çıktının tutarlılığını kontrol et ve sade özet çıkar."
];
if (isVip) {
steps.push("4. Adım (VIP Derin Analiz): Alternatif çözüm yolunu, kenar durumları ve hata önleme adımlarını ekle.");
steps.push("5. Adım (VIP Uygulama): Elde edilen sonucu doğrudan proje, sınav veya kod akışına aktar.");
}
sections.push("Çözüm Adımları:\n" + steps.join("\n"));

return sections.join("\n\n");
});
}

window.KurtBrain = {
reasonAboutQuery: reasonAboutQuery,
safeEvalMath: safeEvalMath,
craftQuestion: craftQuestion,
craftSoftware: craftSoftware,
detectTopic: detectTopic
};
})();
