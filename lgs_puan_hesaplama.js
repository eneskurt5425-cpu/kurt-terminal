(function() {
const LGS_SUBJECTS = [
{ key: "turkce", label: "Türkçe", maxQ: 20, weight: 4.18 },
{ key: "matematik", label: "Matematik", maxQ: 20, weight: 4.98 },
{ key: "fen", label: "Fen Bilimleri", maxQ: 20, weight: 3.83 },
{ key: "inkilap", label: "T.C. İnkılap Tarihi ve Atatürkçülük", maxQ: 10, weight: 1.68 },
{ key: "din", label: "Din Kültürü ve Ahlak Bilgisi", maxQ: 10, weight: 1.93 },
{ key: "ingilizce", label: "Yabancı Dil", maxQ: 10, weight: 1.62 }
];

function sanitizeCount(val, maxVal) {
const n = Math.floor(Number(val) || 0);
if (!Number.isFinite(n) || n < 0) {
return 0;
}
if (typeof maxVal === "number" && maxVal > 0 && n > maxVal) {
return maxVal;
}
return n;
}

function calcSubjectNet(correct, wrong, maxQ) {
const c = sanitizeCount(correct, maxQ);
const maxW = Math.max(0, maxQ - c);
const w = sanitizeCount(wrong, maxW);
const net = c - w / 3;
const blank = Math.max(0, maxQ - c - w);
return {
correct: c,
wrong: w,
blank: blank,
net: Number(net.toFixed(2))
};
}

function calculateLgsScore(inputMap) {
try {
const src = inputMap && typeof inputMap === "object" ? inputMap : {};
let totalNet = 0;
let weightedSum = 0;
const breakdown = [];

LGS_SUBJECTS.forEach(function(subj) {
const rawSubj = src[subj.key] || {};
const stat = calcSubjectNet(rawSubj.correct, rawSubj.wrong, subj.maxQ);
const contrib = stat.net * subj.weight;
totalNet += stat.net;
weightedSum += contrib;
breakdown.push({
key: subj.key,
label: subj.label,
correct: stat.correct,
wrong: stat.wrong,
blank: stat.blank,
net: stat.net,
weight: subj.weight,
contribution: Number(contrib.toFixed(2))
});
});

const rawScore = 187.81 + weightedSum;
const clampedScore = Math.max(100, Math.min(500, Number(rawScore.toFixed(2))));

return {
totalNet: Number(totalNet.toFixed(2)),
estimatedScore: clampedScore,
breakdown: breakdown
};
} catch (err) {
return {
totalNet: 0,
estimatedScore: 187.81,
breakdown: []
};
}
}

function formatReport(result) {
const r = result || calculateLgsScore({});
const lines = [
"LGS Tahmini Puan Analizi",
"Toplam Net: " + r.totalNet + " | Tahmini Puan (500 üzerinden): " + r.estimatedScore
];
r.breakdown.forEach(function(item) {
lines.push(
"- " + item.label + ": " + item.correct + "D / " + item.wrong + "Y / " + item.blank + "B => " + item.net + " Net (Katkı: " + item.contribution + ")"
);
});
return lines.join("\n");
}

window.KurtLgsScore = {
subjects: LGS_SUBJECTS.slice(),
calcSubjectNet: calcSubjectNet,
calculateLgsScore: calculateLgsScore,
formatReport: formatReport
};
})();
