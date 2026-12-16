(function() {
const MCU_SPECS = {
ESP32: { logicV: 3.3, maxPinMa: 40, notes: "3.3V lojik seviye; 5V sensör çıkışlarında gerilim bölücü veya seviye dönüştürücü kullanın." },
"Arduino Uno": { logicV: 5.0, maxPinMa: 40, notes: "5V lojik seviye; pin başına önerilen güvenli sürekli akım 20-40 mA bandındadır." },
"Arduino Nano": { logicV: 5.0, maxPinMa: 40, notes: "5V lojik seviye; motor/röle bobinlerini doğrudan pin yerine sürücü veya transistör ile sürün." },
"Deneyap Kart": { logicV: 3.3, maxPinMa: 20, notes: "3.3V lojik seviye; yüksek akım çeken yükleri harici besleme ve ortak GND ile bağlayın." }
};

function parsePos(val) {
const num = Number(String(val || "").replace(",", "."));
return Number.isFinite(num) && num >= 0 ? num : null;
}

function calculateDivider(vin, r1, r2) {
if (vin === null || r1 === null || r2 === null) {
return null;
}
const sumR = r1 + r2;
if (sumR <= 0) {
return null;
}
const vout = vin * (r2 / sumR);
const currentMa = (vin / sumR) * 1000;
const powerMw = vin * (vin / sumR) * 1000;
return {
vout: Number(vout.toFixed(3)),
totalR: Number(sumR.toFixed(2)),
currentMa: Number(currentMa.toFixed(2)),
powerMw: Number(powerMw.toFixed(2))
};
}

function calculatePwm(vin, dutyPct) {
if (vin === null || dutyPct === null) {
return null;
}
const clamped = Math.max(0, Math.min(100, dutyPct));
const avgV = vin * (clamped / 100);
return {
duty: clamped,
avgVoltage: Number(avgV.toFixed(3))
};
}

function buildCircuitReport() {
const vinEl = document.getElementById("circ-vin-input");
const r1El = document.getElementById("circ-r1-input");
const r2El = document.getElementById("circ-r2-input");
const dutyEl = document.getElementById("circ-duty-input");
const mcuEl = document.getElementById("circ-mcu-select");
const sensEl = document.getElementById("circ-sensor-input");
const outEl = document.getElementById("circ-output-box");

const vin = parsePos(vinEl ? vinEl.value : "");
const r1 = parsePos(r1El ? r1El.value : "");
const r2 = parsePos(r2El ? r2El.value : "");
const duty = parsePos(dutyEl ? dutyEl.value : "");
const mcuName = mcuEl ? mcuEl.value : "ESP32";
const sensorName = (sensEl ? sensEl.value : "").trim() || "Genel Modül";
const mcuSpec = MCU_SPECS[mcuName] || MCU_SPECS.ESP32;

const lines = [];
lines.push("Kart: " + mcuName + " (" + mcuSpec.logicV + "V) | Modül: " + sensorName);

const div = calculateDivider(vin, r1, r2);
if (div) {
lines.push("Gerilim Bölücü Vout: " + div.vout + "V | Toplam R: " + div.totalR + " Ohm | Dal Akımı: " + div.currentMa + " mA | Güç: " + div.powerMw + " mW");
if (div.vout > mcuSpec.logicV + 0.25) {
lines.push("Uyarı: Vout (" + div.vout + "V), " + mcuName + " lojik sınırını (" + mcuSpec.logicV + "V) aşıyor.");
}
} else {
lines.push("Gerilim Bölücü: Vin, R1 ve R2 değerlerini girerek Vout hesaplayabilirsiniz.");
}

const pwm = calculatePwm(vin, duty);
if (pwm) {
lines.push("PWM Ortalama Gerilim (%" + pwm.duty + "): " + pwm.avgVoltage + "V");
}

lines.push("Not: " + mcuSpec.notes);
const report = lines.join("\n");

if (outEl) {
outEl.textContent = report;
}
if (typeof window.KurtAppendMsg === "function") {
window.KurtAppendMsg("kurt", report);
}
return report;
}

function checkLogicCompatibility() {
const mcuEl = document.getElementById("circ-mcu-select");
const sensEl = document.getElementById("circ-sensor-input");
const outEl = document.getElementById("circ-output-box");
const mcuName = mcuEl ? mcuEl.value : "ESP32";
const sensorText = ((sensEl ? sensEl.value : "") || "").toLowerCase();
const spec = MCU_SPECS[mcuName] || MCU_SPECS.ESP32;

const checks = [
"1. Ortak GND (Toprak) hattının kart ile modül/güç kaynağı arasında bağlı olduğunu doğrulayın.",
"2. Lojik seviye (" + spec.logicV + "V) ile modül sinyal hattının uyumlu olduğunu kontrol edin."
];

if (sensorText.includes("motor") || sensorText.includes("l298") || sensorText.includes("step") || sensorText.includes("röle")) {
checks.push("3. Motor/sürücü yükü için ayrı güç hattı kullanın ve GND hattını birleştirin.");
} else if (sensorText.includes("ld2410") || sensorText.includes("radar") || sensorText.includes("mesafe") || sensorText.includes("sensör")) {
checks.push("3. Sensör besleme dalgalanmasını azaltmak için besleme hattına yakın kararlı bağlantı kurun.");
} else {
checks.push("3. Pin numarasının kart şemasında giriş/çıkış ve ADC/PWM uygunluğunu kontrol edin.");
}

const msg = mcuName + " Uyum Kontrolü:\n" + checks.join("\n");
if (outEl) {
outEl.textContent = msg;
}
return msg;
}

function getSummary() {
const mcuEl = document.getElementById("circ-mcu-select");
return "Devre Kart=" + (mcuEl ? mcuEl.value : "ESP32");
}

document.addEventListener("DOMContentLoaded", function() {
const calcBtn = document.getElementById("circ-calc-btn");
const checkBtn = document.getElementById("circ-check-btn");
if (calcBtn) {
calcBtn.addEventListener("click", buildCircuitReport);
}
if (checkBtn) {
checkBtn.addEventListener("click", checkLogicCompatibility);
}
});

window.KurtCircuits = {
buildCircuitReport: buildCircuitReport,
checkLogicCompatibility: checkLogicCompatibility,
calculateDivider: calculateDivider,
getSummary: getSummary
};
})();
