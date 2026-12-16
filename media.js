(function() {
const uploadedFiles = [];
const activeObjectUrls = [];
let previewAnimFrameId = null;

function safeCall(fn, fallbackVal) {
try {
return fn();
} catch (err) {
return fallbackVal;
}
}

function clampNumber(val, minVal, maxVal, defaultVal) {
const num = Number(val);
if (!Number.isFinite(num)) {
return defaultVal;
}
return Math.max(minVal, Math.min(maxVal, num));
}

function formatSize(bytes) {
const num = clampNumber(bytes, 0, Number.MAX_SAFE_INTEGER, 0);
if (num < 1024) {
return num + " B";
}
if (num < 1048576) {
return (num / 1024).toFixed(1) + " KB";
}
if (num < 1073741824) {
return (num / 1048576).toFixed(2) + " MB";
}
return (num / 1073741824).toFixed(2) + " GB";
}

function isTextLikeFile(fileName, mimeType) {
const name = String(fileName || "").toLowerCase();
const mime = String(mimeType || "").toLowerCase();
if (mime.startsWith("text/") || mime.includes("json") || mime.includes("xml") || mime.includes("javascript")) {
return true;
}
return /\.(txt|md|markdown|json|csv|tsv|js|mjs|cjs|ts|html|htm|css|scss|py|ino|cpp|c|h|hpp|xml|yaml|yml|toml|ini|cfg|log|sql|sh|bat|ps1)$/i.test(name);
}

function refreshFileCounter() {
safeCall(function() {
const badge = document.getElementById("media-count-badge");
if (badge) {
badge.textContent = uploadedFiles.length + " dosya";
}
});
}

function clearInspectorNode(inspector) {
while (inspector.firstChild) {
inspector.removeChild(inspector.firstChild);
}
}

function buildMetaLine(entry) {
const line = document.createElement("div");
line.className = "inspector-header";
const safeName = String(entry.name || "isimsiz");
const safeType = String(entry.type || "bilinmeyen");
line.textContent = "Dosya: " + safeName + " | Tür: " + safeType + " | Boyut: " + formatSize(entry.size);
return line;
}

function buildImagePreview(entry) {
const img = document.createElement("img");
img.src = entry.url;
img.alt = entry.name || "Yüklenen görsel";
img.className = "inspector-media";
img.loading = "lazy";
return img;
}

function buildVideoPreview(entry) {
const vid = document.createElement("video");
vid.src = entry.url;
vid.controls = true;
vid.playsInline = true;
vid.preload = "metadata";
vid.className = "inspector-media";
return vid;
}

function buildAudioPreview(entry) {
const aud = document.createElement("audio");
aud.src = entry.url;
aud.controls = true;
aud.preload = "metadata";
return aud;
}

function buildTextPreview(entry) {
const pre = document.createElement("pre");
pre.className = "inspector-code";
const content = String(entry.textPreview || "");
pre.textContent = content.length > 1400 ? content.slice(0, 1400) + "\n... (devamı kısaltıldı)" : content;
return pre;
}

function buildFileSummaryCard(entry) {
const box = document.createElement("div");
box.className = "info-box";
box.textContent = "Önizleme modu: " + (entry.type || "ikili dosya") + " | Kayıt ID: " + entry.id;
return box;
}

function showFileInInspector(entry) {
safeCall(function() {
const inspector = document.getElementById("media-inspector");
if (!inspector || !entry) {
return;
}
inspector.classList.remove("hidden");
clearInspectorNode(inspector);
inspector.appendChild(buildMetaLine(entry));

const mime = String(entry.type || "").toLowerCase();
if (mime.startsWith("image/") && entry.url) {
inspector.appendChild(buildImagePreview(entry));
} else if (mime.startsWith("video/") && entry.url) {
inspector.appendChild(buildVideoPreview(entry));
} else if (mime.startsWith("audio/") && entry.url) {
inspector.appendChild(buildAudioPreview(entry));
} else if (typeof entry.textPreview === "string" && entry.textPreview.length > 0) {
inspector.appendChild(buildTextPreview(entry));
} else {
inspector.appendChild(buildFileSummaryCard(entry));
}
});
}

function createFileChip(entry, tray) {
const chip = document.createElement("button");
chip.type = "button";
chip.className = "media-chip btn-secondary";
chip.textContent = (entry.name || "dosya") + " (" + formatSize(entry.size) + ")";
chip.addEventListener("click", function() {
showFileInInspector(entry);
});
tray.appendChild(chip);
}

function readTextIfApplicable(file, entry, onDone) {
if (!isTextLikeFile(file.name, file.type)) {
if (typeof onDone === "function") {
onDone(entry);
}
return;
}
if (typeof file.text === "function") {
file.text().then(function(txt) {
entry.textPreview = String(txt || "");
if (typeof onDone === "function") {
onDone(entry);
}
}).catch(function() {
entry.textPreview = "";
if (typeof onDone === "function") {
onDone(entry);
}
});
return;
}
if (typeof FileReader !== "undefined") {
const reader = new FileReader();
reader.onload = function() {
entry.textPreview = String(reader.result || "");
if (typeof onDone === "function") {
onDone(entry);
}
};
reader.onerror = function() {
entry.textPreview = "";
if (typeof onDone === "function") {
onDone(entry);
}
};
reader.readAsText(file);
}
}

function ingestUnlimitedFiles(fileList, trayContainer) {
safeCall(function() {
if (!fileList || fileList.length === 0) {
return;
}
const tray = trayContainer || document.getElementById("media-tray");
if (tray) {
tray.classList.remove("hidden");
}
const filesArray = Array.from(fileList);
let lastEntry = null;

filesArray.forEach(function(file, idx) {
if (!file) {
return;
}
let objectUrl = "";
if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
objectUrl = URL.createObjectURL(file);
activeObjectUrls.push(objectUrl);
}
const entry = {
id: "f_" + Date.now() + "_" + idx + "_" + Math.random().toString(36).slice(2, 8),
name: String(file.name || ("dosya_" + (idx + 1))),
type: String(file.type || "application/octet-stream"),
size: clampNumber(file.size, 0, Number.MAX_SAFE_INTEGER, 0),
url: objectUrl,
textPreview: ""
};

uploadedFiles.push(entry);
lastEntry = entry;

if (tray) {
createFileChip(entry, tray);
}

readTextIfApplicable(file, entry, function(updatedEntry) {
const inspector = document.getElementById("media-inspector");
if (inspector && !inspector.classList.contains("hidden") && updatedEntry === lastEntry) {
showFileInInspector(updatedEntry);
}
});
});

refreshFileCounter();
if (lastEntry) {
showFileInInspector(lastEntry);
}
});
}

function getUploadedFilesSnapshot() {
return uploadedFiles.map(function(f) {
return {
id: f.id,
name: f.name,
type: f.type,
size: f.size,
hasText: Boolean(f.textPreview)
};
});
}

function clearUploadedFiles() {
safeCall(function() {
while (activeObjectUrls.length > 0) {
const u = activeObjectUrls.pop();
if (u && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
URL.revokeObjectURL(u);
}
}
uploadedFiles.length = 0;
const tray = document.getElementById("media-tray");
if (tray) {
while (tray.firstChild) {
tray.removeChild(tray.firstChild);
}
tray.classList.add("hidden");
}
const inspector = document.getElementById("media-inspector");
if (inspector) {
clearInspectorNode(inspector);
inspector.classList.add("hidden");
}
refreshFileCounter();
});
}

function rotatePoint3D(pt, rx, ry, rz) {
const x = pt[0];
const y = pt[1];
const z = pt[2];

const cosY = Math.cos(ry);
const sinY = Math.sin(ry);
const x1 = x * cosY - z * sinY;
const z1 = z * cosY + x * sinY;

const cosX = Math.cos(rx);
const sinX = Math.sin(rx);
const y2 = y * cosX - z1 * sinX;
const z2 = z1 * cosX + y * sinX;

const cosZ = Math.cos(rz);
const sinZ = Math.sin(rz);
const x3 = x1 * cosZ - y2 * sinZ;
const y3 = y2 * cosZ + x1 * sinZ;

return [x3, y3, z2];
}

function projectToScreen(pt3d, fov, cx, cy) {
const depth = Math.max(90, fov + pt3d[2]);
const factor = fov / depth;
return {
x: cx + pt3d[0] * factor,
y: cy + pt3d[1] * factor,
scale: factor,
z: pt3d[2]
};
}

function drawPolygonEdges(ctx, screenPts, edges, strokeStyle, lineWidth, dashPattern) {
ctx.save();
ctx.strokeStyle = strokeStyle;
ctx.lineWidth = lineWidth || 2;
if (Array.isArray(dashPattern)) {
ctx.setLineDash(dashPattern);
}
edges.forEach(function(pair) {
const a = screenPts[pair[0]];
const b = screenPts[pair[1]];
if (!a || !b) {
return;
}
ctx.beginPath();
ctx.moveTo(a.x, a.y);
ctx.lineTo(b.x, b.y);
ctx.stroke();
});
ctx.restore();
}

function drawVertexNodes(ctx, screenPts, fillStyle, radius) {
ctx.save();
ctx.fillStyle = fillStyle || "#f8fafc";
const r = radius || 2.5;
screenPts.forEach(function(p) {
ctx.beginPath();
ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
ctx.fill();
});
ctx.restore();
}

function draw3DCubeAssembly(ctx, cx, cy, size, rx, ry, rz, primaryColor, secondaryColor) {
const h = size * 0.5;
const localVerts = [
[-h, -h, -h], [h, -h, -h], [h, h, -h], [-h, h, -h],
[-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]
];
const edges = [
[0, 1], [1, 2], [2, 3], [3, 0],
[4, 5], [5, 6], [6, 7], [7, 4],
[0, 4], [1, 5], [2, 6], [3, 7]
];
const diagEdges = [
[0, 6], [1, 7], [2, 4], [3, 5]
];
const rotated = localVerts.map(function(v) {
return rotatePoint3D(v, rx, ry, rz);
});
const projected = rotated.map(function(v) {
return projectToScreen(v, 380, cx, cy);
});
drawPolygonEdges(ctx, projected, edges, primaryColor || "#38bdf8", 2.2, null);
drawPolygonEdges(ctx, projected, diagEdges, secondaryColor || "rgba(245, 158, 11, 0.35)", 1.0, [4, 4]);
drawVertexNodes(ctx, projected, "#e2e8f0", 2.6);
}

function draw3DPyramidAssembly(ctx, cx, cy, baseSize, heightSize, rx, ry, rz, accentColor) {
const half = baseSize * 0.5;
const topY = -heightSize * 0.55;
const botY = heightSize * 0.45;
const localVerts = [
[-half, botY, -half],
[half, botY, -half],
[half, botY, half],
[-half, botY, half],
[0, topY, 0]
];
const edges = [
[0, 1], [1, 2], [2, 3], [3, 0],
[0, 4], [1, 4], [2, 4], [3, 4]
];
const rotated = localVerts.map(function(v) {
return rotatePoint3D(v, rx, ry, rz);
});
const projected = rotated.map(function(v) {
return projectToScreen(v, 380, cx, cy);
});
drawPolygonEdges(ctx, projected, edges, accentColor || "#f59e0b", 1.9, null);
drawVertexNodes(ctx, projected, "#fbbf24", 2.4);
}

function drawCoordinateGrid(ctx, w, h, styleName, phase) {
ctx.save();
ctx.strokeStyle = styleName === "blueprint"
? "rgba(125, 211, 252, 0.11)"
: "rgba(148, 163, 184, 0.08)";
ctx.lineWidth = 1;

const step = 32;
const shiftX = (phase * 12) % step;
const shiftY = (phase * 8) % step;

for (let x = -step + shiftX; x <= w + step; x += step) {
ctx.beginPath();
ctx.moveTo(x, 0);
ctx.lineTo(x, h);
ctx.stroke();
}
for (let y = -step + shiftY; y <= h + step; y += step) {
ctx.beginPath();
ctx.moveTo(0, y);
ctx.lineTo(w, y);
ctx.stroke();
}

ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
ctx.beginPath();
ctx.moveTo(w * 0.5, 0);
ctx.lineTo(w * 0.5, h);
ctx.moveTo(0, h * 0.52);
ctx.lineTo(w, h * 0.52);
ctx.stroke();
ctx.restore();
}

function drawOrbitalRings(ctx, cx, cy, phase, styleName) {
ctx.save();
const ringCount = 3;
for (let i = 0; i < ringCount; i++) {
const radius = 58 + i * 24 + Math.sin(phase + i) * 4;
ctx.strokeStyle = i === 0
? "rgba(56, 189, 248, 0.42)"
: i === 1
? "rgba(245, 158, 11, 0.30)"
: "rgba(168, 85, 247, 0.24)";
ctx.lineWidth = 1.4;
ctx.beginPath();
ctx.ellipse(cx, cy, radius * 1.25, radius * 0.58, phase * 0.35 + i * 0.5, 0, Math.PI * 2);
ctx.stroke();
}
if (styleName === "aurora") {
for (let p = 0; p < 12; p++) {
const ang = phase * 1.1 + (p * Math.PI * 2) / 12;
const px = cx + Math.cos(ang) * 115;
const py = cy + Math.sin(ang * 1.4) * 52;
ctx.fillStyle = p % 2 === 0 ? "#38bdf8" : "#f59e0b";
ctx.beginPath();
ctx.arc(px, py, 3, 0, Math.PI * 2);
ctx.fill();
}
}
ctx.restore();
}

function buildSceneGradient(ctx, w, h, styleName) {
const grad = ctx.createLinearGradient(0, 0, w, h);
if (styleName === "blueprint") {
grad.addColorStop(0, "#06182e");
grad.addColorStop(0.5, "#0a2a4d");
grad.addColorStop(1, "#081d36");
} else if (styleName === "aurora") {
grad.addColorStop(0, "#090d1c");
grad.addColorStop(0.5, "#17193b");
grad.addColorStop(1, "#0d1b2a");
} else if (styleName === "diagram") {
grad.addColorStop(0, "#0d1321");
grad.addColorStop(0.5, "#162033");
grad.addColorStop(1, "#0b101b");
} else {
grad.addColorStop(0, "#080c16");
grad.addColorStop(0.5, "#151228");
grad.addColorStop(1, "#0a1120");
}
return grad;
}

function drawHudOverlay(ctx, w, h, promptText, styleName, phase) {
const cleanPrompt = String(promptText || "KURT AI 3D, Görsel ve Video Stüdyosu").trim();
const modeLabel = String(styleName || "wolf-crest").toUpperCase();
const degY = Math.round(((phase * 57.2958) % 360 + 360) % 360);

ctx.save();
ctx.fillStyle = "rgba(8, 12, 22, 0.68)";
ctx.fillRect(0, h - 56, w, 56);

ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
ctx.lineWidth = 1;
ctx.beginPath();
ctx.moveTo(0, h - 56);
ctx.lineTo(w, h - 56);
ctx.stroke();

ctx.fillStyle = "#f8fafc";
ctx.font = "bold 15px sans-serif";
ctx.textAlign = "left";
ctx.fillText("KURT AI • Enes KURT | Mod: " + modeLabel, 16, h - 32);

ctx.fillStyle = "#38bdf8";
ctx.font = "12px monospace";
ctx.textAlign = "right";
ctx.fillText("3D Yaw: " + degY + "°", w - 16, h - 32);

ctx.fillStyle = "#cbd5e1";
ctx.font = "13px sans-serif";
ctx.textAlign = "left";
ctx.fillText(cleanPrompt.slice(0, 96), 16, h - 12);
ctx.restore();
}

function renderSceneFrame(ctx, w, h, promptText, styleName, phase) {
ctx.clearRect(0, 0, w, h);
ctx.fillStyle = buildSceneGradient(ctx, w, h, styleName);
ctx.fillRect(0, 0, w, h);

drawCoordinateGrid(ctx, w, h, styleName, phase);

const cx = w * 0.5;
const cy = h * 0.44;
drawOrbitalRings(ctx, cx, cy, phase, styleName);

const ry = phase * 1.25;
const rx = 0.52 + Math.sin(phase * 0.8) * 0.32;
const rz = Math.cos(phase * 0.6) * 0.18;

if (styleName === "diagram") {
draw3DCubeAssembly(ctx, cx - 115, cy, 74, rx, ry, rz, "#38bdf8", "#94a3b8");
draw3DPyramidAssembly(ctx, cx + 115, cy, 86, 88, rx, -ry * 1.1, rz, "#f59e0b");
} else if (styleName === "blueprint") {
draw3DCubeAssembly(ctx, cx, cy, 104, rx, ry, rz, "#38bdf8", "#7dd3fc");
draw3DPyramidAssembly(ctx, cx, cy, 66, 68, -rx, ry * 1.3, -rz, "#fbbf24");
} else {
draw3DCubeAssembly(ctx, cx, cy, 96, rx, ry, rz, "#38bdf8", "#f59e0b");
draw3DCubeAssembly(ctx, cx, cy, 52, -rx * 0.9, -ry * 1.35, rz * 1.2, "#a855f7", "#38bdf8");
}

drawHudOverlay(ctx, w, h, promptText, styleName, phase);
}

function stopPreviewLoop() {
if (previewAnimFrameId !== null && typeof cancelAnimationFrame === "function") {
cancelAnimationFrame(previewAnimFrameId);
previewAnimFrameId = null;
}
}

function renderGeneratedImage(promptText, styleName, canvasEl) {
safeCall(function() {
stopPreviewLoop();
const canvas = canvasEl || document.getElementById("kurt-gen-canvas");
if (!canvas) {
return;
}
canvas.classList.remove("hidden");
const ctx = canvas.getContext("2d");
if (!ctx) {
return;
}
const w = canvas.width || 680;
const h = canvas.height || 280;
const startTs = performance.now();

function tickStaticOrGentle(now) {
const elapsedSec = (now - startTs) * 0.001;
const phase = 0.55 + Math.sin(elapsedSec * 1.2) * 0.14;
renderSceneFrame(ctx, w, h, promptText, styleName, phase);
if (elapsedSec < 2.2) {
previewAnimFrameId = requestAnimationFrame(tickStaticOrGentle);
} else {
previewAnimFrameId = null;
}
}

renderSceneFrame(ctx, w, h, promptText, styleName, 0.55);
if (typeof requestAnimationFrame === "function") {
previewAnimFrameId = requestAnimationFrame(tickStaticOrGentle);
}
});
}

function renderGeneratedVideo(promptText, styleName, durationSec, videoEl, canvasEl) {
safeCall(function() {
stopPreviewLoop();
const canvas = canvasEl || document.getElementById("kurt-gen-canvas");
const video = videoEl || document.getElementById("kurt-gen-video");
if (!canvas || !video) {
return;
}
canvas.classList.remove("hidden");
const ctx = canvas.getContext("2d");
if (!ctx) {
return;
}
const w = canvas.width || 680;
const h = canvas.height || 280;
const sec = clampNumber(durationSec, 2, 10, 3);
const totalMs = sec * 1000;
const startTs = performance.now();

const canRecord = typeof canvas.captureStream === "function" && typeof MediaRecorder !== "undefined";
let recorder = null;
const chunks = [];

if (canRecord) {
const stream = canvas.captureStream(24);
try {
recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
} catch (err) {
recorder = new MediaRecorder(stream);
}
recorder.ondataavailable = function(ev) {
if (ev && ev.data && ev.data.size > 0) {
chunks.push(ev.data);
}
};
recorder.onstop = function() {
const blob = new Blob(chunks, { type: "video/webm" });
const vidUrl = URL.createObjectURL(blob);
activeObjectUrls.push(vidUrl);
video.src = vidUrl;
video.classList.remove("hidden");
video.play().catch(function() {});
};
recorder.start();
}

function stepFrame(now) {
const elapsed = now - startTs;
const progress = Math.min(1, elapsed / totalMs);
const phase = progress * Math.PI * 2;
renderSceneFrame(ctx, w, h, promptText, styleName, phase);

if (elapsed < totalMs) {
previewAnimFrameId = requestAnimationFrame(stepFrame);
} else {
previewAnimFrameId = null;
if (recorder && recorder.state !== "inactive") {
recorder.stop();
}
}
}

renderSceneFrame(ctx, w, h, promptText, styleName, 0);
if (typeof requestAnimationFrame === "function") {
previewAnimFrameId = requestAnimationFrame(stepFrame);
}
});
}

function getActiveContextSummary() {
if (uploadedFiles.length === 0) {
return "";
}
const totalBytes = uploadedFiles.reduce(function(acc, item) {
return acc + clampNumber(item.size, 0, Number.MAX_SAFE_INTEGER, 0);
}, 0);
return uploadedFiles.length + " dosya yüklü (" + formatSize(totalBytes) + ")";
}

window.KurtMedia = {
ingestUnlimitedFiles: ingestUnlimitedFiles,
getUploadedFilesSnapshot: getUploadedFilesSnapshot,
clearUploadedFiles: clearUploadedFiles,
renderGeneratedImage: renderGeneratedImage,
renderGeneratedVideo: renderGeneratedVideo,
getActiveContextSummary: getActiveContextSummary
};
})();
