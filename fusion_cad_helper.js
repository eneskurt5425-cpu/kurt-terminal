(function() {
const FILAMENT_DENSITY = {
"PLA+": 1.24,
PETG: 1.27,
ABS: 1.04,
TPU: 1.21
};

function calcBoxMetrics(lengthMm, widthMm, heightMm, wallMm, material, unitPricePerGram) {
const l = Math.max(0.1, Number(lengthMm) || 10);
const w = Math.max(0.1, Number(widthMm) || 10);
const h = Math.max(0.1, Number(heightMm) || 10);
const wall = Math.max(0.4, Math.min(l / 3, w / 3, h / 3, Number(wallMm) || 2));
const mat = FILAMENT_DENSITY[material] ? material : "PLA+";
const density = FILAMENT_DENSITY[mat];

const outerVolCm3 = (l * w * h) / 1000;
const innerL = Math.max(0.1, l - 2 * wall);
const innerW = Math.max(0.1, w - 2 * wall);
const innerH = Math.max(0.1, h - wall);
const cavityVolCm3 = (innerL * innerW * innerH) / 1000;
const shellVolCm3 = Math.max(0.1, outerVolCm3 - cavityVolCm3);
const estGrams = Number((shellVolCm3 * density).toFixed(2));
const rate = Math.max(0, Number(unitPricePerGram) || 0);
const estCost = Number((estGrams * rate).toFixed(2));

return {
material: mat,
outerDimensionsMm: l + " x " + w + " x " + h,
shellVolumeCm3: Number(shellVolCm3.toFixed(2)),
estimatedGrams: estGrams,
estimatedCost: estCost
};
}

window.KurtFusionCad = {
calcBoxMetrics: calcBoxMetrics,
densities: FILAMENT_DENSITY
};
})();
