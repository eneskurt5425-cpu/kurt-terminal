(function() {
const CUBE_KEY = "kurt_speedcube_times_v1";
let solves = loadSolves();

function loadSolves() {
try {
const raw = localStorage.getItem(CUBE_KEY);
const parsed = raw ? JSON.parse(raw) : [];
return Array.isArray(parsed) ? parsed : [];
} catch (err) {
return [];
}
}

function saveSolves() {
try {
localStorage.setItem(CUBE_KEY, JSON.stringify(solves.slice(-200)));
} catch (err) {
}
}

function recordSolveSeconds(seconds) {
const sec = Number(seconds);
if (!Number.isFinite(sec) || sec <= 0) {
return null;
}
solves.push({ sec: Number(sec.toFixed(2)), ts: Date.now() });
saveSolves();
const best = Math.min.apply(null, solves.map(function(x) { return x.sec; }));
const sum = solves.reduce(function(acc, x) { return acc + x.sec; }, 0);
const avg = Number((sum / solves.length).toFixed(2));
return {
current: Number(sec.toFixed(2)),
best: best,
average: avg,
count: solves.length
};
}

window.KurtSpeedcube = {
recordSolveSeconds: recordSolveSeconds,
getSolves: function() { return solves.slice(); }
};
})();
