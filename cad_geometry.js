(function() {
const CAD_STORAGE_KEY = "kurt_cad_geometry_v12";
const MAX_PARTS_STORED = 80;
const EPSILON = 1e-12;
const DEFAULT_UNIT = "mm";

let savedParts = [];
let activeUnit = DEFAULT_UNIT;
let totalCalculationsCount = 0;
let lastCalculationReport = null;
let lastErrorMessage = "";

function runSafe(fn, fallbackVal) {
try {
return fn();
} catch (err) {
lastErrorMessage = String(err && err.message ? err.message : err || "cad_error");
return fallbackVal;
}
}

function toFiniteNumber(val, fallbackVal) {
const parsed = Number(String(val === undefined || val === null ? "" : val).replace(",", ".").trim());
return Number.isFinite(parsed) ? parsed : (fallbackVal !== undefined ? fallbackVal : 0);
}

function clampCadNum(val, minVal, maxVal, fallbackVal) {
const n = toFiniteNumber(val, fallbackVal);
if (n < minVal) {
return minVal;
}
if (n > maxVal) {
return maxVal;
}
return n;
}

function roundCad(val, decimals) {
const n = toFiniteNumber(val, 0);
const p = Math.pow(10, clampCadNum(decimals, 0, 8, 4));
const rounded = Math.round(n * p) / p;
return Math.abs(rounded) < EPSILON ? 0 : rounded;
}

function sanitizePartName(rawName, fallbackLabel) {
const cleaned = String(rawName || "")
.replace(/[\u0000-\u001F\u007F]/g, " ")
.replace(/\s+/g, " ")
.trim();
if (!cleaned) {
return fallbackLabel || "Parca_3D";
}
return cleaned.slice(0, 80);
}

function readCadStorage(key, fallbackVal) {
return runSafe(function() {
const raw = localStorage.getItem(key);
if (!raw) {
return fallbackVal;
}
const parsed = JSON.parse(raw);
return parsed !== null && parsed !== undefined ? parsed : fallbackVal;
}, fallbackVal);
}

function writeCadStorage(key, val) {
return runSafe(function() {
localStorage.setItem(key, JSON.stringify(val));
return true;
}, false);
}

function restoreCadState() {
const saved = readCadStorage(CAD_STORAGE_KEY, null);
if (!saved || typeof saved !== "object") {
return false;
}
if (typeof saved.unit === "string" && saved.unit) {
activeUnit = saved.unit;
}
totalCalculationsCount = Math.max(0, Number(saved.totalCalculations) || 0);
if (saved.lastReport && typeof saved.lastReport === "object") {
lastCalculationReport = saved.lastReport;
}
if (Array.isArray(saved.parts)) {
savedParts = saved.parts.slice(0, MAX_PARTS_STORED);
}
return true;
}

function persistCadState() {
writeCadStorage(CAD_STORAGE_KEY, {
unit: activeUnit,
totalCalculations: totalCalculationsCount,
lastReport: lastCalculationReport,
parts: savedParts.slice(0, MAX_PARTS_STORED)
});
}

function recordCadCalculation(kindName, summaryObj) {
totalCalculationsCount += 1;
lastCalculationReport = {
kind: String(kindName || "generic"),
unit: activeUnit,
computedAt: new Date().toLocaleString("tr-TR"),
data: summaryObj
};
persistCadState();
return lastCalculationReport;
}

function computeBoxGeometry(widthX, depthY, heightZ) {
return runSafe(function() {
const x = Math.max(0, toFiniteNumber(widthX, 0));
const y = Math.max(0, toFiniteNumber(depthY, 0));
const z = Math.max(0, toFiniteNumber(heightZ, 0));
const volume = roundCad(x * y * z, 4);
const surfaceArea = roundCad(2 * (x * y + x * z + y * z), 4);
const diagonal = roundCad(Math.sqrt(x * x + y * y + z * z), 4);
const report = {
shape: "box",
x: roundCad(x, 4),
y: roundCad(y, 4),
z: roundCad(z, 4),
volume: volume,
surfaceArea: surfaceArea,
diagonal: diagonal,
unit: activeUnit
};
recordCadCalculation("box", report);
return report;
}, { shape: "box", x: 0, y: 0, z: 0, volume: 0, surfaceArea: 0, diagonal: 0, unit: activeUnit });
}

function computeSphereGeometry(radiusVal) {
return runSafe(function() {
const r = Math.max(0, toFiniteNumber(radiusVal, 0));
const diameter = roundCad(2 * r, 4);
const surfaceArea = roundCad(4 * Math.PI * r * r, 4);
const volume = roundCad((4 / 3) * Math.PI * Math.pow(r, 3), 4);
const report = {
shape: "sphere",
radius: roundCad(r, 4),
diameter: diameter,
surfaceArea: surfaceArea,
volume: volume,
unit: activeUnit
};
recordCadCalculation("sphere", report);
return report;
}, { shape: "sphere", radius: 0, diameter: 0, surfaceArea: 0, volume: 0, unit: activeUnit });
}

function computeCylinderGeometry(radiusVal, heightVal) {
return runSafe(function() {
const r = Math.max(0, toFiniteNumber(radiusVal, 0));
const h = Math.max(0, toFiniteNumber(heightVal, 0));
const baseArea = Math.PI * r * r;
const lateralArea = 2 * Math.PI * r * h;
const totalArea = roundCad(2 * baseArea + lateralArea, 4);
const volume = roundCad(baseArea * h, 4);
const report = {
shape: "cylinder",
radius: roundCad(r, 4),
height: roundCad(h, 4),
baseArea: roundCad(baseArea, 4),
lateralArea: roundCad(lateralArea, 4),
totalArea: totalArea,
volume: volume,
unit: activeUnit
};
recordCadCalculation("cylinder", report);
return report;
}, { shape: "cylinder", radius: 0, height: 0, baseArea: 0, lateralArea: 0, totalArea: 0, volume: 0, unit: activeUnit });
}

function computeConeGeometry(radiusVal, heightVal) {
return runSafe(function() {
const r = Math.max(0, toFiniteNumber(radiusVal, 0));
const h = Math.max(0, toFiniteNumber(heightVal, 0));
const slantHeight = Math.hypot(r, h);
const baseArea = Math.PI * r * r;
const lateralArea = Math.PI * r * slantHeight;
const totalArea = roundCad(baseArea + lateralArea, 4);
const volume = roundCad((baseArea * h) / 3, 4);
const report = {
shape: "cone",
radius: roundCad(r, 4),
height: roundCad(h, 4),
slantHeight: roundCad(slantHeight, 4),
baseArea: roundCad(baseArea, 4),
lateralArea: roundCad(lateralArea, 4),
totalArea: totalArea,
volume: volume,
unit: activeUnit
};
recordCadCalculation("cone", report);
return report;
}, { shape: "cone", radius: 0, height: 0, slantHeight: 0, baseArea: 0, lateralArea: 0, totalArea: 0, volume: 0, unit: activeUnit });
}

function computeSquarePyramidGeometry(baseSideVal, heightVal) {
return runSafe(function() {
const a = Math.max(0, toFiniteNumber(baseSideVal, 0));
const h = Math.max(0, toFiniteNumber(heightVal, 0));
const halfA = a * 0.5;
const slantHeight = Math.hypot(halfA, h);
const baseArea = a * a;
const lateralArea = 2 * a * slantHeight;
const totalArea = roundCad(baseArea + lateralArea, 4);
const volume = roundCad((baseArea * h) / 3, 4);
const report = {
shape: "square-pyramid",
baseSide: roundCad(a, 4),
height: roundCad(h, 4),
slantHeight: roundCad(slantHeight, 4),
baseArea: roundCad(baseArea, 4),
lateralArea: roundCad(lateralArea, 4),
totalArea: totalArea,
volume: volume,
unit: activeUnit
};
recordCadCalculation("square-pyramid", report);
return report;
}, { shape: "square-pyramid", baseSide: 0, height: 0, slantHeight: 0, baseArea: 0, lateralArea: 0, totalArea: 0, volume: 0, unit: activeUnit });
}

function computeHollowTubeGeometry(outerRadiusVal, innerRadiusVal, lengthVal) {
return runSafe(function() {
const rOut = Math.max(0, toFiniteNumber(outerRadiusVal, 0));
const rIn = Math.max(0, Math.min(rOut, toFiniteNumber(innerRadiusVal, 0)));
const len = Math.max(0, toFiniteNumber(lengthVal, 0));
const wallThickness = roundCad(rOut - rIn, 4);
const crossSectionArea = Math.PI * (rOut * rOut - rIn * rIn);
const volume = roundCad(crossSectionArea * len, 4);
const outerLateral = 2 * Math.PI * rOut * len;
const innerLateral = 2 * Math.PI * rIn * len;
const ringArea = 2 * Math.PI * (rOut * rOut - rIn * rIn);
const totalSurfaceArea = roundCad(outerLateral + innerLateral + ringArea, 4);
const report = {
shape: "hollow-tube",
outerRadius: roundCad(rOut, 4),
innerRadius: roundCad(rIn, 4),
wallThickness: wallThickness,
length: roundCad(len, 4),
crossSectionArea: roundCad(crossSectionArea, 4),
totalSurfaceArea: totalSurfaceArea,
volume: volume,
unit: activeUnit
};
recordCadCalculation("hollow-tube", report);
return report;
}, { shape: "hollow-tube", outerRadius: 0, innerRadius: 0, wallThickness: 0, length: 0, crossSectionArea: 0, totalSurfaceArea: 0, volume: 0, unit: activeUnit });
}

function addVector3(v1, v2) {
const a = v1 || {};
const b = v2 || {};
return {
x: roundCad(toFiniteNumber(a.x, 0) + toFiniteNumber(b.x, 0), 6),
y: roundCad(toFiniteNumber(a.y, 0) + toFiniteNumber(b.y, 0), 6),
z: roundCad(toFiniteNumber(a.z, 0) + toFiniteNumber(b.z, 0), 6)
};
}

function subtractVector3(v1, v2) {
const a = v1 || {};
const b = v2 || {};
return {
x: roundCad(toFiniteNumber(a.x, 0) - toFiniteNumber(b.x, 0), 6),
y: roundCad(toFiniteNumber(a.y, 0) - toFiniteNumber(b.y, 0), 6),
z: roundCad(toFiniteNumber(a.z, 0) - toFiniteNumber(b.z, 0), 6)
};
}

function scaleVector3(vec, scalar) {
const v = vec || {};
const s = toFiniteNumber(scalar, 1);
return {
x: roundCad(toFiniteNumber(v.x, 0) * s, 6),
y: roundCad(toFiniteNumber(v.y, 0) * s, 6),
z: roundCad(toFiniteNumber(v.z, 0) * s, 6)
};
}

function dotProduct3(v1, v2) {
const a = v1 || {};
const b = v2 || {};
return roundCad(
toFiniteNumber(a.x, 0) * toFiniteNumber(b.x, 0) +
toFiniteNumber(a.y, 0) * toFiniteNumber(b.y, 0) +
toFiniteNumber(a.z, 0) * toFiniteNumber(b.z, 0),
6
);
}

function crossProduct3(v1, v2) {
const a = v1 || {};
const b = v2 || {};
const ax = toFiniteNumber(a.x, 0);
const ay = toFiniteNumber(a.y, 0);
const az = toFiniteNumber(a.z, 0);
const bx = toFiniteNumber(b.x, 0);
const by = toFiniteNumber(b.y, 0);
const bz = toFiniteNumber(b.z, 0);
return {
x: roundCad(ay * bz - az * by, 6),
y: roundCad(az * bx - ax * bz, 6),
z: roundCad(ax * by - ay * bx, 6)
};
}

function vectorMagnitude3(vec) {
const v = vec || {};
const x = toFiniteNumber(v.x, 0);
const y = toFiniteNumber(v.y, 0);
const z = toFiniteNumber(v.z, 0);
return roundCad(Math.sqrt(x * x + y * y + z * z), 6);
}

function normalizeVector3(vec) {
const v = vec || {};
const mag = vectorMagnitude3(v);
if (mag < EPSILON) {
return { x: 0, y: 0, z: 0 };
}
return {
x: roundCad(toFiniteNumber(v.x, 0) / mag, 6),
y: roundCad(toFiniteNumber(v.y, 0) / mag, 6),
z: roundCad(toFiniteNumber(v.z, 0) / mag, 6)
};
}

function distanceBetweenPoints3(p1, p2) {
return vectorMagnitude3(subtractVector3(p1, p2));
}

function rotatePointEuler(point3, rxDeg, ryDeg, rzDeg) {
const p = point3 || {};
const x0 = toFiniteNumber(p.x, 0);
const y0 = toFiniteNumber(p.y, 0);
const z0 = toFiniteNumber(p.z, 0);

const radX = toFiniteNumber(rxDeg, 0) * (Math.PI / 180);
const radY = toFiniteNumber(ryDeg, 0) * (Math.PI / 180);
const radZ = toFiniteNumber(rzDeg, 0) * (Math.PI / 180);

const cY = Math.cos(radY);
const sY = Math.sin(radY);
const x1 = x0 * cY + z0 * sY;
const z1 = -x0 * sY + z0 * cY;

const cX = Math.cos(radX);
const sX = Math.sin(radX);
const y2 = y0 * cX - z1 * sX;
const z2 = y0 * sX + z1 * cX;

const cZ = Math.cos(radZ);
const sZ = Math.sin(radZ);
const x3 = x1 * cZ - y2 * sZ;
const y3 = x1 * sZ + y2 * cZ;

return {
x: roundCad(x3, 6),
y: roundCad(y3, 6),
z: roundCad(z2, 6)
};
}

function computeBoundingBoxFromPoints(pointsArray) {
const list = Array.isArray(pointsArray) ? pointsArray : [];
if (list.length === 0) {
return {
min: { x: 0, y: 0, z: 0 },
max: { x: 0, y: 0, z: 0 },
size: { x: 0, y: 0, z: 0 },
center: { x: 0, y: 0, z: 0 }
};
}
let minX = Infinity;
let minY = Infinity;
let minZ = Infinity;
let maxX = -Infinity;
let maxY = -Infinity;
let maxZ = -Infinity;

for (let i = 0; i < list.length; i += 1) {
const pt = list[i] || {};
const x = toFiniteNumber(pt.x, 0);
const y = toFiniteNumber(pt.y, 0);
const z = toFiniteNumber(pt.z, 0);
if (x < minX) minX = x;
if (y < minY) minY = y;
if (z < minZ) minZ = z;
if (x > maxX) maxX = x;
if (y > maxY) maxY = y;
if (z > maxZ) maxZ = z;
}

const sizeX = roundCad(maxX - minX, 6);
const sizeY = roundCad(maxY - minY, 6);
const sizeZ = roundCad(maxZ - minZ, 6);

return {
min: { x: roundCad(minX, 6), y: roundCad(minY, 6), z: roundCad(minZ, 6) },
max: { x: roundCad(maxX, 6), y: roundCad(maxY, 6), z: roundCad(maxZ, 6) },
size: { x: sizeX, y: sizeY, z: sizeZ },
center: {
x: roundCad((minX + maxX) * 0.5, 6),
y: roundCad((minY + maxY) * 0.5, 6),
z: roundCad((minZ + maxZ) * 0.5, 6)
}
};
}

function estimateFilamentWeightGrams(volumeMm3, densityGCm3) {
const volMm3 = Math.max(0, toFiniteNumber(volumeMm3, 0));
const density = Math.max(0.1, toFiniteNumber(densityGCm3, 1.24));
const volCm3 = volMm3 / 1000;
return roundCad(volCm3 * density, 3);
}

function registerCadPart(partName, geometrySpec) {
const cleanName = sanitizePartName(partName, "CAD_Parca");
const entry = {
id: "cad_" + Date.now() + "_" + Math.floor(Math.random() * 10000),
name: cleanName,
unit: activeUnit,
createdAt: new Date().toLocaleString("tr-TR"),
spec: geometrySpec || {}
};
savedParts.unshift(entry);
if (savedParts.length > MAX_PARTS_STORED) {
savedParts = savedParts.slice(0, MAX_PARTS_STORED);
}
persistCadState();
return entry;
}

function removeCadPartById(partId) {
const cleanId = String(partId || "");
if (!cleanId) {
return false;
}
const before = savedParts.length;
savedParts = savedParts.filter(function(p) {
return p.id !== cleanId;
});
if (savedParts.length !== before) {
persistCadState();
return true;
}
return false;
}

function getSavedCadParts() {
return savedParts.slice();
}

function clearSavedCadParts() {
savedParts = [];
persistCadState();
return true;
}

function setCadUnit(unitCode) {
const clean = String(unitCode || "").toLowerCase().trim();
if (["mm", "cm", "m", "in"].includes(clean)) {
activeUnit = clean;
persistCadState();
return activeUnit;
}
return activeUnit;
}

function getCadUnit() {
return activeUnit;
}

function formatCadSummaryLine(report) {
if (!report || typeof report !== "object") {
return "3D ölçüler burada hesaplanır.";
}
const u = report.unit || activeUnit;
if (report.shape === "box") {
return "Hacim: " + report.volume + " " + u + "³ | Yüzey Alanı: " + report.surfaceArea + " " + u + "² | Köşegen: " + report.diagonal + " " + u;
}
if (report.shape === "sphere") {
return "Hacim: " + report.volume + " " + u + "³ | Yüzey Alanı: " + report.surfaceArea + " " + u + "² | Çap: " + report.diameter + " " + u;
}
if (report.shape === "cylinder") {
return "Hacim: " + report.volume + " " + u + "³ | Toplam Alan: " + report.totalArea + " " + u + "² | Yanal Alan: " + report.lateralArea + " " + u + "²";
}
if (report.shape === "cone") {
return "Hacim: " + report.volume + " " + u + "³ | Toplam Alan: " + report.totalArea + " " + u + "² | Ana Doğru: " + report.slantHeight + " " + u;
}
return "Hacim: " + (report.volume || 0) + " " + u + "³ | Alan: " + (report.totalArea || report.surfaceArea || 0) + " " + u + "²";
}

function buildObjMeshFromBox(widthX, depthY, heightZ, partName) {
const x = Math.max(0.001, toFiniteNumber(widthX, 10)) * 0.5;
const y = Math.max(0.001, toFiniteNumber(depthY, 10)) * 0.5;
const z = Math.max(0.001, toFiniteNumber(heightZ, 10)) * 0.5;
const label = sanitizePartName(partName, "BoxMesh");
const lines = [
"# KURT CAD OBJ Export",
"o " + label,
"v " + (-x) + " " + (-y) + " " + (-z),
"v " + x + " " + (-y) + " " + (-z),
"v " + x + " " + y + " " + (-z),
"v " + (-x) + " " + y + " " + (-z),
"v " + (-x) + " " + (-y) + " " + z,
"v " + x + " " + (-y) + " " + z,
"v " + x + " " + y + " " + z,
"v " + (-x) + " " + y + " " + z,
"f 1 2 3 4",
"f 5 8 7 6",
"f 1 5 6 2",
"f 2 6 7 3",
"f 3 7 8 4",
"f 4 8 5 1"
];
return lines.join("\n");
}

function getCadEngineState() {
return {
unit: activeUnit,
savedPartsCount: savedParts.length,
totalCalculations: totalCalculationsCount,
hasLastReport: Boolean(lastCalculationReport),
lastError: lastErrorMessage
};
}

function resetCadEngine() {
savedParts = [];
activeUnit = DEFAULT_UNIT;
totalCalculationsCount = 0;
lastCalculationReport = null;
lastErrorMessage = "";
localStorage.removeItem(CAD_STORAGE_KEY);
return true;
}

function bindCadStudioControls() {
runSafe(function() {
const calcBtn = document.getElementById("btn-calc-cad-modal");
const xInput = document.getElementById("cad-x-input");
const yInput = document.getElementById("cad-y-input");
const zInput = document.getElementById("cad-z-input");
const outBox = document.getElementById("cad-output-box");

if (calcBtn && outBox) {
calcBtn.addEventListener("click", function() {
const xVal = xInput ? xInput.value : 0;
const yVal = yInput ? yInput.value : 0;
const zVal = zInput ? zInput.value : 0;
const boxReport = computeBoxGeometry(xVal, yVal, zVal);
registerCadPart("Prizma_" + boxReport.x + "x" + boxReport.y + "x" + boxReport.z, boxReport);
outBox.textContent = formatCadSummaryLine(boxReport);
});
}
});
}

function initCadEngine() {
restoreCadState();
if (document.readyState === "loading") {
document.addEventListener("DOMContentLoaded", bindCadStudioControls);
} else {
bindCadStudioControls();
}
}

initCadEngine();

window.KurtCad = {
box: computeBoxGeometry,
computeBox: computeBoxGeometry,
sphere: computeSphereGeometry,
computeSphere: computeSphereGeometry,
cylinder: computeCylinderGeometry,
computeCylinder: computeCylinderGeometry,
cone: computeConeGeometry,
computeCone: computeConeGeometry,
pyramid: computeSquarePyramidGeometry,
computePyramid: computeSquarePyramidGeometry,
tube: computeHollowTubeGeometry,
computeTube: computeHollowTubeGeometry,
addVec3: addVector3,
subVec3: subtractVector3,
scaleVec3: scaleVector3,
dotVec3: dotProduct3,
crossVec3: crossProduct3,
magVec3: vectorMagnitude3,
normVec3: normalizeVector3,
dist3: distanceBetweenPoints3,
rotateEuler: rotatePointEuler,
boundingBox: computeBoundingBoxFromPoints,
filamentGrams: estimateFilamentWeightGrams,
addPart: registerCadPart,
removePart: removeCadPartById,
getParts: getSavedCadParts,
clearParts: clearSavedCadParts,
setUnit: setCadUnit,
getUnit: getCadUnit,
formatReport: formatCadSummaryLine,
exportObjBox: buildObjMeshFromBox,
getState: getCadEngineState,
resetEngine: resetCadEngine
};

window.KurtCadMeta = {
version: "12.0",
loadedAt: new Date().toISOString()
};
function verifyKurtCadEngine() {
const r = computeBoxGeometry(10, 20, 30);
return Boolean(r && r.volume === 6000 && r.surfaceArea === 2200);
}
window.verifyKurtCadEngine = verifyKurtCadEngine;
function getTotalCadCalculations() {
return totalCalculationsCount;
}
window.getKurtTotalCadCalculations = getTotalCadCalculations;
function getLastCadReportData() {
return lastCalculationReport;
}
window.getKurtLastCadReport = getLastCadReportData;
function getLastCadErrorMessage() {
return lastErrorMessage;
}
window.getKurtLastCadError = getLastCadErrorMessage;
function convertLinearLength(valueNum, fromUnit, toUnit) {
const val = toFiniteNumber(valueNum, 0);
const toMmFactor = { mm: 1, cm: 10, m: 1000, in: 25.4 };
const fKey = String(fromUnit || activeUnit).toLowerCase();
const tKey = String(toUnit || activeUnit).toLowerCase();
const fMul = toMmFactor[fKey] || 1;
const tMul = toMmFactor[tKey] || 1;
return roundCad((val * fMul) / tMul, 6);
}
window.convertKurtCadLength = convertLinearLength;
function computeTrianglePrismVolume(baseSide, triangleHeight, prismLength) {
const b = Math.max(0, toFiniteNumber(baseSide, 0));
const h = Math.max(0, toFiniteNumber(triangleHeight, 0));
const l = Math.max(0, toFiniteNumber(prismLength, 0));
const triArea = 0.5 * b * h;
const vol = roundCad(triArea * l, 4);
const report = {
shape: "triangular-prism",
base: roundCad(b, 4),
triangleHeight: roundCad(h, 4),
length: roundCad(l, 4),
crossSectionArea: roundCad(triArea, 4),
volume: vol,
unit: activeUnit
};
recordCadCalculation("triangular-prism", report);
return report;
}
window.computeKurtTriangularPrism = computeTrianglePrismVolume;
function computeTorusGeometry(majorRadius, minorRadius) {
const rMaj = Math.max(0, toFiniteNumber(majorRadius, 0));
const rMin = Math.max(0, Math.min(rMaj, toFiniteNumber(minorRadius, 0)));
const surfaceArea = roundCad(4 * Math.PI * Math.PI * rMaj * rMin, 4);
const volume = roundCad(2 * Math.PI * Math.PI * rMaj * rMin * rMin, 4);
const report = {
shape: "torus",
majorRadius: roundCad(rMaj, 4),
minorRadius: roundCad(rMin, 4),
surfaceArea: surfaceArea,
volume: volume,
unit: activeUnit
};
recordCadCalculation("torus", report);
return report;
}
window.computeKurtTorus = computeTorusGeometry;
function findCadPartByName(nameQuery) {
const q = String(nameQuery || "").toLowerCase().trim();
if (!q) {
return null;
}
for (let i = 0; i < savedParts.length; i += 1) {
if (String(savedParts[i].name || "").toLowerCase().includes(q)) {
return savedParts[i];
}
}
return null;
}
window.findKurtCadPart = findCadPartByName;
function exportCadStateJson() {
return JSON.stringify({
exportedAt: new Date().toISOString(),
state: getCadEngineState(),
parts: savedParts,
lastReport: lastCalculationReport
}, null, 2);
}
window.exportKurtCadStateJson = exportCadStateJson;
function pingCadEngine() {
return {
alive: true,
version: "12.0",
unit: activeUnit,
parts: savedParts.length
};
}
window.pingKurtCadEngine = pingCadEngine;
})();
