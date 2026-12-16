(function() {
const DECK_KEY = "kurt_flashcard_deck_v1";
let cards = loadCards();

function loadCards() {
try {
const raw = localStorage.getItem(DECK_KEY);
const parsed = raw ? JSON.parse(raw) : [];
return Array.isArray(parsed) ? parsed : [];
} catch (err) {
return [];
}
}

function saveCards() {
try {
localStorage.setItem(DECK_KEY, JSON.stringify(cards.slice(-150)));
} catch (err) {
}
}

function addCard(frontText, backText) {
const f = String(frontText || "").trim();
const b = String(backText || "").trim();
if (!f || !b) {
return null;
}
const item = { front: f, back: b, reviews: 0 };
cards.push(item);
saveCards();
return item;
}

function pickRandomCard() {
if (cards.length === 0) {
return null;
}
const idx = Math.floor(Math.random() * cards.length);
cards[idx].reviews += 1;
saveCards();
return cards[idx];
}

window.KurtFlashcards = {
addCard: addCard,
pickRandomCard: pickRandomCard,
getCards: function() { return cards.slice(); }
};
})();
