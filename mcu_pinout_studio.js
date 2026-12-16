(function() {
const BOARDS = {
ESP32: {
name: "ESP32 DevKit",
logicVolt: 3.3,
adcBits: 12,
safeCurrentMa: 20,
pwmPins: [2, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33],
notes: "ADC1 pinleri (32-39) Wi-Fi açıkken en kararlı analog okumayı verir; 34-39 yalnızca giriş pinidir."
},
"Arduino Uno": {
name: "Arduino Uno R3",
logicVolt: 5.0,
adcBits: 10,
safeCurrentMa: 20,
pwmPins: [3, 5, 6, 9, 10, 11],
notes: "0 ve 1 numaralı pinler USB/Seri haberleşme hattıdır; yükleme sırasında boş veya dikkatli kullanılmalıdır."
},
"Arduino Nano": {
name: "Arduino Nano",
logicVolt: 5.0,
adcBits: 10,
safeCurrentMa: 20,
pwmPins: [3, 5, 6, 9, 10, 11],
notes: "A6 ve A7 pinleri yalnızca analog okuma içindir, dijital çıkış olarak kullanılamaz."
},
"Deneyap Kart": {
name: "Deneyap Kart",
logicVolt: 3.3,
adcBits: 12,
safeCurrentMa: 15,
pwmPins: ["PWM0", "PWM1", "PWM2", "PWM3"],
notes: "3.3V çalışma gerilimine sadık kalın; 5V sensör hatlarında gerilim düşürücü kullanın."
}
};

function getBoardProfile(boardKey) {
return BOARDS[boardKey] || BOARDS.ESP32;
}

function summarizeBoard(boardKey) {
const b = getBoardProfile(boardKey);
return b.name + " | Lojik: " + b.logicVolt + "V | ADC: " + b.adcBits + "-bit | PWM: " + b.pwmPins.join(", ") + " | Not: " + b.notes;
}

window.KurtMcuStudio = {
getBoardProfile: getBoardProfile,
summarizeBoard: summarizeBoard
};
})();
