(function() {
const SCREEN_STORAGE_KEY = "kurt_screen_studio_v10";
const MAX_SNAPSHOT_HISTORY = 40;
const DEFAULT_SAMPLE_WIDTH = 160;
const DEFAULT_SAMPLE_HEIGHT = 90;
const MAX_VIDEO_DIM = 4096;

let activeMediaStream = null;
let isSharingActive = false;
let autoScanTimerId = null;
let autoScanIntervalMs = 0;
let totalCapturesCount = 0;
let totalAnalysesCount = 0;
let lastAnalysisSummary = "";
let lastSnapshotDataUrl = "";
let lastErrorMessage = "";
let lastFrameWidth = 0;
let lastFrameHeight = 0;
let snapshotHistory = [];

function runSafe(fn, fallbackVal) {
try {
return fn();
} catch (err) {
lastErrorMessage = String(err && err.message ? err.message : err || "screen error");
return fallbackVal;
}
}

function clampScreenNum(val, minVal, maxVal, fallbackVal) {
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

function roundScreenNum(val, decimals) {
const num = Number(val);
if (!Number.isFinite(num)) {
return 0;
}
const factor = Math.pow(10, clampScreenNum(decimals, 0, 6, 2));
return Math.round(num * factor) / factor;
}

function sanitizeScreenLabel(rawText, fallbackStr) {
const cleaned = String(rawText || "")
.replace(/[\u0000-\u001F\u007F]/g, " ")
.replace(/\s+/g, " ")
.trim();
if (!cleaned) {
return fallbackStr || "Ekran Karesi";
}
return cleaned.slice(0, 140);
}

function readScreenStorage(key, fallbackVal) {
return runSafe(function() {
const raw = localStorage.getItem(key);
if (!raw) {
return fallbackVal;
}
const parsed = JSON.parse(raw);
return parsed !== null && parsed !== undefined ? parsed : fallbackVal;
}, fallbackVal);
}

function writeScreenStorage(key, dataVal) {
return runSafe(function() {
localStorage.setItem(key, JSON.stringify(dataVal));
return true;
}, false);
}

function restoreScreenState() {
const saved = readScreenStorage(SCREEN_STORAGE_KEY, null);
if (!saved || typeof saved !== "object") {
return false;
}
totalCapturesCount = Math.max(0, Number(saved.totalCaptures) || 0);
totalAnalysesCount = Math.max(0, Number(saved.totalAnalyses) || 0);
lastAnalysisSummary = String(saved.lastSummary || "");
lastFrameWidth = Math.max(0, Number(saved.lastWidth) || 0);
lastFrameHeight = Math.max(0, Number(saved.lastHeight) || 0);
if (Array.isArray(saved.history)) {
snapshotHistory = saved.history.slice(0, MAX_SNAPSHOT_HISTORY);
}
return true;
}

function persistScreenState() {
writeScreenStorage(SCREEN_STORAGE_KEY, {
totalCaptures: totalCapturesCount,
totalAnalyses: totalAnalysesCount,
lastSummary: lastAnalysisSummary,
lastWidth: lastFrameWidth,
lastHeight: lastFrameHeight,
history: snapshotHistory.slice(0, MAX_SNAPSHOT_HISTORY)
});
}

function hasDisplayMediaSupport() {
return typeof navigator !== "undefined" &&
Boolean(navigator.mediaDevices) &&
typeof navigator.mediaDevices.getDisplayMedia === "function";
}

function getScreenVideoElement() {
return document.getElementById("screen-stream-video");
}

function getScreenStripElement() {
return document.getElementById("live-screen-strip");
}

function getScreenAnalysisBox() {
return document.getElementById("screen-analysis-output");
}

function setScreenAnalysisText(textContent) {
runSafe(function() {
const box = getScreenAnalysisBox();
if (box) {
box.textContent = String(textContent || "");
}
});
}

function toggleLiveScreenStrip(visibleFlag) {
runSafe(function() {
const strip = getScreenStripElement();
if (!strip) {
return;
}
strip.classList.toggle("hidden", !Boolean(visibleFlag));
});
}

function syncScreenButtonLabels() {
runSafe(function() {
const startModalBtn = document.getElementById("btn-start-screen-modal");
const stopStripBtn = document.getElementById("btn-stop-screen-share");
if (startModalBtn) {
startModalBtn.textContent = isSharingActive ? "Ekran Paylaşımını Kapat" : "Ekran Paylaşımını Aç/Kapat";
}
if (stopStripBtn) {
stopStripBtn.disabled = !isSharingActive;
}
});
}

function attachStreamTracksListeners(streamObj) {
if (!streamObj || typeof streamObj.getVideoTracks !== "function") {
return;
}
const tracks = streamObj.getVideoTracks();
for (let i = 0; i < tracks.length; i += 1) {
tracks[i].addEventListener("ended", function() {
stopScreenShare();
});
}
}

function startScreenShare(customConstraints) {
return runSafe(async function() {
if (isSharingActive && activeMediaStream) {
return true;
}
if (!hasDisplayMediaSupport()) {
lastErrorMessage = "getDisplayMedia desteklenmiyor";
setScreenAnalysisText("Tarayıcı ekran paylaşımı API'sini desteklemiyor.");
return false;
}
const constraints = customConstraints && typeof customConstraints === "object"
? customConstraints
: { video: { frameRate: { ideal: 15, max: 30 } }, audio: false };

const stream = await navigator.mediaDevices.getDisplayMedia(constraints);
activeMediaStream = stream;
isSharingActive = true;
attachStreamTracksListeners(stream);

const videoEl = getScreenVideoElement();
if (videoEl) {
videoEl.srcObject = stream;
videoEl.play().catch(function() {});
}

toggleLiveScreenStrip(true);
syncScreenButtonLabels();
setScreenAnalysisText("Ekran paylaşımı aktif. Kare yakalayabilir veya anlık kareyi analiz edebilirsiniz.");
return true;
}, false);
}

function stopScreenShare() {
return runSafe(function() {
stopAutoScanLoop();
if (activeMediaStream && typeof activeMediaStream.getTracks === "function") {
const tracks = activeMediaStream.getTracks();
for (let i = 0; i < tracks.length; i += 1) {
tracks[i].stop();
}
}
activeMediaStream = null;
isSharingActive = false;

const videoEl = getScreenVideoElement();
if (videoEl) {
videoEl.srcObject = null;
}

toggleLiveScreenStrip(false);
syncScreenButtonLabels();
setScreenAnalysisText("Ekran paylaşımı kapatıldı.");
return true;
}, false);
}

function toggleScreenShare() {
if (isSharingActive) {
return stopScreenShare();
}
return startScreenShare();
}

function buildOffscreenCanvasFromVideo(videoEl, targetW, targetH) {
if (!videoEl || videoEl.readyState < 2) {
return null;
}
const srcW = clampScreenNum(videoEl.videoWidth, 16, MAX_VIDEO_DIM, 1280);
const srcH = clampScreenNum(videoEl.videoHeight, 16, MAX_VIDEO_DIM, 720);
const outW = clampScreenNum(targetW || Math.min(srcW, 1280), 32, 1920, 640);
const outH = clampScreenNum(targetH || Math.min(srcH, 720), 32, 1080, 360);

const canvas = document.createElement("canvas");
canvas.width = outW;
canvas.height = outH;
const ctx = canvas.getContext("2d");
if (!ctx) {
return null;
}
ctx.drawImage(videoEl, 0, 0, outW, outH);
return {
canvas: canvas,
ctx: ctx,
sourceWidth: srcW,
sourceHeight: srcH,
width: outW,
height: outH
};
}

function computePixelLuminanceStats(ctx, width, height) {
if (!ctx || width <= 0 || height <= 0) {
return {
brightnessPct: 0,
contrastPct: 0,
dominantChannel: "balanced",
avgR: 0,
avgG: 0,
avgB: 0,
sampledPixels: 0
};
}
const imgData = ctx.getImageData(0, 0, width, height);
const px = imgData.data;
const totalPixels = Math.floor(px.length / 4);
if (totalPixels === 0) {
return {
brightnessPct: 0,
contrastPct: 0,
dominantChannel: "balanced",
avgR: 0,
avgG: 0,
avgB: 0,
sampledPixels: 0
};
}

let sumR = 0;
let sumG = 0;
let sumB = 0;
let sumLuma = 0;
let minLuma = 255;
let maxLuma = 0;

for (let i = 0; i < px.length; i += 4) {
const r = px[i];
const g = px[i + 1];
const b = px[i + 2];
sumR += r;
sumG += g;
sumB += b;
const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
sumLuma += luma;
if (luma < minLuma) minLuma = luma;
if (luma > maxLuma) maxLuma = luma;
}

const avgR = roundScreenNum(sumR / totalPixels, 1);
const avgG = roundScreenNum(sumG / totalPixels, 1);
const avgB = roundScreenNum(sumB / totalPixels, 1);
const avgLuma = sumLuma / totalPixels;
const brightnessPct = roundScreenNum((avgLuma / 255) * 100, 1);
const contrastPct = roundScreenNum(((maxLuma - minLuma) / 255) * 100, 1);

let dominantChannel = "balanced";
if (avgR > avgG + 14 && avgR > avgB + 14) {
dominantChannel = "red";
} else if (avgG > avgR + 14 && avgG > avgB + 14) {
dominantChannel = "green";
} else if (avgB > avgR + 14 && avgB > avgG + 14) {
dominantChannel = "blue";
}

return {
brightnessPct: brightnessPct,
contrastPct: contrastPct,
dominantChannel: dominantChannel,
avgR: avgR,
avgG: avgG,
avgB: avgB,
sampledPixels: totalPixels
};
}

function classifyScreenTheme(brightnessPct) {
const b = Number(brightnessPct) || 0;
if (b < 28) {
return "Koyu Tema / Düşük Parlaklık";
}
if (b > 72) {
return "Açık Tema / Yüksek Parlaklık";
}
return "Dengeli Tema / Orta Parlaklık";
}

function captureScreenFrame(sendToChat) {
return runSafe(function() {
const videoEl = getScreenVideoElement();
if (!isSharingActive || !videoEl || videoEl.readyState < 2) {
setScreenAnalysisText("Aktif bir ekran akışı bulunamadı. Önce ekran paylaşımını başlatın.");
return null;
}
const captured = buildOffscreenCanvasFromVideo(videoEl, 800, 450);
if (!captured) {
setScreenAnalysisText("Ekran karesi yakalanamadı.");
return null;
}

lastFrameWidth = captured.sourceWidth;
lastFrameHeight = captured.sourceHeight;
lastSnapshotDataUrl = captured.canvas.toDataURL("image/png");
totalCapturesCount += 1;

const entry = {
id: "snap_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
width: captured.sourceWidth,
height: captured.sourceHeight,
capturedAt: new Date().toLocaleString("tr-TR")
};
snapshotHistory.unshift(entry);
if (snapshotHistory.length > MAX_SNAPSHOT_HISTORY) {
snapshotHistory = snapshotHistory.slice(0, MAX_SNAPSHOT_HISTORY);
}
persistScreenState();

if (sendToChat && window.KurtApp && typeof window.KurtApp.sendPrompt === "function") {
window.KurtApp.sendPrompt("Ekran karesi yakalandı (" + captured.sourceWidth + "x" + captured.sourceHeight + ").");
}

return entry;
}, null);
}

function analyzeCurrentScreenFrame(sendToChat) {
return runSafe(function() {
const videoEl = getScreenVideoElement();
if (!isSharingActive || !videoEl || videoEl.readyState < 2) {
const fallbackMsg = "Ekran paylaşımı aktif değil. Önce ekran paylaşımını açın.";
setScreenAnalysisText(fallbackMsg);
return null;
}

const sampleBundle = buildOffscreenCanvasFromVideo(videoEl, DEFAULT_SAMPLE_WIDTH, DEFAULT_SAMPLE_HEIGHT);
if (!sampleBundle) {
setScreenAnalysisText("Kare analiz edilemedi.");
return null;
}

const stats = computePixelLuminanceStats(sampleBundle.ctx, sampleBundle.width, sampleBundle.height);
const themeLabel = classifyScreenTheme(stats.brightnessPct);
const aspectRatio = roundScreenNum(sampleBundle.sourceWidth / Math.max(1, sampleBundle.sourceHeight), 2);

lastFrameWidth = sampleBundle.sourceWidth;
lastFrameHeight = sampleBundle.sourceHeight;
totalAnalysesCount += 1;

const summaryText = [
"Çözünürlük: " + sampleBundle.sourceWidth + "x" + sampleBundle.sourceHeight + " (Oran: " + aspectRatio + ")",
"Görünüm: " + themeLabel,
"Parlaklık: %" + stats.brightnessPct + " | Kontrast: %" + stats.contrastPct,
"Ortalama RGB: (" + stats.avgR + ", " + stats.avgG + ", " + stats.avgB + ") | Baskın Ton: " + stats.dominantChannel
].join(" | ");

lastAnalysisSummary = summaryText;
setScreenAnalysisText(summaryText);
persistScreenState();

if (sendToChat && window.KurtApp && typeof window.KurtApp.sendPrompt === "function") {
window.KurtApp.sendPrompt("Ekran analizi: " + summaryText);
}

return {
width: sampleBundle.sourceWidth,
height: sampleBundle.sourceHeight,
aspectRatio: aspectRatio,
theme: themeLabel,
brightnessPct: stats.brightnessPct,
contrastPct: stats.contrastPct,
avgR: stats.avgR,
avgG: stats.avgG,
avgB: stats.avgB,
dominantChannel: stats.dominantChannel,
summary: summaryText
};
}, null);
}

function startAutoScanLoop(intervalSec) {
stopAutoScanLoop();
const sec = clampScreenNum(intervalSec || 5, 1, 60, 5);
autoScanIntervalMs = sec * 1000;
autoScanTimerId = setInterval(function() {
if (isSharingActive) {
analyzeCurrentScreenFrame(false);
}
}, autoScanIntervalMs);
return sec;
}

function stopAutoScanLoop() {
if (autoScanTimerId !== null) {
clearInterval(autoScanTimerId);
autoScanTimerId = null;
}
autoScanIntervalMs = 0;
return true;
}

function downloadLastSnapshotPng(fileNameOut) {
if (!lastSnapshotDataUrl) {
return false;
}
const link = document.createElement("a");
link.href = lastSnapshotDataUrl;
link.download = sanitizeScreenLabel(fileNameOut, "kurt-ekran-karesi") + ".png";
link.click();
return true;
}

function getScreenStudioState() {
return {
sharing: isSharingActive,
hasStream: Boolean(activeMediaStream),
apiSupported: hasDisplayMediaSupport(),
autoScanActive: autoScanTimerId !== null,
autoScanIntervalMs: autoScanIntervalMs,
totalCaptures: totalCapturesCount,
totalAnalyses: totalAnalysesCount,
lastFrameWidth: lastFrameWidth,
lastFrameHeight: lastFrameHeight,
lastSummary: lastAnalysisSummary,
lastError: lastErrorMessage,
historyCount: snapshotHistory.length
};
}

function getSnapshotHistory() {
return snapshotHistory.slice();
}

function clearScreenHistory() {
snapshotHistory = [];
lastAnalysisSummary = "";
lastSnapshotDataUrl = "";
lastErrorMessage = "";
persistScreenState();
setScreenAnalysisText("Ekran geçmişi temizlendi.");
return true;
}

function resetScreenStudio() {
stopScreenShare();
totalCapturesCount = 0;
totalAnalysesCount = 0;
lastAnalysisSummary = "";
lastSnapshotDataUrl = "";
lastErrorMessage = "";
lastFrameWidth = 0;
lastFrameHeight = 0;
snapshotHistory = [];
localStorage.removeItem(SCREEN_STORAGE_KEY);
setScreenAnalysisText("Ekran stüdyosu sıfırlandı.");
return true;
}

function bindScreenStudioControls() {
runSafe(function() {
const startModalBtn = document.getElementById("btn-start-screen-modal");
const analyzeModalBtn = document.getElementById("btn-analyze-screen-modal");
const captureStripBtn = document.getElementById("btn-capture-screen-frame");
const stopStripBtn = document.getElementById("btn-stop-screen-share");

if (startModalBtn) {
startModalBtn.addEventListener("click", function() {
toggleScreenShare();
});
}

if (analyzeModalBtn) {
analyzeModalBtn.addEventListener("click", function() {
analyzeCurrentScreenFrame(false);
});
}

if (captureStripBtn) {
captureStripBtn.addEventListener("click", function() {
const cap = captureScreenFrame(false);
if (cap) {
analyzeCurrentScreenFrame(false);
}
});
}

if (stopStripBtn) {
stopStripBtn.addEventListener("click", function() {
stopScreenShare();
});
}

syncScreenButtonLabels();
if (lastAnalysisSummary) {
setScreenAnalysisText(lastAnalysisSummary);
}
});
}

function initScreenStudio() {
restoreScreenState();
if (document.readyState === "loading") {
document.addEventListener("DOMContentLoaded", bindScreenStudioControls);
} else {
bindScreenStudioControls();
}
}

initScreenStudio();

window.KurtScreen = {
startShare: startScreenShare,
stopShare: stopScreenShare,
toggleShare: toggleScreenShare,
captureFrame: captureScreenFrame,
analyzeFrame: analyzeCurrentScreenFrame,
startAutoScan: startAutoScanLoop,
stopAutoScan: stopAutoScanLoop,
downloadSnapshot: downloadLastSnapshotPng,
getState: getScreenStudioState,
getHistory: getSnapshotHistory,
clearHistory: clearScreenHistory,
resetStudio: resetScreenStudio,
isSupported: hasDisplayMediaSupport
};

window.KurtScreenMeta = {
version: "10.0",
loadedAt: new Date().toISOString()
};
function verifyKurtScreenStudio() {
const st = getScreenStudioState();
return Boolean(st && typeof st.apiSupported === "boolean" && typeof st.totalAnalyses === "number");
}
window.verifyKurtScreenStudio = verifyKurtScreenStudio;
function getActiveTrackCount() {
if (!activeMediaStream || typeof activeMediaStream.getTracks !== "function") {
return 0;
}
return activeMediaStream.getTracks().length;
}
window.getKurtScreenTrackCount = getActiveTrackCount;
function getActiveVideoTrackLabel() {
if (!activeMediaStream || typeof activeMediaStream.getVideoTracks !== "function") {
return "";
}
const vTracks = activeMediaStream.getVideoTracks();
if (!vTracks || vTracks.length === 0) {
return "";
}
return String(vTracks[0].label || "");
}
window.getKurtScreenTrackLabel = getActiveVideoTrackLabel;
function getActiveVideoDimensions() {
const vEl = getScreenVideoElement();
if (!vEl) {
return { width: 0, height: 0 };
}
return {
width: Number(vEl.videoWidth) || 0,
height: Number(vEl.videoHeight) || 0
};
}
window.getKurtScreenVideoDimensions = getActiveVideoDimensions;
function isScreenVideoReady() {
const vEl = getScreenVideoElement();
return Boolean(isSharingActive && vEl && vEl.readyState >= 2);
}
window.isKurtScreenVideoReady = isScreenVideoReady;
function getLastScreenError() {
return lastErrorMessage;
}
window.getKurtLastScreenError = getLastScreenError;
function getLastScreenSummary() {
return lastAnalysisSummary;
}
window.getKurtLastScreenSummary = getLastScreenSummary;
function getTotalScreenCaptures() {
return totalCapturesCount;
}
window.getKurtTotalScreenCaptures = getTotalScreenCaptures;
function getTotalScreenAnalyses() {
return totalAnalysesCount;
}
window.getKurtTotalScreenAnalyses = getTotalScreenAnalyses;
function hasSnapshotAvailable() {
return Boolean(lastSnapshotDataUrl);
}
window.hasKurtSnapshotAvailable = hasSnapshotAvailable;
function formatScreenMetricsLine() {
return "Yakalamalar: " + totalCapturesCount + " | Analizler: " + totalAnalysesCount + " | Son kare: " + lastFrameWidth + "x" + lastFrameHeight;
}
window.formatKurtScreenMetrics = formatScreenMetricsLine;
function exportScreenStudioJson() {
return JSON.stringify({
exportedAt: new Date().toISOString(),
state: getScreenStudioState(),
history: snapshotHistory
}, null, 2);
}
window.exportKurtScreenStudioJson = exportScreenStudioJson;
function searchScreenSnapshotsByTime(timeQuery) {
const needle = String(timeQuery || "").toLowerCase().trim();
if (!needle) {
return [];
}
return snapshotHistory.filter(function(item) {
return String(item.capturedAt || "").toLowerCase().includes(needle);
});
}
window.searchKurtScreenSnapshots = searchScreenSnapshotsByTime;
function getAutoScanIntervalSec() {
return autoScanIntervalMs > 0 ? roundScreenNum(autoScanIntervalMs / 1000, 2) : 0;
}
window.getKurtAutoScanIntervalSec = getAutoScanIntervalSec;
function pingScreenStudio() {
return {
alive: true,
version: "10.0",
sharing: isSharingActive,
supported: hasDisplayMediaSupport()
};
}
window.pingKurtScreenStudio = pingScreenStudio;
})();
