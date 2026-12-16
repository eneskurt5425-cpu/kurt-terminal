(function() {
function modPow(base, exp, mod) {
let b = BigInt(base);
let e = BigInt(exp);
let m = BigInt(mod);
if (m <= 0n) {
return null;
}
let res = 1n;
b = b % m;
while (e > 0n) {
if ((e & 1n) === 1n) {
res = (res * b) % m;
}
e = e >> 1n;
b = (b * b) % m;
}
return Number(res);
}

function gcdInt(a, b) {
let x = Math.abs(Math.floor(Number(a) || 0));
let y = Math.abs(Math.floor(Number(b) || 0));
while (y !== 0) {
const t = y;
y = x % y;
x = t;
}
return x;
}

function lcmInt(a, b) {
const g = gcdInt(a, b);
if (!g) {
return 0;
}
return Math.abs(Math.floor(Number(a) || 0) * Math.floor(Number(b) || 0)) / g;
}

function combInt(n, r) {
const nn = Math.floor(Number(n));
const rr = Math.floor(Number(r));
if (nn < 0 || rr < 0 || rr > nn) {
return 0;
}
const k = Math.min(rr, nn - rr);
let num = 1;
let den = 1;
for (let i = 1; i <= k; i += 1) {
num *= (nn - k + i);
den *= i;
}
return Math.round(num / den);
}

function analyzeOlympiadPrompt(query) {
const q = String(query || "").trim();
const low = q.toLowerCase();
const nums = (q.match(/-?\d+/g) || []).map(Number).filter(Number.isFinite);
if (nums.length >= 2 && (low.includes("ebob") || low.includes("ekok") || low.includes("kalan") || low.includes("mod") || low.includes("kombinasyon"))) {
const a = nums[0];
const b = nums[1];
const c = nums[2] || 7;
return {
gcd: gcdInt(a, b),
lcm: lcmInt(a, b),
comb: a >= 0 && b >= 0 && a >= b ? combInt(a, b) : null,
modPower: a >= 0 && b >= 0 && c > 0 ? modPow(a, b, c) : null
};
}
return null;
}

window.KurtMathOlympiadPro = {
modPow: modPow,
gcdInt: gcdInt,
lcmInt: lcmInt,
combInt: combInt,
analyzeOlympiadPrompt: analyzeOlympiadPrompt
};
})();
