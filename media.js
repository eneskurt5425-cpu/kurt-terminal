(function() {
const MEDIA_STORAGE_KEY = "kurt_media_studio_v15";
const MAX_STORED_FILES = 120;
const MAX_RENDER_HISTORY = 80;
const DEFAULT_CANVAS_W = 680;
const DEFAULT_CANVAS_H = 320;
const PERSPECTIVE_FOV = 340;
const MIN_DEPTH_Z = 90;
const DEFAULT_FPS = 24;
const MIN_DURATION_SEC = 1;
const MAX_DURATION_SEC = 20;

let uploadedFiles = [];
let renderHistory = [];
let activeSceneMode = "cube-pyramid";
let activeVideoDurationSec = 3;
let activeFps = DEFAULT_FPS;
let activeRenderCount = 0;
let activeVideoCount = 0;
let activeImageCount = 0;
let lastGeneratedDataUrl = "";
let lastGeneratedVideoUrl = "";
let lastErrorMessage = "";
let lastSceneTitle = "KURT 3D Sahne";
let isRecordingVideo = false;
let isLoopPreviewActive = false;
let loopFrameRequestId = null;
let loopPhaseAngle = 0.65;

function runSafe(fn, fallbackVal) {
try {
return fn();
} catch (err) {
lastErrorMessage = String(err && err.message ? err.message : err || "media_error");
return fallbackVal;
}
}

function toFiniteMediaNumber(val, fallbackVal) {
const rawStr = val === undefined || val === null ? "" : String(val).replace(",", ".").trim();
const num = Number(rawStr);
return Number.isFinite(num) ? num : (fallbackVal !== undefined ? fallbackVal : 0);
}

function clampMediaVal(num, minVal, maxVal, fallbackVal) {
const n = toFiniteMediaNumber(num, fallbackVal !== undefined ? fallbackVal : minVal);
if (n < minVal) {
return minVal;
}
if (n > maxVal) {
return maxVal;
}
return n;
}

function roundMediaNum(num, digits) {
const n = toFiniteMediaNumber(num, 0);
const p = Math.pow(10, clampMediaVal(digits, 0, 8, 2));
return Math.round(n * p) / p;
}

function sanitizeMediaLabel(rawText, fallbackStr) {
const cleaned = String(rawText || "")
.replace(/[\u0000-\u001F\u007F]/g, " ")
.replace(/\s+/g, " ")
.trim();
if (!cleaned) {
return fallbackStr || "KURT 3D";
}
return cleaned.slice(0, 96);
}

function readMediaStorage(key, fallbackVal) {
return runSafe(function() {
const raw = localStorage.getItem(key);
if (!raw) {
return fallbackVal;
}
const parsed = JSON.parse(raw);
return parsed !== null && parsed !== undefined ? parsed : fallbackVal;
}, fallbackVal);
}

function writeMediaStorage(key, val) {
return runSafe(function() {
localStorage.setItem(key, JSON.stringify(val));
return true;
}, false);
}

function restoreMediaState() {
const saved = readMediaStorage(MEDIA_STORAGE_KEY, null);
if (!saved || typeof saved !== "object") {
return false;
}
if (Array.isArray(saved.files)) {
uploadedFiles = saved.files.slice(0, MAX_STORED_FILES);
}
if (Array.isArray(saved.history)) {
renderHistory = saved.history.slice(0, MAX_RENDER_HISTORY);
}
if (typeof saved.mode === "string" && saved.mode) {
activeSceneMode = saved.mode;
}
if (Number(saved.duration) > 0) {
activeVideoDurationSec = clampMediaVal(saved.duration, MIN_DURATION_SEC, MAX_DURATION_SEC, 3);
}
if (Number(saved.fps) > 0) {
activeFps = clampMediaVal(saved.fps, 10, 60, DEFAULT_FPS);
}
activeRenderCount = Math.max(0, Number(saved.renderCount) || 0);
activeVideoCount = Math.max(0, Number(saved.videoCount) || 0);
activeImageCount = Math.max(0, Number(saved.imageCount) || 0);
if (typeof saved.lastTitle === "string" && saved.lastTitle) {
lastSceneTitle = sanitizeMediaLabel(saved.lastTitle, "KURT 3D Sahne");
}
return true;
}

function persistMediaState() {
writeMediaStorage(MEDIA_STORAGE_KEY, {
files: uploadedFiles.slice(0, MAX_STORED_FILES),
history: renderHistory.slice(0, MAX_RENDER_HISTORY),
mode: activeSceneMode,
duration: activeVideoDurationSec,
fps: activeFps,
renderCount: activeRenderCount,
videoCount: activeVideoCount,
imageCount: activeImageCount,
lastTitle: lastSceneTitle
});
}

function appendRenderRecord(kindName, modeName, labelText, metaExtra) {
const rec = {
id: "rnd_" + Date.now() + "_" + Math.floor(Math.random() * 10000),
kind: String(kindName || "image"),
mode: String(modeName || activeSceneMode),
label: sanitizeMediaLabel(labelText, "KURT 3D"),
createdAt: new Date().toLocaleString("tr-TR"),
meta: metaExtra || {}
};
renderHistory.unshift(rec);
if (renderHistory.length > MAX_RENDER_HISTORY) {
renderHistory = renderHistory.slice(0, MAX_RENDER_HISTORY);
}
}

function rotatePoint3D(pt, rotX, rotY, rotZ) {
const x0 = toFiniteMediaNumber(pt && pt.x, 0);
const y0 = toFiniteMediaNumber(pt && pt.y, 0);
const z0 = toFiniteMediaNumber(pt && pt.z, 0);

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

function translatePoint3D(pt, dx, dy, dz) {
return {
x: toFiniteMediaNumber(pt && pt.x, 0) + toFiniteMediaNumber(dx, 0),
y: toFiniteMediaNumber(pt && pt.y, 0) + toFiniteMediaNumber(dy, 0),
z: toFiniteMediaNumber(pt && pt.z, 0) + toFiniteMediaNumber(dz, 0)
};
}

function scalePoint3D(pt, sx, sy, sz) {
const baseScale = toFiniteMediaNumber(sx, 1);
return {
x: toFiniteMediaNumber(pt && pt.x, 0) * baseScale,
y: toFiniteMediaNumber(pt && pt.y, 0) * toFiniteMediaNumber(sy !== undefined ? sy : sx, 1),
z: toFiniteMediaNumber(pt && pt.z, 0) * toFiniteMediaNumber(sz !== undefined ? sz : sx, 1)
};
}

function projectTo2D(pt3, cx, cy, fov) {
const safeFov = Number.isFinite(fov) && fov > 40 ? fov : PERSPECTIVE_FOV;
const zVal = toFiniteMediaNumber(pt3 && pt3.z, 0);
const depth = Math.max(MIN_DEPTH_Z, safeFov + zVal);
const scale = safeFov / depth;
return {
x: toFiniteMediaNumber(cx, 0) + toFiniteMediaNumber(pt3 && pt3.x, 0) * scale,
y: toFiniteMediaNumber(cy, 0) + toFiniteMediaNumber(pt3 && pt3.y, 0) * scale,
z: zVal,
scale: roundMediaNum(scale, 4)
};
}

function createCubeGeometry(sizeVal, offsetX, offsetY, offsetZ) {
const half = Math.max(8, toFiniteMediaNumber(sizeVal, 48)) * 0.5;
const ox = toFiniteMediaNumber(offsetX, 0);
const oy = toFiniteMediaNumber(offsetY, 0);
const oz = toFiniteMediaNumber(offsetZ, 0);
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
name: "cube",
vertices: vertices,
edges: edges
};
}

function createPyramidGeometry(baseSize, heightVal, offsetX, offsetY, offsetZ) {
const half = Math.max(8, toFiniteMediaNumber(baseSize, 56)) * 0.5;
const h = Math.max(10, toFiniteMediaNumber(heightVal, 64));
const ox = toFiniteMediaNumber(offsetX, 0);
const oy = toFiniteMediaNumber(offsetY, 0);
const oz = toFiniteMediaNumber(offsetZ, 0);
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
name: "pyramid",
vertices: vertices,
edges: edges
};
}

function createOctahedronGeometry(radiusVal, offsetX, offsetY, offsetZ) {
const r = Math.max(10, toFiniteMediaNumber(radiusVal, 48));
const ox = toFiniteMediaNumber(offsetX, 0);
const oy = toFiniteMediaNumber(offsetY, 0);
const oz = toFiniteMediaNumber(offsetZ, 0);
const vertices = [
{ x: ox, y: oy - r, z: oz },
{ x: ox, y: oy + r, z: oz },
{ x: ox - r, y: oy, z: oz },
{ x: ox + r, y: oy, z: oz },
{ x: ox, y: oy, z: oz - r },
{ x: ox, y: oy, z: oz + r }
];
const edges = [
[0, 2], [0, 3], [0, 4], [0, 5],
[1, 2], [1, 3], [1, 4], [1, 5],
[2, 4], [4, 3], [3, 5], [5, 2]
];
return {
name: "octahedron",
vertices: vertices,
edges: edges
};
}

function createPrismGeometry(widthX, depthY, heightZ, offsetX, offsetY, offsetZ) {
const hx = Math.max(6, toFiniteMediaNumber(widthX, 60)) * 0.5;
const hy = Math.max(6, toFiniteMediaNumber(depthY, 40)) * 0.5;
const hz = Math.max(6, toFiniteMediaNumber(heightZ, 28)) * 0.5;
const ox = toFiniteMediaNumber(offsetX, 0);
const oy = toFiniteMediaNumber(offsetY, 0);
const oz = toFiniteMediaNumber(offsetZ, 0);
const vertices = [
{ x: ox - hx, y: oy - hy, z: oz - hz },
{ x: ox + hx, y: oy - hy, z: oz - hz },
{ x: ox + hx, y: oy + hy, z: oz - hz },
{ x: ox - hx, y: oy + hy, z: oz - hz },
{ x: ox - hx, y: oy - hy, z: oz + hz },
{ x: ox + hx, y: oy - hy, z: oz + hz },
{ x: ox + hx, y: oy + hy, z: oz + hz },
{ x: ox - hx, y: oy + hy, z: oz + hz }
];
const edges = [
[0, 1], [1, 2], [2, 3], [3, 0],
[4, 5], [5, 6], [6, 7], [7, 4],
[0, 4], [1, 5], [2, 6], [3, 7]
];
return {
name: "prism",
vertices: vertices,
edges: edges
};
}

function drawMeshWireframe(ctx, mesh, rotX, rotY, rotZ, cx, cy, strokeColor, lineWidth, drawNodes) {
if (!ctx || !mesh || !Array.isArray(mesh.vertices) || !Array.isArray(mesh.edges)) {
return;
}
const projected = mesh.vertices.map(function(v) {
const rotated = rotatePoint3D(v, rotX, rotY, rotZ);
return projectTo2D(rotated, cx, cy, PERSPECTIVE_FOV);
});
ctx.save();
ctx.strokeStyle = strokeColor || "#4c8df6";
ctx.lineWidth = clampMediaVal(lineWidth, 0.5, 8, 2);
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
if (drawNodes) {
ctx.fillStyle = strokeColor || "#4c8df6";
for (let j = 0; j < projected.length; j += 1) {
const pt = projected[j];
ctx.beginPath();
ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
ctx.fill();
}
}
ctx.restore();
}

function drawBackdropGrid(ctx, w, h, phase) {
if (!ctx) {
return;
}
ctx.save();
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

const pulseAlpha = 0.08 + 0.04 * Math.sin(toFiniteMediaNumber(phase, 0));
ctx.strokeStyle = "rgba(56, 189, 248, " + pulseAlpha.toFixed(3) + ")";
ctx.beginPath();
ctx.arc(w * 0.5, h * 0.46, 110, 0, Math.PI * 2);
ctx.stroke();
ctx.restore();
}

function drawWaveGrid(ctx, w, h, phase, cx, cy) {
if (!ctx) {
return;
}
ctx.save();
ctx.strokeStyle = "rgba(76, 141, 246, 0.38)";
ctx.lineWidth = 1.25;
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

function drawOrbitRings(ctx, phase, cx, cy) {
if (!ctx) {
return;
}
ctx.save();
ctx.strokeStyle = "rgba(34, 211, 238, 0.25)";
ctx.lineWidth = 1.2;
const segments = 36;
const radius = 84;
for (let ring = 0; ring < 2; ring += 1) {
ctx.beginPath();
for (let s = 0; s <= segments; s += 1) {
const theta = (s / segments) * Math.PI * 2;
const px = Math.cos(theta) * radius;
const py = ring === 0 ? Math.sin(theta) * radius : Math.sin(theta) * 26;
const pz = ring === 0 ? Math.sin(theta) * 26 : Math.sin(theta) * radius;
const rot = rotatePoint3D({ x: px, y: py, z: pz }, 0.4 + ring * 0.5, phase * 0.6, 0.2);
const pt = projectTo2D(rot, cx, cy, PERSPECTIVE_FOV);
if (s === 0) {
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
const w = clampMediaVal(width, 120, 2560, DEFAULT_CANVAS_W);
const h = clampMediaVal(height, 100, 1440, DEFAULT_CANVAS_H);
const caption = sanitizeMediaLabel(labelText, "KURT 3D");
const mode = String(modeName || activeSceneMode || "cube-pyramid");
const phase = toFiniteMediaNumber(phaseAngle, 0.65);

drawBackdropGrid(ctx, w, h, phase);

const cx = w * 0.5;
const cy = h * 0.46;

if (mode === "dual-cube") {
const outerCube = createCubeGeometry(98, 0, 0, 0);
const innerCube = createCubeGeometry(50, 0, 0, 0);
drawOrbitRings(ctx, phase, cx, cy);
drawMeshWireframe(ctx, outerCube, 0.55 + phase * 0.2, phase, phase * 0.4, cx, cy, "#4c8df6", 2.2, true);
drawMeshWireframe(ctx, innerCube, -phase * 0.5, -phase * 0.8, 0.3, cx, cy, "#38bdf8", 1.8, false);
} else if (mode === "grid-wave") {
drawWaveGrid(ctx, w, h, phase, cx, cy);
const floatCube = createCubeGeometry(54, 0, -24, 0);
const floatOcta = createOctahedronGeometry(26, 0, -24, 0);
drawMeshWireframe(ctx, floatCube, 0.45, phase * 1.1, 0.15, cx, cy, "#60a5fa", 2, false);
drawMeshWireframe(ctx, floatOcta, -phase * 0.7, phase * 0.9, 0, cx, cy, "#22d3ee", 1.6, false);
} else if (mode === "octa-prism") {
const prismPart = createPrismGeometry(78, 46, 34, -44, 10, 0);
const octaPart = createOctahedronGeometry(42, 48, -6, 0);
drawOrbitRings(ctx, phase, cx, cy);
drawMeshWireframe(ctx, prismPart, 0.42, phase * 0.85, 0.12, cx, cy, "#4c8df6", 2.1, true);
drawMeshWireframe(ctx, octaPart, -0.35, -phase, 0.25, cx, cy, "#38bdf8", 2.1, true);
} else {
const baseCube = createCubeGeometry(74, -48, 12, 0);
const topPyramid = createPyramidGeometry(76, 68, 52, 10, 0);
drawMeshWireframe(ctx, baseCube, 0.52, phase, 0.2, cx, cy, "#4c8df6", 2.2, true);
drawMeshWireframe(ctx, topPyramid, 0.48, -phase * 0.9, -0.15, cx, cy, "#22d3ee", 2.2, true);
}

ctx.save();
ctx.fillStyle = "#e2e8f0";
ctx.font = "600 14px sans-serif";
ctx.textAlign = "center";
ctx.fillText(caption, cx, h - 18);
ctx.fillStyle = "rgba(148, 163, 184, 0.75)";
ctx.font = "500 11px monospace";
ctx.textAlign = "left";
ctx.fillText("MODE: " + mode.toUpperCase() + " | #" + (activeRenderCount + 1), 14, 20);
ctx.restore();
}

function generate3DImage(promptText, canvasEl, modeOverride, phaseOverride) {
return runSafe(function() {
const targetCanvas = canvasEl || document.getElementById("media-stage-canvas");
if (!targetCanvas) {
return "";
}
if (modeOverride && isSupportedSceneMode(modeOverride)) {
activeSceneMode = String(modeOverride).toLowerCase();
}
targetCanvas.classList.remove("hidden");
const ctx = targetCanvas.getContext("2d");
if (!ctx) {
return "";
}
const title = sanitizeMediaLabel(promptText, "KURT 3D Görsel");
const angle = phaseOverride !== undefined ? toFiniteMediaNumber(phaseOverride, 0.78) : 0.78;
lastSceneTitle = title;
drawSceneFrame(ctx, targetCanvas.width, targetCanvas.height, title, activeSceneMode, angle);
activeRenderCount += 1;
activeImageCount += 1;
lastGeneratedDataUrl = targetCanvas.toDataURL("image/png");
appendRenderRecord("image", activeSceneMode, title, {
width: targetCanvas.width,
height: targetCanvas.height,
phase: roundMediaNum(angle, 3)
});
persistMediaState();
return lastGeneratedDataUrl;
}, "");
}

function generateVideoClip(promptText, canvasEl, videoEl, durationSec, modeOverride, fpsOverride) {
return runSafe(function() {
const targetCanvas = canvasEl || document.getElementById("media-stage-canvas");
const targetVideo = videoEl || document.getElementById("media-stage-video");
if (!targetCanvas) {
return false;
}
if (modeOverride && isSupportedSceneMode(modeOverride)) {
activeSceneMode = String(modeOverride).toLowerCase();
}
const sec = clampMediaVal(durationSec || activeVideoDurationSec, MIN_DURATION_SEC, MAX_DURATION_SEC, 3);
const fpsVal = clampMediaVal(fpsOverride || activeFps, 10, 60, DEFAULT_FPS);
activeVideoDurationSec = sec;
activeFps = fpsVal;
targetCanvas.classList.remove("hidden");
const ctx = targetCanvas.getContext("2d");
if (!ctx) {
return false;
}
const title = sanitizeMediaLabel(promptText, "KURT 3D Video");
lastSceneTitle = title;

if (!targetVideo || typeof targetCanvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
drawSceneFrame(ctx, targetCanvas.width, targetCanvas.height, title, activeSceneMode, 1.15);
activeRenderCount += 1;
activeVideoCount += 1;
appendRenderRecord("video-preview", activeSceneMode, title, { durationSec: sec, fps: fpsVal });
persistMediaState();
return true;
}
if (isRecordingVideo) {
return false;
}
isRecordingVideo = true;
const stream = targetCanvas.captureStream(fpsVal);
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
targetVideo.src = objUrl;
targetVideo.classList.remove("hidden");
targetVideo.play().catch(function() {});
activeRenderCount += 1;
activeVideoCount += 1;
appendRenderRecord("video-webm", activeSceneMode, title, {
durationSec: sec,
fps: fpsVal,
sizeBytes: blob.size
});
persistMediaState();
};
recorder.start();
const startTime = performance.now();
const totalMs = sec * 1000;
function animateFrame(nowTime) {
const elapsed = nowTime - startTime;
const ratio = Math.min(1, elapsed / totalMs);
const angle = ratio * Math.PI * 2;
drawSceneFrame(ctx, targetCanvas.width, targetCanvas.height, title, activeSceneMode, angle);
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

function startLivePreviewLoop(canvasEl, titleText, modeOverride) {
return runSafe(function() {
const targetCanvas = canvasEl || document.getElementById("media-stage-canvas");
if (!targetCanvas) {
return false;
}
if (modeOverride && isSupportedSceneMode(modeOverride)) {
activeSceneMode = String(modeOverride).toLowerCase();
}
stopLivePreviewLoop();
targetCanvas.classList.remove("hidden");
const ctx = targetCanvas.getContext("2d");
if (!ctx) {
return false;
}
const label = sanitizeMediaLabel(titleText || lastSceneTitle, "KURT Canlı 3D");
isLoopPreviewActive = true;
function stepLoop() {
if (!isLoopPreviewActive) {
return;
}
loopPhaseAngle += 0.045;
drawSceneFrame(ctx, targetCanvas.width, targetCanvas.height, label, activeSceneMode, loopPhaseAngle);
loopFrameRequestId = requestAnimationFrame(stepLoop);
}
loopFrameRequestId = requestAnimationFrame(stepLoop);
return true;
}, false);
}

function stopLivePreviewLoop() {
isLoopPreviewActive = false;
if (loopFrameRequestId !== null) {
cancelAnimationFrame(loopFrameRequestId);
loopFrameRequestId = null;
}
return true;
}

function formatFileSizeKb(bytesVal) {
const b = Math.max(0, toFiniteMediaNumber(bytesVal, 0));
if (b <= 0) {
return "0 KB";
}
if (b < 1024 * 1024) {
return Math.max(1, Math.round(b / 1024)) + " KB";
}
return roundMediaNum(b / (1024 * 1024), 2) + " MB";
}

function classifyFileKind(fileName, mimeType) {
const name = String(fileName || "").toLowerCase();
const mime = String(mimeType || "").toLowerCase();
if (mime.startsWith("image/") || /\.(png|jpg|jpeg|webp|gif|bmp|svg|avif)$/.test(name)) {
return "image";
}
if (mime.startsWith("video/") || /\.(mp4|webm|mov|avi|mkv|m4v)$/.test(name)) {
return "video";
}
if (mime.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|aac|flac)$/.test(name)) {
return "audio";
}
if (/\.(stl|obj|3mf|step|stp|iges|igs|fbx|glb|gltf)$/.test(name)) {
return "cad-3d";
}
if (/\.(js|py|html|css|json|csv|md|txt|ts|c|cpp|h|ino|xml|yaml|yml)$/.test(name)) {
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
if (!f) {
continue;
}
const entry = {
id: "file_" + Date.now() + "_" + i + "_" + Math.floor(Math.random() * 10000),
name: sanitizeMediaLabel(f.name, "dosya"),
size: Math.max(0, toFiniteMediaNumber(f.size, 0)),
sizeLabel: formatFileSizeKb(f.size),
type: String(f.type || "application/octet-stream"),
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
const lines = uploadedFiles.slice(0, 18).map(function(item, idx) {
return (idx + 1) + ". " + item.name + " [" + item.kind + " | " + item.sizeLabel + "] - " + item.addedAt;
});
if (uploadedFiles.length > 18) {
lines.push("... ve " + (uploadedFiles.length - 18) + " dosya daha kayıtlı.");
}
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

function getFilesByKind(kindFilter) {
const target = String(kindFilter || "").toLowerCase().trim();
if (!target || target === "all") {
return uploadedFiles.slice();
}
return uploadedFiles.filter(function(item) {
return String(item.kind || "").toLowerCase() === target;
});
}

function searchUploadedFiles(queryText) {
const needle = String(queryText || "").toLowerCase().trim();
if (!needle) {
return [];
}
return uploadedFiles.filter(function(item) {
const n = String(item.name || "").toLowerCase();
const k = String(item.kind || "").toLowerCase();
const t = String(item.type || "").toLowerCase();
return n.includes(needle) || k.includes(needle) || t.includes(needle);
});
}

function getLargestUploadedFile() {
if (uploadedFiles.length === 0) {
return null;
}
let best = uploadedFiles[0];
for (let i = 1; i < uploadedFiles.length; i += 1) {
if ((Number(uploadedFiles[i].size) || 0) > (Number(best.size) || 0)) {
best = uploadedFiles[i];
}
}
return best;
}

function getMediaStats() {
return {
fileCount: uploadedFiles.length,
historyCount: renderHistory.length,
sceneMode: activeSceneMode,
videoDurationSec: activeVideoDurationSec,
fps: activeFps,
renderCount: activeRenderCount,
imageCount: activeImageCount,
videoCount: activeVideoCount,
lastSceneTitle: lastSceneTitle,
lastError: lastErrorMessage,
isRecordingVideo: isRecordingVideo,
isLoopPreviewActive: isLoopPreviewActive,
hasImageData: Boolean(lastGeneratedDataUrl),
hasVideoUrl: Boolean(lastGeneratedVideoUrl)
};
}

function getSupportedSceneModes() {
return ["cube-pyramid", "dual-cube", "grid-wave", "octa-prism"];
}

function isSupportedSceneMode(modeName) {
return getSupportedSceneModes().includes(String(modeName || "").toLowerCase().trim());
}

function setSceneMode(modeName) {
const clean = String(modeName || "").toLowerCase().trim();
if (isSupportedSceneMode(clean)) {
activeSceneMode = clean;
persistMediaState();
return true;
}
return false;
}

function getSceneMode() {
return activeSceneMode;
}

function setVideoDuration(secondsVal) {
activeVideoDurationSec = clampMediaVal(secondsVal, MIN_DURATION_SEC, MAX_DURATION_SEC, 3);
persistMediaState();
return activeVideoDurationSec;
}

function getVideoDuration() {
return activeVideoDurationSec;
}

function setVideoFps(fpsVal) {
activeFps = clampMediaVal(fpsVal, 10, 60, DEFAULT_FPS);
persistMediaState();
return activeFps;
}

function getVideoFps() {
return activeFps;
}

function downloadLastImagePng(fileNameOut) {
if (!lastGeneratedDataUrl) {
return false;
}
const link = document.createElement("a");
link.href = lastGeneratedDataUrl;
link.download = sanitizeMediaLabel(fileNameOut, "kurt-3d-render").replace(/[^a-zA-Z0-9_-]/g, "_") + ".png";
link.click();
return true;
}

function downloadLastVideoWebm(fileNameOut) {
if (!lastGeneratedVideoUrl) {
return false;
}
const link = document.createElement("a");
link.href = lastGeneratedVideoUrl;
link.download = sanitizeMediaLabel(fileNameOut, "kurt-3d-video").replace(/[^a-zA-Z0-9_-]/g, "_") + ".webm";
link.click();
return true;
}

function exportMediaManifestJson() {
return JSON.stringify({
exportedAt: new Date().toISOString(),
version: "15.0",
stats: getMediaStats(),
files: uploadedFiles.slice(),
history: renderHistory.slice()
}, null, 2);
}

function downloadMediaManifestJson(fileNameBase) {
return runSafe(function() {
const jsonStr = exportMediaManifestJson();
const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8;" });
const url = URL.createObjectURL(blob);
const link = document.createElement("a");
const safeName = sanitizeMediaLabel(fileNameBase, "kurt-media-manifest").replace(/[^a-zA-Z0-9_-]/g, "_") || "kurt-media";
link.href = url;
link.download = safeName + ".json";
link.click();
URL.revokeObjectURL(url);
return true;
}, false);
}

function computeBoundingBoxMetrics(xSize, ySize, zSize) {
const x = Math.max(0, toFiniteMediaNumber(xSize, 0));
const y = Math.max(0, toFiniteMediaNumber(ySize, 0));
const z = Math.max(0, toFiniteMediaNumber(zSize, 0));
return {
width: roundMediaNum(x, 4),
height: roundMediaNum(y, 4),
depth: roundMediaNum(z, 4),
volume: roundMediaNum(x * y * z, 4),
surfaceArea: roundMediaNum(2 * (x * y + x * z + y * z), 4),
diagonal: roundMediaNum(Math.sqrt(x * x + y * y + z * z), 4)
};
}

function getSupportedMediaExtensions() {
return [
".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".svg", ".avif",
".mp4", ".webm", ".mov", ".avi", ".mkv", ".m4v",
".mp3", ".wav", ".ogg", ".m4a", ".aac", ".flac",
".stl", ".obj", ".3mf", ".step", ".stp", ".glb", ".gltf",
".txt", ".md", ".json", ".csv", ".js", ".py", ".html", ".css", ".ts", ".c", ".cpp"
];
}

function isMediaExtensionSupported(fileName) {
const low = String(fileName || "").toLowerCase().trim();
if (!low) {
return false;
}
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
total += toFiniteMediaNumber(uploadedFiles[i].size, 0);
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

function getRenderHistory() {
return renderHistory.slice();
}

function clearRenderHistory() {
renderHistory = [];
persistMediaState();
return true;
}

function buildMediaReportText() {
const lines = [];
lines.push("Sahne Modu: " + activeSceneMode);
lines.push("Video Süresi: " + activeVideoDurationSec + " sn @ " + activeFps + " FPS");
lines.push("Toplam Üretim: " + activeRenderCount + " (Görsel: " + activeImageCount + " | Video: " + activeVideoCount + ")");
lines.push("Yüklü Dosya Sayısı: " + uploadedFiles.length);
lines.push("Toplam Boyut: " + getTotalUploadedSizeLabel());
lines.push("Görsel Dosya: " + countFilesByKind("image"));
lines.push("Video Dosya: " + countFilesByKind("video"));
lines.push("Ses Dosya: " + countFilesByKind("audio"));
lines.push("3D CAD Dosya: " + countFilesByKind("cad-3d"));
lines.push("Kod/Metin Dosya: " + countFilesByKind("code-or-text"));
return lines.join("\n");
}

function resetMediaEngine() {
stopLivePreviewLoop();
uploadedFiles = [];
renderHistory = [];
activeSceneMode = "cube-pyramid";
activeVideoDurationSec = 3;
activeFps = DEFAULT_FPS;
activeRenderCount = 0;
activeImageCount = 0;
activeVideoCount = 0;
lastGeneratedDataUrl = "";
lastGeneratedVideoUrl = "";
lastErrorMessage = "";
lastSceneTitle = "KURT 3D Sahne";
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
if (isSupportedSceneMode(activeSceneMode)) {
modeSelect.value = activeSceneMode;
}
modeSelect.addEventListener("change", function() {
setSceneMode(modeSelect.value);
if (canvasEl) {
const txt = promptInput && promptInput.value.trim() ? promptInput.value.trim() : lastSceneTitle;
generate3DImage(txt, canvasEl, modeSelect.value);
}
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
if (canvasEl) {
const ctx = canvasEl.getContext("2d");
if (ctx) {
drawSceneFrame(ctx, canvasEl.width, canvasEl.height, lastSceneTitle, activeSceneMode, loopPhaseAngle);
}
}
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
startLoopPreview: startLivePreviewLoop,
stopLoopPreview: stopLivePreviewLoop,
registerFiles: registerUploadedFiles,
clearFiles: clearUploadedFiles,
getFiles: getUploadedFiles,
getFilesByKind: getFilesByKind,
searchFiles: searchUploadedFiles,
getLargestFile: getLargestUploadedFile,
removeFileById: removeUploadedFileById,
findFileByName: findUploadedFileByName,
getStats: getMediaStats,
setSceneMode: setSceneMode,
getSceneMode: getSceneMode,
isSupportedSceneMode: isSupportedSceneMode,
setVideoDuration: setVideoDuration,
getVideoDuration: getVideoDuration,
setVideoFps: setVideoFps,
getVideoFps: getVideoFps,
downloadImagePng: downloadLastImagePng,
downloadVideoWebm: downloadLastVideoWebm,
exportManifestJson: exportMediaManifestJson,
downloadManifestJson: downloadMediaManifestJson,
computeBoundingBoxMetrics: computeBoundingBoxMetrics,
getSupportedSceneModes: getSupportedSceneModes,
getSupportedMediaExtensions: getSupportedMediaExtensions,
isMediaExtensionSupported: isMediaExtensionSupported,
getTotalUploadedSizeLabel: getTotalUploadedSizeLabel,
getRenderHistory: getRenderHistory,
clearRenderHistory: clearRenderHistory,
buildReportText: buildMediaReportText,
resetEngine: resetMediaEngine,
rotatePoint3D: rotatePoint3D,
translatePoint3D: translatePoint3D,
scalePoint3D: scalePoint3D,
projectTo2D: projectTo2D
};

window.KurtMediaMeta = {
version: "15.0",
loadedAt: new Date().toISOString()
};
function verifyKurtMediaEngine() {
const st = getMediaStats();
const box = computeBoundingBoxMetrics(10, 20, 30);
return Boolean(st && typeof st.renderCount === "number" && box && box.volume === 6000);
}
window.verifyKurtMediaEngine = verifyKurtMediaEngine;
function getTotalMediaRenders() {
return activeRenderCount;
}
window.getKurtTotalMediaRenders = getTotalMediaRenders;
function getTotalMediaImages() {
return activeImageCount;
}
window.getKurtTotalMediaImages = getTotalMediaImages;
function getTotalMediaVideos() {
return activeVideoCount;
}
window.getKurtTotalMediaVideos = getTotalMediaVideos;
function getLastMediaSceneTitle() {
return lastSceneTitle;
}
window.getKurtLastMediaSceneTitle = getLastMediaSceneTitle;
function getLastMediaError() {
return lastErrorMessage;
}
window.getKurtLastMediaError = getLastMediaError;
function getUploadedFileCount() {
return uploadedFiles.length;
}
window.getKurtUploadedFileCount = getUploadedFileCount;
function getRenderHistoryCount() {
return renderHistory.length;
}
window.getKurtRenderHistoryCount = getRenderHistoryCount;
function pingMediaEngine() {
return {
alive: true,
version: "15.0",
mode: activeSceneMode,
renders: activeRenderCount,
files: uploadedFiles.length
};
}
window.pingKurtMediaEngine = pingMediaEngine;
})();
