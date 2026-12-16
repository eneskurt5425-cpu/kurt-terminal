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
recorder.stop();(function() {
const ingestedFiles = [];
function formatBytes(bytes) {
const num = Number(bytes || 0);
if (num < 1024) {
return num + " B";
}
if (num < 1048576) {
return (num / 1024).toFixed(1) + " KB";
}
return (num / 1048576).toFixed(2) + " MB";
}
function updateBadge() {
const badge = document.getElementById("media-count-badge");
if (badge) {
badge.textContent = ingestedFiles.length + " dosya";
}
}
function inspectItem(item) {
const inspector = document.getElementById("media-inspector");
if (!inspector || !item) {
return;
}
inspector.innerHTML = "";
const meta = document.createElement("div");
meta.className = "inspector-meta";
meta.textContent = "Dosya: " + item.name + " | Tür: " + (item.type || "bilinmiyor") + " | Boyut: " + formatBytes(item.size);
inspector.appendChild(meta);

if (item.type.startsWith("image/") && item.url) {
const img = document.createElement("img");
img.src = item.url;
img.alt = item.name;
img.className = "inspector-preview-img";
inspector.appendChild(img);
} else if (item.type.startsWith("video/") && item.url) {
const vid = document.createElement("video");
vid.src = item.url;
vid.controls = true;
vid.className = "inspector-preview-video";
inspector.appendChild(vid);
} else if (item.type.startsWith("audio/") && item.url) {
const aud = document.createElement("audio");
aud.src = item.url;
aud.controls = true;
inspector.appendChild(aud);
} else if (typeof item.textPreview === "string" && item.textPreview.length > 0) {
const pre = document.createElement("pre");
pre.className = "inspector-text";
pre.textContent = item.textPreview.slice(0, 600);
inspector.appendChild(pre);
}
}
function ingestUnlimitedFiles(fileList, trayEl) {
if (!fileList || fileList.length === 0) {
return;
}
const targetTray = trayEl || document.getElementById("media-tray");
Array.from(fileList).forEach(function(file, idx) {
const url = URL.createObjectURL(file);
const record = {
id: Date.now() + "_" + idx + "_" + Math.random().toString(36).slice(2, 7),
name: file.name,
type: file.type || "application/octet-stream",
size: file.size || 0,
url: url,
textPreview: ""
};
if (
record.type.startsWith("text/") ||
/\.(txt|md|json|csv|js|html|css|py|ino|xml|log)$/i.test(record.name)
) {
file.text().then(function(txt) {
record.textPreview = txt;
}).catch(function() {
record.textPreview = "";
});
}
ingestedFiles.push(record);
if (targetTray) {
const chip = document.createElement("button");
chip.type = "button";
chip.className = "media-chip";
chip.textContent = record.name + " (" + formatBytes(record.size) + ")";
chip.addEventListener("click", function() {
inspectItem(record);
});
targetTray.appendChild(chip);
}
if (idx === fileList.length - 1) {
inspectItem(record);
}
});
updateBadge();
}
function drawSceneFrame(ctx, w, h, promptText, styleName, phase) {
const cleanPrompt = (promptText || "KURT Kognitif Sahne").trim();
ctx.clearRect(0, 0, w, h);

const grad = ctx.createLinearGradient(0, 0, w, h);
if (styleName === "blueprint") {
grad.addColorStop(0, "#091e3a");
grad.addColorStop(1, "#0f3d68");
} else if (styleName === "neon-grid") {
grad.addColorStop(0, "#0b0f19");
grad.addColorStop(1, "#1f1135");
} else if (styleName === "minimal-dark") {
grad.addColorStop(0, "#111317");
grad.addColorStop(1, "#1e222a");
} else {
grad.addColorStop(0, "#101622");
grad.addColorStop(1, "#26182c");
}
ctx.fillStyle = grad;
ctx.fillRect(0, 0, w, h);

ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
ctx.lineWidth = 1;
const step = 32;
for (let x = 0; x <= w; x += step) {
ctx.beginPath();
ctx.moveTo(x, 0);
ctx.lineTo(x, h);
ctx.stroke();
}
for (let y = 0; y <= h; y += step) {
ctx.beginPath();
ctx.moveTo(0, y);
ctx.lineTo(w, y);
ctx.stroke();
}

const cx = w * 0.5;
const cy = h * 0.44;
const radius = 56 + Math.sin(phase * 4) * 6;
ctx.strokeStyle = "#f59e0b";
ctx.lineWidth = 3;
ctx.beginPath();
ctx.arc(cx, cy, radius, 0, Math.PI * 2);
ctx.stroke();

ctx.save();
ctx.translate(cx, cy);
ctx.rotate(phase * 1.2);
ctx.strokeStyle = "#38bdf8";
ctx.lineWidth = 2;
for (let i = 0; i < 6; i += 1) {
const angle = (Math.PI / 3) * i;
ctx.beginPath();
ctx.moveTo(0, 0);
ctx.lineTo(Math.cos(angle) * (radius + 18), Math.sin(angle) * (radius + 18));
ctx.stroke();
}
ctx.restore();

ctx.fillStyle = "#f8fafc";
ctx.font = "bold 20px sans-serif";
ctx.textAlign = "center";
ctx.fillText("KURT STÜDYO • " + styleName.toUpperCase(), cx, h - 54);

ctx.fillStyle = "#cbd5e1";
ctx.font = "15px sans-serif";
ctx.fillText(cleanPrompt.slice(0, 68), cx, h - 26);
}
function renderGeneratedImage(promptText, styleName, canvasEl) {
const canvas = canvasEl || document.getElementById("kurt-gen-canvas");
if (!canvas) {
return;
}
const ctx = canvas.getContext("2d");
if (!ctx) {
return;
}
drawSceneFrame(ctx, canvas.width, canvas.height, promptText, styleName || "wolf-crest", 0.35);
}
function renderGeneratedVideo(promptText, styleName, durationSec, videoEl, canvasEl) {
const canvas = canvasEl || document.getElementById("kurt-gen-canvas");
const video = videoEl || document.getElementById("kurt-gen-video");
if (!canvas || !video) {
return;
}
const ctx = canvas.getContext("2d");
if (!ctx) {
return;
}
const seconds = Math.max(2, Math.min(10, Number(durationSec || 3)));
if (typeof canvas.captureStream === "function" && typeof MediaRecorder !== "undefined") {
const stream = canvas.captureStream(24);
const chunks = [];
let recorder;
try {
recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
} catch (err) {
recorder = new MediaRecorder(stream);
}
recorder.ondataavailable = function(ev) {
if (ev.data && ev.data.size > 0) {
chunks.push(ev.data);
}
};
recorder.onstop = function() {
const blob = new Blob(chunks, { type: "video/webm" });
video.src = URL.createObjectURL(blob);
video.classList.remove("hidden");
video.play().catch(function() {});
};
recorder.start();
const start = performance.now();
const totalMs = seconds * 1000;
function tick(now) {
const elapsed = now - start;
const progress = Math.min(1, elapsed / totalMs);
drawSceneFrame(ctx, canvas.width, canvas.height, promptText, styleName || "wolf-crest", progress * Math.PI * 2);
if (elapsed < totalMs) {
requestAnimationFrame(tick);
} else {
recorder.stop();
}
}
requestAnimationFrame(tick);
} else {
drawSceneFrame(ctx, canvas.width, canvas.height, promptText, styleName || "wolf-crest", 0.8);
canvas.classList.remove("hidden");
}
}
function getActiveContextSummary() {
if (ingestedFiles.length === 0) {
return "";
}
const names = ingestedFiles.slice(-4).map(function(f) {
return f.name + " (" + formatBytes(f.size) + ")";
});
return ingestedFiles.length + " dosya yüklü -> " + names.join(", ");
}
window.KurtMedia = {
ingestUnlimitedFiles: ingestUnlimitedFiles,
renderGeneratedImage: renderGeneratedImage,
renderGeneratedVideo: renderGeneratedVideo,
getActiveContextSummary: getActiveContextSummary,
getFiles: function() {
return ingestedFiles.slice();
}
};
})();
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
