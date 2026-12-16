(function() {
const chunkStore = [];
function ingestUnlimitedFiles(fileList, trayEl) {
const files = Array.from(fileList || []);
if (!files.length || !trayEl) {
return;
}
trayEl.classList.remove("hidden");
files.forEach(function(file) {
const chunkSize = 1048576;
let offset = 0;
let partCount = 0;
const reader = new FileReader();
reader.onload = function(ev) {
chunkStore.push({
fileName: file.name,
mimeType: file.type,
part: partCount,
size: ev.target.result ? ev.target.result.byteLength : 0
});
partCount += 1;
offset += chunkSize;
if (offset < file.size) {
stepRead();
} else {
const chip = document.createElement("span");
chip.className = "media-chip";
chip.textContent = file.name + " (" + partCount + " parça)";
trayEl.appendChild(chip);
}
};
function stepRead() {
const slice = file.slice(offset, offset + chunkSize);
reader.readAsArrayBuffer(slice);
}
stepRead();
});
}
function renderGeneratedImage(promptText, styleMode, canvasEl) {
if (!canvasEl) {
return;
}
const ctx = canvasEl.getContext("2d");
if (!ctx) {
return;
}
canvasEl.classList.remove("hidden");
const w = canvasEl.width;
const h = canvasEl.height;
ctx.clearRect(0, 0, w, h);
const grad = ctx.createLinearGradient(0, 0, w, h);
if (styleMode === "aurora") {
grad.addColorStop(0, "#15263a");
grad.addColorStop(0.5, "#23394e");
grad.addColorStop(1, "#2a2742");
} else if (styleMode === "diagram") {
grad.addColorStop(0, "#111c2c");
grad.addColorStop(1, "#1e3247");
} else {
grad.addColorStop(0, "#0e1726");
grad.addColorStop(1, "#1d3140");
}
ctx.fillStyle = grad;
ctx.fillRect(0, 0, w, h);
ctx.strokeStyle = "rgba(201, 180, 147, 0.5)";
ctx.lineWidth = 2;
for (let i = 0; i < 6; i += 1) {
ctx.beginPath();
ctx.arc(150 + i * 76, 145, 28 + i * 7, 0, Math.PI * 2);
ctx.stroke();
}
ctx.fillStyle = "#e6ecf5";
ctx.font = "bold 19px system-ui, sans-serif";
ctx.fillText("KURT AI Görsel Çıktısı", 28, 44);
ctx.font = "14px system-ui, sans-serif";
ctx.fillStyle = "#c9b493";
ctx.fillText(String(promptText || "KURT AI Sahne").slice(0, 72), 28, 72);
}
function renderGeneratedVideo(promptText, styleMode, durationSec, videoEl, canvasEl) {
if (!videoEl || !canvasEl || !canvasEl.captureStream) {
return;
}
const seconds = Math.max(1, Math.min(20, parseInt(durationSec, 10) || 3));
const stream = canvasEl.captureStream(24);
if (typeof MediaRecorder === "undefined") {
renderGeneratedImage(promptText, styleMode, canvasEl);
return;
}
const chunks = [];
let recorder = null;
try {
recorder = new MediaRecorder(stream);
} catch (err) {
renderGeneratedImage(promptText, styleMode, canvasEl);
return;
}
recorder.ondataavailable = function(evt) {
if (evt.data && evt.data.size > 0) {
chunks.push(evt.data);
}
};
recorder.onstop = function() {
const blob = new Blob(chunks, { type: "video/webm" });
const url = URL.createObjectURL(blob);
videoEl.src = url;
videoEl.classList.remove("hidden");
videoEl.play().catch(function() {});
};
recorder.start();
const startTs = Date.now();
const timer = setInterval(function() {
const elapsed = (Date.now() - startTs) / 1000;
renderGeneratedImage(promptText + " [" + elapsed.toFixed(1) + "s]", styleMode, canvasEl);
if (elapsed >= seconds) {
clearInterval(timer);
if (recorder.state !== "inactive") {
recorder.stop();
}
}
}, 120);
}
window.KurtMedia = {
ingestUnlimitedFiles: ingestUnlimitedFiles,
renderGeneratedImage: renderGeneratedImage,
renderGeneratedVideo: renderGeneratedVideo
};
})();
