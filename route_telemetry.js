(function() {
function calcTripMetrics(distanceKm, avgSpeedKmh) {
const dist = Math.max(0, Number(distanceKm) || 0);
const speed = Math.max(1, Number(avgSpeedKmh) || 80);
const hours = dist / speed;
const totalMinutes = Math.round(hours * 60);
const hPart = Math.floor(totalMinutes / 60);
const mPart = totalMinutes % 60;
return {
distanceKm: dist,
avgSpeedKmh: speed,
etaText: hPart + " sa " + mPart + " dk",
totalMinutes: totalMinutes
};
}

window.KurtRouteTelemetry = {
calcTripMetrics: calcTripMetrics
};
})();
