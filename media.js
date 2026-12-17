(function() {
const MEDIA_STORAGE_KEY = "kurt_media_state_v8";
const MAX_STORED_FILES = 50;
const DEFAULT_CANVAS_W = 680;
const DEFAULT_CANVAS_H = 320;
const PERSPECTIVE_FOV = 340;
const MIN_DEPTH_Z = 90;

let uploadedFiles = [];
let activeSceneMode = "cube-pyramid";
let activeVideoDurationSec = 3;
let activeRenderCount = 0;
let lastGeneratedDataUrl = "";
let lastGeneratedVideoUrl = "";
let isRecordingVideo = false;

function runSafe(fn, fallbackVal) {
try {
return fn();
} catch (err) {
return fallbackVal;
}
}

function clampVal(num, minVal, maxVal) {
const n = Number(num);
if (!Number.isFinite(n)) {
return minVal;
}
if (n < minVal) {
return minVal;
}
if (n > maxVal) {
return maxVal;
}
return n;
}

function roundNum(num, digits) {
const n = Number(num);
if (!Number.isFinite(n)) {
return 0;
}
const p = Math.pow(10, clampVal(digits, 0, 8));
return Math.round(n * p) / p;
}

function readStorage(key, fallbackVal) {
return runSafe(function() {
const raw = localStorage.getItem(key);
if (!raw) {
return fallbackVal;
}
const parsed = JSON.parse(raw);
return parsed !== null && parsed !== undefined ? parsed : fallbackVal;
}, fallbackVal);
}

function writeStorage(key, val) {
return runSafe(function() {
localStorage.setItem(key, JSON.stringify(val));
return true;
}, false);
}

function sanitizeLabel(rawText, fallbackStr) {
const cleaned = String(rawText || "")
.replace(/[\u0000-\u001F\u007F]/g, " ")
.replace(/\s+/g, " ")
.trim();
if (!cleaned) {
return fallbackStr || "KURT 3D";
}
return cleaned.slice(0, 72);
}

function restoreMediaState() {
const saved = readStorage(MEDIA_STORAGE_KEY, null);
if (!saved || typeof saved !== "object") {
return false;
}
if (Array.isArray(saved.files)) {
uploadedFiles = saved.files.slice(0, MAX_STORED_FILES);
}
if (typeof saved.mode === "string" && saved.mode) {
activeSceneMode = saved.mode;
}
if (Number(saved.duration) > 0) {
activeVideoDurationSec = clampVal(saved.duration, 1, 15);
}
if (Number(saved.renderCount) >= 0) {
activeRenderCount = Number(saved.renderCount);
}
return true;
}

function persistMediaState() {
writeStorage(MEDIA_STORAGE_KEY, {
files: uploadedFiles.slice(0, MAX_STORED_FILES),
mode: activeSceneMode,
duration: activeVideoDurationSec,
renderCount: activeRenderCount
});
}

function rotatePoint3D(pt, rotX, rotY, rotZ) {
const x0 = Number(pt.x) || 0;
const y0 = Number(pt.y) || 0;
const z0 = Number(pt.z) || 0;

const cosY = Math.cos(rotY);
const sinY = Math.sin(rotY);
const x1 = x0 * cosY - z0 * sinY;
const z1 = z0 * cosY + x0 * sinY;

const cosX = Math.cos(rotX);
const sinX = Math.sin(rotX);
const y2 = y0 * cosX - z1 * sinX;
const z2 = z1 * cosX + y0 * sinX;

const cosZ = Math.cos(rotZ);
const sinZ = Math.sin(rotZ);
const x3 = x1 * cosZ - y2 * sinZ;
const y3 = y2 * cosZ + x1 * sinZ;

return {
x: x3,
y: y3,
z: z2
};
}

function projectTo2D(pt3, cx, cy, fov) {
const safeFov = Number.isFinite(fov) && fov > 40 ? fov : PERSPECTIVE_FOV;
const depth = Math.max(MIN_DEPTH_Z, safeFov + (Number(pt3.z) || 0));
const scale = safeFov / depth;
return {
x: cx + (Number(pt3.x) || 0) * scale,
y: cy + (Number(pt3.y) || 0) * scale,
scale: roundNum(scale, 4)
};
}

function createCubeGeometry(sizeVal, offsetX, offsetY, offsetZ) {
const half = Math.max(8, Number(sizeVal) || 48) * 0.5;
const ox = Number(offsetX) || 0;
const oy = Number(offsetY) || 0;
const oz = Number(offsetZ) || 0;
const vertices = [
{ x: ox - half, y: oy - half, z: oz - half },
{ x: ox + half, y: oy - half, z: oz - half },
{ x: ox + half, y: oy + half, z: oz - half },
{ x: ox - half, y: oy + half, z: oz - half },
{ x: ox - half, y: oy - half, z: oz + half },
{ x: ox + half, y: oy - half, z: oz + half },
{ x: ox + half, y: oy + half, z: oz + half },
{ x: ox - half, y: oy + half, z: oz + half }
];
const edges = [
[0, 1], [1, 2], [2, 3], [3, 0],
[4, 5], [5, 6], [6, 7], [7, 4],
[0, 4], [1, 5], [2, 6], [3, 7]
];
return {
vertices: vertices,
edges: edges
};
}

function createPyramidGeometry(baseSize, heightVal, offsetX, offsetY, offsetZ) {
const half = Math.max(8, Number(baseSize) || 56) * 0.5;
const h = Math.max(10, Number(heightVal) || 64);
const ox = Number(offsetX) || 0;
const oy = Number(offsetY) || 0;
const oz = Number(offsetZ) || 0;
const vertices = [
{ x: ox - half, y: oy + h * 0.4, z: oz - half },
{ x: ox + half, y: oy + h * 0.4, z: oz - half },
{ x: ox + half, y: oy + h * 0.4, z: oz + half },
{ x: ox - half, y: oy + h * 0.4, z: oz + half },
{ x: ox, y: oy - h * 0.6, z: oz }
];
const edges = [
[0, 1], [1, 2], [2, 3], [3, 0],
[0, 4], [1, 4], [2, 4], [3, 4]
];
return {
vertices: vertices,
edges: edges
};
}

function drawMeshWireframe(ctx, mesh, rotX, rotY, rotZ, cx, cy, strokeColor, lineWidth) {
if (!ctx || !mesh || !Array.isArray(mesh.vertices) || !Array.isArray(mesh.edges)) {
return;
}
const projected = mesh.vertices.map(function(v) {
const rotated = rotatePoint3D(v, rotX, rotY, rotZ);
return projectTo2D(rotated, cx, cy, PERSPECTIVE_FOV);
});
ctx.save();
ctx.strokeStyle = strokeColor || "#4c8df6";
ctx.lineWidth = Number(lineWidth) || 2;
for (let i = 0; i < mesh.edges.length; i += 1) {
const pair = mesh.edges[i];
const pA = projected[pair[0]];
const pB = projected[pair[1]];
if (!pA || !pB) {
continue;
}
ctx.beginPath();
ctx.moveTo(pA.x, pA.y);
ctx.lineTo(pB.x, pB.y);
ctx.stroke();
}
ctx.restore();
}

function drawWaveGrid(ctx, w, h, phase, cx, cy) {
if (!ctx) {
return;
}
ctx.save();
ctx.strokeStyle = "rgba(76, 141, 246, 0.35)";
ctx.lineWidth = 1.2;
const cols = 10;
const rows = 8;
const spacing = 24;
for (let r = -rows; r <= rows; r += 1) {
ctx.beginPath();
for (let c = -cols; c <= cols; c += 1) {
const wx = c * spacing;
const wz = r * spacing;
const wy = Math.sin(c * 0.45 + phase) * Math.cos(r * 0.45 + phase) * 18;
const rot = rotatePoint3D({ x: wx, y: wy, z: wz }, 0.65, phase * 0.35, 0);
const pt = projectTo2D(rot, cx, cy, PERSPECTIVE_FOV);
if (c === -cols) {
ctx.moveTo(pt.x, pt.y);
} else {
ctx.lineTo(pt.x, pt.y);
}
}
ctx.stroke();
}
ctx.restore();
}

function drawSceneFrame(ctx, width, height, labelText, modeName, phaseAngle) {
const w = Number(width) || DEFAULT_CANVAS_W;
const h = Number(height) || DEFAULT_CANVAS_H;
const caption = sanitizeLabel(labelText, "KURT 3D");
const mode = String(modeName || activeSceneMode || "cube-pyramid");
const phase = Number(phaseAngle) || 0.65;

ctx.fillStyle = "#0b1220";
ctx.fillRect(0, 0, w, h);

ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
ctx.lineWidth = 1;
for (let gx = 40; gx < w; gx += 40) {
ctx.beginPath();
ctx.moveTo(gx, 0);
ctx.lineTo(gx, h);
ctx.stroke();
}
for (let gy = 40; gy < h; gy += 40) {
ctx.beginPath();
ctx.moveTo(0, gy);
ctx.lineTo(w, gy);
ctx.stroke();
}

const cx = w * 0.5;
const cy = h * 0.46;

if (mode === "dual-cube") {
const outerCube = createCubeGeometry(96, 0, 0, 0);
const innerCube = createCubeGeometry(48, 0, 0, 0);
drawMeshWireframe(ctx, outerCube, 0.55 + phase * 0.2, phase, phase * 0.4, cx, cy, "#4c8df6", 2.2);
drawMeshWireframe(ctx, innerCube, -phase * 0.5, -phase * 0.8, 0.3, cx, cy, "#38bdf8", 1.8);
} else if (mode === "grid-wave") {
drawWaveGrid(ctx, w, h, phase, cx, cy);
const floatCube = createCubeGeometry(54, 0, -24, 0);
drawMeshWireframe(ctx, floatCube, 0.45, phase * 1.1, 0.15, cx, cy, "#60a5fa", 2);
} else {
const baseCube = createCubeGeometry(74, -48, 12, 0);
const topPyramid = createPyramidGeometry(76, 68, 52, 10, 0);
drawMeshWireframe(ctx, baseCube, 0.52, phase, 0.2, cx, cy, "#4c8df6", 2.2);
drawMeshWireframe(ctx, topPyramid, 0.48, -phase * 0.9, -0.15, cx, cy, "#22d3ee", 2.2);
}

ctx.fillStyle = "#e2e8f0";
ctx.font = "600 14px sans-serif";
ctx.textAlign = "center";
ctx.fillText(caption, cx, h - 18);
}

function generate3DImage(promptText, canvasEl, modeOverride) {
return runSafe(function() {
if (!canvasEl) {
return "";
}
if (modeOverride) {
activeSceneMode = String(modeOverride);
}
canvasEl.classList.remove("hidden");
const ctx = canvasEl.getContext("2d");
if (!ctx) {
return "";
}
const title = sanitizeLabel(promptText, "KURT 3D Görsel");
drawSceneFrame(ctx, canvasEl.width, canvasEl.height, title, activeSceneMode, 0.78);
activeRenderCount += 1;
lastGeneratedDataUrl = canvasEl.toDataURL("image/png");
persistMediaState();
return lastGeneratedDataUrl;
}, "");
}

function generateVideoClip(promptText, canvasEl, videoEl, durationSec, modeOverride) {
return runSafe(function() {
if (!canvasEl) {
return false;
}
if (modeOverride) {
activeSceneMode = String(modeOverride);
}
const sec = clampVal(durationSec || activeVideoDurationSec, 1, 15);
activeVideoDurationSec = sec;
canvasEl.classList.remove("hidden");
const ctx = canvasEl.getContext("2d");
if (!ctx) {
return false;
}
const title = sanitizeLabel(promptText, "KURT 3D Video");
if (!videoEl || typeof canvasEl.captureStream !== "function" || typeof MediaRecorder === "undefined") {
drawSceneFrame(ctx, canvasEl.width, canvasEl.height, title, activeSceneMode, 1.1);
activeRenderCount += 1;
persistMediaState();
return true;
}
if (isRecordingVideo) {
return false;
}
isRecordingVideo = true;
const stream = canvasEl.captureStream(24);
const chunks = [];
const recorder = new MediaRecorder(stream);
recorder.ondataavailable = function(ev) {
if (ev.data && ev.data.size > 0) {
chunks.push(ev.data);
}
};
recorder.onstop = function() {
isRecordingVideo = false;
const blob = new Blob(chunks, { type: "video/webm" });
const objUrl = URL.createObjectURL(blob);
lastGeneratedVideoUrl = objUrl;
videoEl.src = objUrl;
videoEl.classList.remove("hidden");
videoEl.play().catch(function() {});
activeRenderCount += 1;
persistMediaState();
};
recorder.start();
const startTime = performance.now();
const totalMs = sec * 1000;
function animateFrame(nowTime) {
const elapsed = nowTime - startTime;
const ratio = Math.min(1, elapsed / totalMs);
const angle = ratio * Math.PI * 2;
drawSceneFrame(ctx, canvasEl.width, canvasEl.height, title, activeSceneMode, angle);
if (ratio < 1) {
requestAnimationFrame(animateFrame);
} else {
recorder.stop();
}
}
requestAnimationFrame(animateFrame);
return true;
}, false);
}

function formatFileSizeKb(bytesVal) {
const b = Number(bytesVal) || 0;
if (b <= 0) {
return "0 KB";
}
if (b < 1024 * 1024) {
return Math.max(1, Math.round(b / 1024)) + " KB";
}
return roundNum(b / (1024 * 1024), 2) + " MB";
}

function classifyFileKind(fileName, mimeType) {
const name = String(fileName || "").toLowerCase();
const mime = String(mimeType || "").toLowerCase();
if (mime.startsWith("image/") || /\.(png|jpg|jpeg|webp|gif|bmp|svg)$/.test(name)) {
return "image";
}
if (mime.startsWith("video/") || /\.(mp4|webm|mov|avi|mkv)$/.test(name)) {
return "video";
}
if (mime.startsWith("audio/") || /\.(mp3|wav|ogg|m4a)$/.test(name)) {
return "audio";
}
if (/\.(js|py|html|css|json|csv|md|txt|ts|c|cpp)$/.test(name)) {
return "code-or-text";
}
return "other";
}

function registerUploadedFiles(fileListInput) {
return runSafe(function() {
const arr = Array.from(fileListInput || []);
if (arr.length === 0) {
return [];
}
const added = [];
for (let i = 0; i < arr.length; i += 1) {
const f = arr[i];
const entry = {
id: "file_" + Date.now() + "_" + i + "_" + Math.floor(Math.random() * 1000),
name: sanitizeLabel(f.name, "dosya"),
size: Number(f.size) || 0,
sizeLabel: formatFileSizeKb(f.size),
type: String(f.type || ""),
kind: classifyFileKind(f.name, f.type),
addedAt: new Date().toLocaleString("tr-TR")
};
uploadedFiles.unshift(entry);
added.push(entry);
}
if (uploadedFiles.length > MAX_STORED_FILES) {
uploadedFiles = uploadedFiles.slice(0, MAX_STORED_FILES);
}
persistMediaState();
renderFileSummaryBox();
return added;
}, []);
}

function renderFileSummaryBox() {
runSafe(function() {
const boxEl = document.getElementById("media-file-list");
if (!boxEl) {
return;
}
if (uploadedFiles.length === 0) {
boxEl.textContent = "Henüz dosya yüklenmedi.";
return;
}
const lines = uploadedFiles.slice(0, 12).map(function(item, idx) {
return (idx + 1) + ". " + item.name + " [" + item.kind + " | " + item.sizeLabel + "] - " + item.addedAt;
});
boxEl.textContent = lines.join("\n");
});
}

function clearUploadedFiles() {
uploadedFiles = [];
persistMediaState();
renderFileSummaryBox();
return true;
}

function getUploadedFiles() {
return uploadedFiles.slice();
}

function getMediaStats() {
return {
fileCount: uploadedFiles.length,
sceneMode: activeSceneMode,
videoDurationSec: activeVideoDurationSec,
renderCount: activeRenderCount,
isRecordingVideo: isRecordingVideo,
hasImageData: Boolean(lastGeneratedDataUrl),
hasVideoUrl: Boolean(lastGeneratedVideoUrl)
};
}

function setSceneMode(modeName) {
const allowed = ["cube-pyramid", "dual-cube", "grid-wave"];
const clean = String(modeName || "").toLowerCase();
if (allowed.includes(clean)) {
activeSceneMode = clean;
persistMediaState();
return true;
}
return false;
}

function setVideoDuration(secondsVal) {
activeVideoDurationSec = clampVal(secondsVal, 1, 15);
persistMediaState();
return activeVideoDurationSec;
}

function downloadLastImagePng(fileNameOut) {
if (!lastGeneratedDataUrl) {
return false;
}
const link = document.createElement("a");
link.href = lastGeneratedDataUrl;
link.download = sanitizeLabel(fileNameOut, "kurt-3d-render") + ".png";
link.click();
return true;
}

function downloadLastVideoWebm(fileNameOut) {
if (!lastGeneratedVideoUrl) {
return false;
}
const link = document.createElement("a");
link.href = lastGeneratedVideoUrl;
link.download = sanitizeLabel(fileNameOut, "kurt-3d-video") + ".webm";
link.click();
return true;
}

function computeBoundingBoxMetrics(xSize, ySize, zSize) {
const x = Math.max(0, Number(xSize) || 0);
const y = Math.max(0, Number(ySize) || 0);
const z = Math.max(0, Number(zSize) || 0);
return {
width: roundNum(x, 4),
height: roundNum(y, 4),
depth: roundNum(z, 4),
volume: roundNum(x * y * z, 4),
surfaceArea: roundNum(2 * (x * y + x * z + y * z), 4),
diagonal: roundNum(Math.sqrt(x * x + y * y + z * z), 4)
};
}

function getSupportedSceneModes() {
return ["cube-pyramid", "dual-cube", "grid-wave"];
}

function getSupportedMediaExtensions() {
return [
".png", ".jpg", ".jpeg", ".webp", ".gif",
".mp4", ".webm", ".mov",
".mp3", ".wav",
".txt", ".md", ".json", ".csv", ".js", ".py", ".html", ".css"
];
}

function isMediaExtensionSupported(fileName) {
const low = String(fileName || "").toLowerCase();
const exts = getSupportedMediaExtensions();
for (let i = 0; i < exts.length; i += 1) {
if (low.endsWith(exts[i])) {
return true;
}
}
return false;
}

function countFilesByKind(kindName) {
const target = String(kindName || "").toLowerCase();
let count = 0;
for (let i = 0; i < uploadedFiles.length; i += 1) {
if (String(uploadedFiles[i].kind || "").toLowerCase() === target) {
count += 1;
}
}
return count;
}

function getTotalUploadedBytes() {
let total = 0;
for (let i = 0; i < uploadedFiles.length; i += 1) {
total += Number(uploadedFiles[i].size) || 0;
}
return total;
}

function getTotalUploadedSizeLabel() {
return formatFileSizeKb(getTotalUploadedBytes());
}

function findUploadedFileByName(fileNameQuery) {
const needle = String(fileNameQuery || "").toLowerCase().trim();
if (!needle) {
return null;
}
for (let i = 0; i < uploadedFiles.length; i += 1) {
if (String(uploadedFiles[i].name || "").toLowerCase().includes(needle)) {
return uploadedFiles[i];
}
}
return null;
}

function removeUploadedFileById(fileId) {
const cleanId = String(fileId || "");
if (!cleanId) {
return false;
}
const before = uploadedFiles.length;
uploadedFiles = uploadedFiles.filter(function(f) {
return f.id !== cleanId;
});
if (uploadedFiles.length !== before) {
persistMediaState();
renderFileSummaryBox();
return true;
}
return false;
}

function buildMediaReportText() {
const lines = [];
lines.push("Sahne Modu: " + activeSceneMode);
lines.push("Video Süresi: " + activeVideoDurationSec + " sn");
lines.push("Üretim Sayısı: " + activeRenderCount);
lines.push("Yüklü Dosya Sayısı: " + uploadedFiles.length);
lines.push("Toplam Boyut: " + getTotalUploadedSizeLabel());
lines.push("Görsel Sayısı: " + countFilesByKind("image"));
lines.push("Video Sayısı: " + countFilesByKind("video"));
lines.push("Kod/Metin Sayısı: " + countFilesByKind("code-or-text"));
return lines.join("\n");
}

function resetMediaEngine() {
uploadedFiles = [];
activeSceneMode = "cube-pyramid";
activeVideoDurationSec = 3;
activeRenderCount = 0;
lastGeneratedDataUrl = "";
lastGeneratedVideoUrl = "";
isRecordingVideo = false;
localStorage.removeItem(MEDIA_STORAGE_KEY);
renderFileSummaryBox();
return true;
}

function bindMediaStudioUi() {
runSafe(function() {
const render3dBtn = document.getElementById("btn-render-3d-img");
const renderVidBtn = document.getElementById("btn-render-video");
const modeSelect = document.getElementById("media-scene-mode");
const durSelect = document.getElementById("media-video-seconds");
const promptInput = document.getElementById("media-scene-prompt");
const canvasEl = document.getElementById("media-stage-canvas");
const videoEl = document.getElementById("media-stage-video");
const composerFileInput = document.getElementById("composer-file-input");

if (modeSelect) {
modeSelect.value = activeSceneMode;
modeSelect.addEventListener("change", function() {
setSceneMode(modeSelect.value);
});
}
if (durSelect) {
durSelect.value = String(activeVideoDurationSec);
durSelect.addEventListener("change", function() {
setVideoDuration(durSelect.value);
});
}
if (render3dBtn) {
render3dBtn.addEventListener("click", function() {
const txt = promptInput ? promptInput.value : "";
const mVal = modeSelect ? modeSelect.value : activeSceneMode;
generate3DImage(txt, canvasEl, mVal);
});
}
if (renderVidBtn) {
renderVidBtn.addEventListener("click", function() {
const txt = promptInput ? promptInput.value : "";
const mVal = modeSelect ? modeSelect.value : activeSceneMode;
const dVal = durSelect ? durSelect.value : activeVideoDurationSec;
generateVideoClip(txt, canvasEl, videoEl, dVal, mVal);
});
}
if (composerFileInput) {
composerFileInput.addEventListener("change", function(ev) {
if (ev.target && ev.target.files && ev.target.files.length > 0) {
registerUploadedFiles(ev.target.files);
}
});
}
renderFileSummaryBox();
});
}

function initMediaEngine() {
restoreMediaState();
if (document.readyState === "loading") {
document.addEventListener("DOMContentLoaded", bindMediaStudioUi);
} else {
bindMediaStudioUi();
}
}

initMediaEngine();

window.KurtMedia = {
generate3D: generate3DImage,
generate3DImage: generate3DImage,
generateVideo: generateVideoClip,
generateVideoClip: generateVideoClip,
registerFiles: registerUploadedFiles,
clearFiles: clearUploadedFiles,
getFiles: getUploadedFiles,
removeFileById: removeUploadedFileById,
findFileByName: findUploadedFileByName,
getStats: getMediaStats,
setSceneMode: setSceneMode,
setVideoDuration: setVideoDuration,
downloadImagePng: downloadLastImagePng,
downloadVideoWebm: downloadLastVideoWebm,
computeBoundingBoxMetrics: computeBoundingBoxMetrics,
getSupportedSceneModes: getSupportedSceneModes,
getSupportedMediaExtensions: getSupportedMediaExtensions,
isMediaExtensionSupported: isMediaExtensionSupported,
getTotalUploadedSizeLabel: getTotalUploadedSizeLabel,
buildReportText: buildMediaReportText,
resetEngine: resetMediaEngine,
rotatePoint3D: rotatePoint3D,
projectTo2D: projectTo2D
};

window.KurtMediaMeta = {
version: "8.0",
loadedAt: new Date().toISOString()
};
})();
