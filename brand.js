(function() {
function drawKurtEmblem(canvasId, isVip) {
const canvas = document.getElementById(canvasId);
if (!canvas) {
return;
}
const ctx = canvas.getContext("2d");
if (!ctx) {
return;
}
const w = canvas.width;
const h = canvas.height;
const cx = w / 2;
const cy = h / 2;
ctx.clearRect(0, 0, w, h);
const ringColor = isVip ? "#c9b493" : "#789fc4";
const wolfFill = isVip ? "rgba(201, 180, 147, 0.22)" : "rgba(126, 168, 155, 0.22)";
const wolfStroke = isVip ? "#e2cfa9" : "#96c2b4";
ctx.beginPath();
ctx.arc(cx, cy, Math.min(w, h) * 0.44, 0, Math.PI * 2);
ctx.fillStyle = "rgba(19, 29, 45, 0.92)";
ctx.fill();
ctx.lineWidth = 2;
ctx.strokeStyle = ringColor;
ctx.stroke();
ctx.beginPath();
ctx.moveTo(cx, cy - h * 0.28);
ctx.lineTo(cx + w * 0.22, cy - h * 0.06);
ctx.lineTo(cx + w * 0.13, cy + h * 0.24);
ctx.lineTo(cx, cy + h * 0.16);
ctx.lineTo(cx - w * 0.13, cy + h * 0.24);
ctx.lineTo(cx - w * 0.22, cy - h * 0.06);
ctx.closePath();
ctx.fillStyle = wolfFill;
ctx.fill();
ctx.strokeStyle = wolfStroke;
ctx.lineWidth = 1.8;
ctx.stroke();
ctx.beginPath();
ctx.arc(cx, cy - h * 0.02, Math.min(w, h) * 0.06, 0, Math.PI * 2);
ctx.fillStyle = isVip ? "#f3e2be" : "#a8d5e5";
ctx.fill();
}
function refreshBrandVisuals(isVip) {
drawKurtEmblem("kurt-logo-modal", Boolean(isVip));
drawKurtEmblem("kurt-logo-sidebar", Boolean(isVip));
const pill = document.getElementById("tier-indicator-pill");
if (pill) {
pill.textContent = isVip ? "Katman: KURT AI VIP (4x)" : "Katman: Standart (2x)";
}
if (document.body) {
document.body.classList.toggle("kurt-vip-active", Boolean(isVip));
}
}
document.addEventListener("DOMContentLoaded", function() {
refreshBrandVisuals(false);
});
window.KurtBrand = {
refreshBrandVisuals: refreshBrandVisuals
};
})();
