(function() {
let activeStream = null;
let captureCanvas = null;

function ensureCaptureCanvas() {
if (!captureCanvas) {
captureCanvas = document.createElement("canvas");
}
return captureCanvas;
}

async function startOrToggleScreenShare() {
const previewEl = document.getElementById("screen-preview");
const shareBtn = document.getElementById("screen-share-btn");
const statusEl = document.getElementById("screen-vision-status");

if (activeStream) {
activeStream.getTracks().forEach(function(tr) {
tr.stop();
});
activeStream = null;
if (previewEl) {
previewEl.srcObject = null;
previewEl.classList.add("hidden");
}
if (shareBtn) {
shareBtn.textContent = "Ekran Paylaş";
}
if (statusEl) {
statusEl.textContent = "Ekran Paylaşımı: Kapalı";
}
return { active: false };
}

if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== "function") {
if (statusEl) {
statusEl.textContent = "Ekran Paylaşımı: Tarayıcı desteklemiyor";
}
return { active: false };
}

try {
const stream = await navigator.mediaDevices.getDisplayMedia({
video: { frameRate: { ideal: 24, max: 30 } },
audio: false
});
activeStream = stream;

if (previewEl) {
previewEl.srcObject = stream;
previewEl.classList.remove("hidden");
previewEl.play().catch(function() {});
}
if (shareBtn) {
shareBtn.textContent = "Ekran Paylaşımını Kapat";
}
if (statusEl) {
statusEl.textContent = "Ekran Paylaşımı: Canlı Yayında";
}

const videoTrack = stream.getVideoTracks()[0];
if (videoTrack) {
videoTrack.addEventListener("ended", function() {
activeStream = null;
if (previewEl) {
previewEl.srcObject = null;
previewEl.classList.add("hidden");
}
if (shareBtn) {
shareBtn.textContent = "Ekran Paylaş";
}
if (statusEl) {
statusEl.textContent = "Ekran Paylaşımı: Sonlandı";
}
});
}

return { active: true };
} catch (err) {
if (statusEl) {
statusEl.textContent = "Ekran Paylaşımı: İzin verilmedi veya iptal edildi";
}
return { active: false };
}
}

function captureAndAnalyzeFrame() {
const previewEl = document.getElementById("screen-preview");
const outEl = document.getElementById("screen-vision-report");
if (!previewEl || previewEl.classList.contains("hidden") || !previewEl.videoWidth || !previewEl.videoHeight) {
const msg = "Aktif ekran görüntüsü bulunamadı. Önce 'Ekran Paylaş' butonuna bas.";
if (outEl) {
outEl.textContent = msg;
}
return msg;
}

const canvas = ensureCaptureCanvas();
const sampleW = 160;
const aspect = previewEl.videoHeight / previewEl.videoWidth;
const sampleH = Math.max(90, Math.round(sampleW * aspect));
canvas.width = sampleW;
canvas.height = sampleH;

const ctx = canvas.getContext("2d");
if (!ctx) {
return "";
}
ctx.drawImage(previewEl, 0, 0, sampleW, sampleH);

let avgLuma = 128;
let dominantTone = "Dengeli";
try {
const imgData = ctx.getImageData(0, 0, sampleW, sampleH).data;
let sumLuma = 0;
let sumR = 0;
let sumG = 0;
let sumB = 0;
const pixels = imgData.length / 4;
for (let i = 0; i < imgData.length; i += 4) {
const r = imgData[i];
const g = imgData[i + 1];
const b = imgData[i + 2];
sumR += r;
sumG += g;
sumB += b;
sumLuma += 0.299 * r + 0.587 * g + 0.114 * b;
}
avgLuma = Math.round(sumLuma / Math.max(1, pixels));
const avgR = sumR / Math.max(1, pixels);
const avgG = sumG / Math.max(1, pixels);
const avgB = sumB / Math.max(1, pixels);
if (avgB > avgR + 12 && avgB > avgG + 8) {
dominantTone = "Soğuk / Mavi Ağırlıklı";
} else if (avgR > avgG + 14 && avgR > avgB + 14) {
dominantTone = "Sıcak / Kırmızı-Turuncu Ağırlıklı";
} else if (avgG > avgR + 12 && avgG > avgB + 12) {
dominantTone = "Yeşil / Terminal Ağırlıklı";
} else if (avgLuma < 65) {
dominantTone = "Koyu Mod Ekran";
} else if (avgLuma > 190) {
dominantTone = "Açık / Parlak Ekran";
}
} catch (err) {
}

const resolution = previewEl.videoWidth + "x" + previewEl.videoHeight;
const orientation = previewEl.videoWidth >= previewEl.videoHeight ? "Yatay Geniş Ekran" : "Dikey Ekran";
const lines = [
"Ekran Çözünürlüğü: " + resolution + " (" + orientation + ")",
"Ortalama Parlaklık: " + avgLuma + "/255 | Ton: " + dominantTone,
"Analiz Notu: Kare yakalandı; açık kod, pencere yerleşimi veya soru/diyagram bölgesi okunmaya hazır."
];
const report = lines.join("\n");
if (outEl) {
outEl.textContent = report;
}
if (typeof window.KurtAppendMsg === "function") {
window.KurtAppendMsg("kurt", "Ekran Kare Analizi\n\n" + report);
}
return report;
}

function getSummary() {
if (!activeStream) {
return "";
}
const previewEl = document.getElementById("screen-preview");
const res = (previewEl && previewEl.videoWidth) ? (previewEl.videoWidth + "x" + previewEl.videoHeight) : "Aktif";
return "Ekran Paylaşımı=" + res;
}

document.addEventListener("DOMContentLoaded", function() {
const snapBtn = document.getElementById("screen-snap-btn");
if (snapBtn) {
snapBtn.addEventListener("click", captureAndAnalyzeFrame);
}
});

window.KurtScreenVision = {
startOrToggleScreenShare: startOrToggleScreenShare,
captureAndAnalyzeFrame: captureAndAnalyzeFrame,
getSummary: getSummary
};
})();
