const RANDOM_WORD_API = "https://random-word-api.herokuapp.com/word?number=1&length=5";
const DICTIONARY_API  = "https://api.dictionaryapi.dev/api/v2/entries/en/";

let TARGET = "";
let gameOver = false;
let currentRow = 0;
let currentTile = 0;
let guesses = Array(6).fill("").map(()=>Array(5).fill(""));

const board      = document.getElementById("board");
const messageEl  = document.getElementById("message");
const keyboard   = document.getElementById("keyboard");

const themeToggle = document.querySelector(".theme-toggle");
themeToggle.addEventListener("click", () => {
  const isDark = document.body.dataset.theme !== "light";
  document.body.dataset.theme = isDark ? "light" : "dark";
  themeToggle.textContent = isDark ? "🌙" : "☀️";
});

// Fallback small list if API fails
const FALLBACK_WORDS = ["apple","crane","audio","stare","raise","slate","later","adieu","media","piano"];


async function initGame() {
  showMessage("Loading word...", 0);

  try {
    const res = await fetch(RANDOM_WORD_API);
    if (!res.ok) throw new Error("Random word API failed");
    const [word] = await res.json();
    TARGET = word.toUpperCase();
    showMessage("Ready!", 1200);
  } catch (err) {
    console.warn("Random API failed → using fallback", err);
    TARGET = FALLBACK_WORDS[Math.floor(Math.random() * FALLBACK_WORDS.length)].toUpperCase();
    showMessage("Using offline word • Refresh for new", 4000);
  }
}

initGame();

// Create 6×5 board
for (let i = 0; i < 6; i++) {
  for (let j = 0; j < 5; j++) {
    const tile = document.createElement("div");
    tile.className = "tile";
    tile.dataset.row = i;
    tile.dataset.col = j;
    board.appendChild(tile);
  }
}

// Keyboard layout
const layout = [
  "QWERTYUIOP".split(""),
  "ASDFGHJKL".split(""),
  ["Enter", ..."ZXCVBNM".split(""), "←"]
];

layout.forEach(rowKeys => {
  const row = document.createElement("div");
  row.className = "row";
  rowKeys.forEach(k => {
    const btn = document.createElement("button");
    btn.className = "key";
    btn.textContent = k;
    if (k === "Enter" || k === "←") btn.classList.add("wide");
    btn.dataset.key = k === "←" ? "Backspace" : k;
    btn.addEventListener("click", () => handleInput(k === "←" ? "Backspace" : k));
    row.appendChild(btn);
  });
  keyboard.appendChild(row);
});

// Keyboard + physical input
window.addEventListener("keydown", e => {
  if (gameOver) return;
  let key = e.key.toUpperCase();
  if (/^[A-Z]$/.test(key)) handleInput(key);
  else if (e.key === "Enter") handleInput("Enter");
  else if (e.key === "Backspace") handleInput("Backspace");
});

async function handleInput(input) {
  if (gameOver || !TARGET) return;

  if (/^[A-Z]$/.test(input) && currentTile < 5) {
    guesses[currentRow][currentTile] = input;
    updateTile(currentRow, currentTile, input);
    currentTile++;
  }
  else if (input === "Backspace" && currentTile > 0) {
    currentTile--;
    guesses[currentRow][currentTile] = "";
    updateTile(currentRow, currentTile, "");
  }
  else if (input === "Enter" && currentTile === 5) {
    const guess = guesses[currentRow].join("").toLowerCase();

    // Validate via dictionary API
    try {
      const res = await fetch(DICTIONARY_API + guess);
      if (!res.ok) {
        showMessage("Not a word", 1400);
        shakeRow(currentRow);
        return;
      }
    } catch {
      showMessage("Validation error • Allowed", 2000);
    }

    revealRow(currentRow, guess.toUpperCase());
    checkWin(guess.toUpperCase());
    currentRow++;
    currentTile = 0;

    if (currentRow === 6 && guess.toUpperCase() !== TARGET) {
      gameOver = true;
      showMessage(`The word was ${TARGET}`, 0, true);
    }
  }
}

function updateTile(r, c, letter) {
  const tile = board.querySelector(`[data-row="${r}"][data-col="${c}"]`);
  tile.textContent = letter;
  tile.classList.toggle("filled", !!letter);
}

function revealRow(row, guess) {
  const tiles = [...board.querySelectorAll(`[data-row="${row}"]`)];
  let targetLetters = TARGET.split("");

  tiles.forEach((tile, i) => {
    const letter = guess[i];
    let state = "absent";

    if (letter === targetLetters[i]) {
      state = "correct";
      targetLetters[i] = null; // prevent double use
    } else if (targetLetters.includes(letter)) {
      state = "present";
      targetLetters[targetLetters.indexOf(letter)] = null;
    }

    setTimeout(() => {
      tile.classList.add(state);
      updateKey(letter, state);
    }, i * 180 + 80);
  });
}

function updateKey(letter, state) {
  const key = keyboard.querySelector(`[data-key="${letter}"]`);
  if (!key) return;
  if (key.classList.contains("correct")) return;
  if (key.classList.contains("present") && state === "absent") return;
  key.className = `key ${state}`;
}

function checkWin(guess) {
  if (guess === TARGET) {
    gameOver = true;
    showMessage("Great job! 🎉", 4000, true);
    confetti();
  }
}

function showMessage(txt, ms = 2000, permanent = false) {
  messageEl.textContent = txt;
  messageEl.classList.add("show");
  if (!permanent) setTimeout(() => messageEl.classList.remove("show"), ms);
}

function shakeRow(row) {
  const tiles = board.querySelectorAll(`[data-row="${row}"]`);
  tiles.forEach(t => {
    t.animate([
      { transform: "translateX(0)" },
      { transform: "translateX(-6px)" },
      { transform: "translateX(6px)" },
      { transform: "translateX(-6px)" },
      { transform: "translateX(0)" }
    ], { duration: 360 });
  });
}

function confetti() {
  for (let i = 0; i < 90; i++) {
    const c = document.createElement("div");
    c.style.cssText = `
      position:fixed;pointer-events:none;width:10px;height:10px;border-radius:50%;
      background:hsl(${Math.random()*360},90%,60%);
      left:${Math.random()*100}vw;top:-15px;
      animation:conf-fall ${2+Math.random()*3}s linear forwards;
    `;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 5000);
  }
}

document.head.insertAdjacentHTML("beforeend", `<style>
  @keyframes conf-fall { to { transform: translateY(110vh) rotate(${Math.random()*600-300}deg); opacity:0; } }
</style>`);