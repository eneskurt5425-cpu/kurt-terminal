(function() {
const uploadedFiles = [];

function formatSize(bytes) {
const num = Number(bytes || 0);
if (num < 1024) {
return num + " B";
}
if (num < 1048576) {
return (num / 1024).toFixed(1) + " KB";
}
return (num / 1048576).toFixed(2) + " MB";
}

function refreshFileCounter() {
const badge = document.getElementById("media-count-badge");
if (badge) {
badge.textContent = uploadedFiles.length + " dosya";
}
}

function showFileInInspector(entry) {
const inspector = document.getElementById("media-inspector");
if (!inspector || !entry) {
return;
}
inspector.classList.remove("hidden");
inspector.innerHTML = "";

const header = document.createElement("div");
header.className = "inspector-header";
header.textContent = "Dosya: " + entry.name + " | Tür: " + (entry.type || "dosya") + " | Boyut: " + formatSize(entry.size);
inspector.appendChild(header);

if (entry.type.startsWith("image/") && entry.url) {
const img = document.createElement("img");
img.src = entry.url;
img.alt = entry.name;
img.className = "inspector-media";
inspector.appendChild(img);
} else if (entry.type.startsWith("video/") && entry.url) {
const vid = document.createElement("video");
vid.src = entry.url;
vid.controls = true;
vid.className = "inspector-media";
inspector.appendChild(vid);
} else if (entry.type.startsWith("audio/") && entry.url) {
const aud = document.createElement("audio");
aud.src = entry.url;
aud.controls = true;
inspector.appendChild(aud);
} else if (entry.textPreview) {
const pre = document.createElement("pre");
pre.className = "inspector-code";
pre.textContent = entry.textPreview.slice(0, 800);
inspector.appendChild(pre);
}
}

function ingestUnlimitedFiles(fileList, trayContainer) {
if (!fileList || fileList.length === 0) {
return;
}
const tray = trayContainer || document.getElementById("media-tray");
if (tray) {
tray.classList.remove("hidden");
}

Array.from(fileList).forEach(function(file, idx) {
const blobUrl = URL.createObjectURL(file);
const item = {
id: Date.now() + "_" + idx + "_" + Math.random().toString(36).slice(2, 7),
name: file.name,
type: file.type || "application/octet-stream",
size: file.size || 0,
url: blobUrl,
textPreview: ""
};

if (
item.type.startsWith("text/") ||
/\.(txt|md|json|csv|js|html|css|py|ino|xml|log|c|cpp|h)$/i.test(item.name)
) {
file.text().then(function(content) {
item.textPreview = content;
}).catch(function() {
item.textPreview = "";
});
}

uploadedFiles.push(item);

if (tray) {
const chip = document.createElement("button");
chip.type = "button";
chip.className = "media-chip";
chip.textContent = item.name + " (" + formatSize(item.size) + ")";
chip.addEventListener("click", function() {
showFileInInspector(item);
});
tray.appendChild(chip);
}

if (idx === fileList.length - 1) {
showFileInInspector(item);
}
});

refreshFileCounter();
}

function projectPoint3D(x, y, z, rx, ry, fov, cx, cy) {
const cosY = Math.cos(ry);
const sinY = Math.sin(ry);
const x1 = x * cosY - z * sinY;
const z1 = z * cosY + x * sinY;

const cosX = Math.cos(rx);
const sinX = Math.sin(rx);
const y2 = y * cosX - z1 * sinX;
const z2 = z1 * cosX + y * sinX;

const depth = Math.max(120, fov + z2);
const scale = fov / depth;
return {
x: cx + x1 * scale,
y: cy + y2 * scale
};
}

function drawWireframeCube(ctx, cx, cy, size, rx, ry, color, lineWidth) {
const h = size / 2;
const corners = [
[-h, -h, -h], [h, -h, -h], [h, h, -h], [-h, h, -h],
[-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]
];
const edges = [
[0, 1], [1, 2], [2, 3], [3, 0],
[4, 5], [5, 6], [6, 7], [7, 4],
[0, 4], [1, 5], [2, 6], [3, 7]
];
const projected = corners.map(function(pt) {
return projectPoint3D(pt[0], pt[1], pt[2], rx, ry, 360, cx, cy);
});
ctx.strokeStyle = color || "#38bdf8";
ctx.lineWidth = lineWidth || 2;
edges.forEach(function(edge) {
const pA = projected[edge[0]];
const pB = projected[edge[1]];
ctx.beginPath();
ctx.moveTo(pA.x, pA.y);
ctx.lineTo(pB.x, pB.y);
ctx.stroke();
});
}

function renderFrame(ctx, w, h, promptText, styleName, phase) {
const labelText = (promptText || "KURT AI 3D & Görsel Sahne").trim();
ctx.clearRect(0, 0, w, h);

const bg = ctx.createLinearGradient(0, 0, w, h);
if (styleName === "blueprint") {
bg.addColorStop(0, "#071a33");
bg.addColorStop(1, "#0b355c");
} else if (styleName === "aurora") {
bg.addColorStop(0, "#0b1120");
bg.addColorStop(1, "#1e1b4b");
} else if (styleName === "diagram") {
bg.addColorStop(0, "#0f172a");
bg.addColorStop(1, "#1e293b");
} else {
bg.addColorStop(0, "#080c14");
bg.addColorStop(1, "#1a1329");
}
ctx.fillStyle = bg;
ctx.fillRect(0, 0, w, h);

ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
ctx.lineWidth = 1;
for (let gx = 0; gx <= w; gx += 32) {
ctx.beginPath();
ctx.moveTo(gx, 0);
ctx.lineTo(gx, h);
ctx.stroke();
}
for (let gy = 0; gy <= h; gy += 32) {
ctx.beginPath();
ctx.moveTo(0, gy);
ctx.lineTo(w, gy);
ctx.stroke();
}

const cx = w * 0.5;
const cy = h * 0.44;
const rotY = phase * 1.35;
const rotX = 0.52 + Math.sin(phase) * 0.35;

drawWireframeCube(ctx, cx, cy, 98, rotX, rotY, "#38bdf8", 2.2);
drawWireframeCube(ctx, cx, cy, 56, -rotX * 0.85, -rotY * 1.25, "#f59e0b", 1.8);

ctx.fillStyle = "#f8fafc";
ctx.font = "bold 17px sans-serif";
ctx.textAlign = "center";
ctx.fillText("KURT AI • Enes KURT | " + String(styleName || "wolf-crest").toUpperCase(), cx, h - 42);

ctx.fillStyle = "#cbd5e1";
ctx.font = "13px sans-serif";
ctx.fillText(labelText.slice(0, 76), cx, h - 18);
}

function renderGeneratedImage(promptText, styleName, canvasEl) {
const canvas = canvasEl || document.getElementById("kurt-gen-canvas");
if (!canvas) {
return;
}
canvas.classList.remove("hidden");
const ctx = canvas.getContext("2d");
if (!ctx) {
return;
}
renderFrame(ctx, canvas.width, canvas.height, promptText, styleName, 0.65);
}

function renderGeneratedVideo(promptText, styleName, durationSec, videoEl, canvasEl) {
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
const sec = Math.max(2, Math.min(10, Number(durationSec || 3)));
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
const startTs = performance.now();
const totalMs = sec * 1000;
function loopFrame(now) {
const elapsed = now - startTs;
const progress = Math.min(1, elapsed / totalMs);
renderFrame(ctx, canvas.width, canvas.height, promptText, styleName, progress * Math.PI * 2);
if (elapsed < totalMs) {
requestAnimationFrame(loopFrame);
} else {
recorder.stop();
}
}
requestAnimationFrame(loopFrame);
} else {
renderFrame(ctx, canvas.width, canvas.height, promptText, styleName, 1.0);
}
}

function getActiveContextSummary() {
if (uploadedFiles.length === 0) {
return "";
}
return uploadedFiles.length + " dosya yüklü";
}

window.KurtMedia = {
ingestUnlimitedFiles: ingestUnlimitedFiles,
renderGeneratedImage: renderGeneratedImage,
renderGeneratedVideo: renderGeneratedVideo,
getActiveContextSummary: getActiveContextSummary
};
})();
