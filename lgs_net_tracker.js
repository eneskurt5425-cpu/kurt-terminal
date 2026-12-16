(function() {
const STORAGE_KEY = "kurt_lgs_series_v1";
let exams = loadExams();

function loadExams() {
try {
const raw = localStorage.getItem(STORAGE_KEY);
const parsed = raw ? JSON.parse(raw) : [];
return Array.isArray(parsed) ? parsed : [];
} catch (err) {
return [];
}
}

function saveExams() {
try {
localStorage.setItem(STORAGE_KEY, JSON.stringify(exams.slice(-100)));
} catch (err) {
}
}

function calcSingleNet(correct, wrong) {
const c = Math.max(0, Number(correct) || 0);
const w = Math.max(0, Number(wrong) || 0);
return Number((c - w / 3).toFixed(2));
}

function addExamRecord(seriesName, mathNet, scienceNet, turkishNet, targetTotalNet) {
const netMath = calcSingleNet(mathNet, 0);
const netSci = calcSingleNet(scienceNet, 0);
const netTr = calcSingleNet(turkishNet, 0);
const totalNet = Number((netMath + netSci + netTr).toFixed(2));
const goal = Math.max(0, Number(targetTotalNet) || 85);
const diff = Number((goal - totalNet).toFixed(2));

exams.push({
series: String(seriesName || "Deneme").trim() || "Deneme",
totalNet: totalNet,
target: goal,
diff: diff,
ts: Date.now()
});
saveExams();

const avg = exams.length > 0
? Number((exams.reduce(function(s, x) { return s + x.totalNet; }, 0) / exams.length).toFixed(2))
: totalNet;

return "Seri: " + exams[exams.length - 1].series + " | Toplam Net: " + totalNet + " | Ortalama: " + avg + " | Hedefe Fark: " + diff;
}

window.KurtLgsTracker = {
addExamRecord: addExamRecord,
calcSingleNet: calcSingleNet,
getExams: function() { return exams.slice(); }
};
})();
