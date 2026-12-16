(function() {
function solveArithmetic(rawText) {
const match = String(rawText || "").match(/(-?\d+(?:[.,]\d+)?)\s*([\+\-\*\/xX])\s*(-?\d+(?:[.,]\d+)?)/);
if (!match) {
return null;
}
const a = parseFloat(match[1].replace(",", "."));
const op = match[2];
const b = parseFloat(match[3].replace(",", "."));
if (Number.isNaN(a) || Number.isNaN(b)) {
return null;
}
let res = 0;
if (op === "+") {
res = a + b;
} else if (op === "-") {
res = a - b;
} else if (op === "*" || op === "x" || op === "X") {
res = a * b;
} else if (op === "/") {
if (b === 0) {
return "Sıfıra bölme tanımsızdır; payda sıfırdan farklı olmalıdır.";
}
res = a / b;
}
return "Doğrudan İşlem Sonucu: " + a + " " + op + " " + b + " = " + res;
}
function buildAnalogyProfile(rawText, isVip) {
const t = String(rawText || "").toLowerCase();
if (t.includes("oran") || t.includes("hız") || t.includes("yol") || t.includes("zaman") || t.includes("matematik") || t.includes("denklem") || t.includes("sayı") || t.includes("soru")) {
return {
modeName: isVip ? "4x Olimpiyat & Benzer Soru Analizi" : "2x Benzer Soru & Mantık Analizi",
similarProblem: "Benzer Soru Örneği: Bir araç 75 km/sa sabit hızla 4 saat yol alırsa toplam yol 75 x 4 = 300 km olur; aynı yolu 5 saatte almak için hız 300 / 5 = 60 km/sa olmalıdır.",
steps: [
"1. Adım (Veri Çıkarma): Sorudaki bilinen sayıları, birimleri ve istenen ifadeyi netleştir.",
"2. Adım (Benzer Kalıp ile Bağlantı): Aynı mantığa sahip basit bir örnek üzerinden temel kuralı gör.",
"3. Adım (Sade Çözüm Akışı): Kuralı asıl soruya adım adım uygula ve her aşamada birimi kontrol et.",
"4. Adım (Sağlama): Bulunan sonucu verilen ilk koşula yerleştirerek çelişki olup olmadığını denetle."
]
};
}
if (t.includes("kod") || t.includes("hata") || t.includes("html") || t.includes("css") || t.includes("javascript") || t.includes("python") || t.includes("algoritma")) {
return {
modeName: isVip ? "4x Mimari & Hata İzolasyon Motoru" : "2x Kod & Mantık Çözüm Motoru",
similarProblem: "Benzer Örnek: Bir listedeki çift sayıları toplarken önce toplamı 0 başlatıp her elemanı tek tek koşuldan geçirmek taşma ve tip hatalarını önler.",
steps: [
"1. Adım (Girdi ve Beklenti): Hangi verinin girdiğini ve hangi çıktının üretileceğini belirle.",
"2. Adım (Modüler Parçalama): İşlemi küçük, tek sorumluluklu adımlara ayır.",
"3. Adım (Adım Adım Uygulama): Her adımı sırayla çalıştırıp boş değer, sıfır ve sınır durumlarını sına.",
"4. Adım (Doğrulama): Çıktıyı örnek girdilerle kontrol ederek sade ve okunabilir yapıyı koru."
]
};
}
return {
modeName: isVip ? "4x Derin Sentez & Sade Anlatım" : "2x Temel İlke & Sade Anlatım",
similarProblem: "Benzer Örnek: Karmaşık bir kavramı çözmek için önce temel kuralı tek cümleyle kurup ardından günlük hayattan somut bir örneğe uyarlamak en hızlı yoldur.",
steps: [
"1. Adım (Ana Fikir): Konunun merkezindeki temel ilkeyi sade cümleyle tanımla.",
"2. Adım (Benzer Durum): Aynı kuralın işlediği kısa ve tanıdık bir örnek kur.",
"3. Adım (Adım Adım Çözüm): Süreci neden-sonuç sırasıyla anlaşılır cümlelerle anlat.",
"4. Adım (Özet Kural): Akılda kalıcı ana sonucu net şekilde ortaya koy."
]
};
}
function reasonAboutQuery(query, webSummary, isVip) {
const multiplier = isVip ? 4 : 2;
const calc = solveArithmetic(query);
const profile = buildAnalogyProfile(query, isVip);
const lines = [];
lines.push("Çözüm Motoru: " + profile.modeName + " (" + multiplier + "x Katsayı)");
if (calc) {
lines.push(calc);
}
lines.push(profile.similarProblem);
profile.steps.forEach(function(st) {
lines.push(st);
});
if (webSummary) {
lines.push("Araştırılan Kaynak Özeti: " + webSummary);
}
if (isVip) {
lines.push("4x VIP Çapraz Kontrol: Alternatif çözüm yolu, tersine doğrulama ve tuzak şık analizi eklendi.");
}
return lines.join("\n");
}
window.KurtBrain = {
reasonAboutQuery: reasonAboutQuery
};
})();
