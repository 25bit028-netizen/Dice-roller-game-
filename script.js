// Pip positions mapped onto a 3x3 CSS grid for each face (1–6)
const PIP_MAP = {
  1: ["pos-mc"],
  2: ["pos-tr", "pos-bl"],
  3: ["pos-tr", "pos-mc", "pos-bl"],
  4: ["pos-tl", "pos-tr", "pos-bl", "pos-br"],
  5: ["pos-tl", "pos-tr", "pos-mc", "pos-bl", "pos-br"],
  6: ["pos-tl", "pos-tr", "pos-ml", "pos-mr", "pos-bl", "pos-br"],
};

// Base cube rotation angles to bring each face toward the viewer
const FACE_ANGLES = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: -90 },
  3: { x: -90, y: 0 },
  4: { x: 90, y: 0 },
  5: { x: 0, y: 90 },
  6: { x: 0, y: 180 },
};

const state = {
  mode: "solo", // "solo" | "versus"
  diceCount: 2,
  isRolling: false,
  soundEnabled: true,
  soloRolls: 0,
  soloHigh: 0,
  p1Score: 0,
  p2Score: 0,
  draws: 0,
  rounds: 0,
  history: [],
};

// DOM references
const modeSoloBtn = document.getElementById("modeSolo");
const modeVersusBtn = document.getElementById("modeVersus");
const diceCountWrap = document.getElementById("diceCountWrap");
const countBtns = document.querySelectorAll(".count-btn");
const soloArena = document.getElementById("soloArena");
const versusArena = document.getElementById("versusArena");
const soloDiceRow = document.getElementById("soloDiceRow");
const p1DiceSlot = document.getElementById("p1DiceSlot");
const p2DiceSlot = document.getElementById("p2DiceSlot");
const p1Slot = document.getElementById("p1Slot");
const p2Slot = document.getElementById("p2Slot");
const statusBanner = document.getElementById("statusBanner");
const rollBtn = document.getElementById("rollBtn");
const resetBtn = document.getElementById("resetBtn");
const soundToggle = document.getElementById("soundToggle");
const soundIcon = document.getElementById("soundIcon");

const soloStats = document.getElementById("soloStats");
const versusStats = document.getElementById("versusStats");
const statTotal = document.getElementById("statTotal");
const statRolls = document.getElementById("statRolls");
const statHigh = document.getElementById("statHigh");
const p1ScoreEl = document.getElementById("p1Score");
const p2ScoreEl = document.getElementById("p2Score");
const statRounds = document.getElementById("statRounds");
const statDraws = document.getElementById("statDraws");
const statLeader = document.getElementById("statLeader");
const historyList = document.getElementById("historyList");

let audioCtx = null;

function playDiceSound() {
  if (!state.soundEnabled) return;
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    const now = audioCtx.currentTime;
    const taps = [0, 0.08, 0.17, 0.27, 0.39, 0.54];
    taps.forEach((offset, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      const baseFreq = 260 + Math.random() * 140;
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(95, now + offset + 0.045);

      const volume = Math.max(0.03, 0.12 - idx * 0.015);
      gain.gain.setValueAtTime(volume, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.06);
    });
  } catch {
    // Ignore audio errors on restricted browsers
  }
}

function createDieElement(initialValue = 1) {
  const scene = document.createElement("div");
  scene.className = "die-scene";
  scene.dataset.spinsX = "0";
  scene.dataset.spinsY = "0";

  const shadow = document.createElement("div");
  shadow.className = "die-shadow";

  const cube = document.createElement("div");
  cube.className = "die-cube";

  for (let face = 1; face <= 6; face++) {
    const faceEl = document.createElement("div");
    faceEl.className = `die-face face-${face}`;
    PIP_MAP[face].forEach((posClass) => {
      const pip = document.createElement("span");
      pip.className = `pip ${posClass}`;
      faceEl.appendChild(pip);
    });
    cube.appendChild(faceEl);
  }

  const base = FACE_ANGLES[initialValue];
  cube.style.transform = `rotateX(${base.x}deg) rotateY(${base.y}deg)`;

  scene.appendChild(shadow);
  scene.appendChild(cube);
  return scene;
}

function spinDieTo(scene, value) {
  const cube = scene.querySelector(".die-cube");
  const prevX = Number(scene.dataset.spinsX) || 0;
  const prevY = Number(scene.dataset.spinsY) || 0;

  const nextX = prevX + (2 + Math.floor(Math.random() * 2)) * 360;
  const nextY = prevY + (2 + Math.floor(Math.random() * 2)) * 360;

  scene.dataset.spinsX = String(nextX);
  scene.dataset.spinsY = String(nextY);
  scene.classList.add("rolling");

  const target = FACE_ANGLES[value];
  cube.style.transform = `rotateX(${nextX + target.x}deg) rotateY(${nextY + target.y}deg)`;
  scene.setAttribute("aria-label", `Die showing ${value}`);

  setTimeout(() => {
    scene.classList.remove("rolling");
  }, 720);
}

function randomDieValue() {
  return Math.floor(Math.random() * 6) + 1;
}

function renderArena() {
  if (state.mode === "solo") {
    soloArena.classList.remove("hidden");
    versusArena.classList.add("hidden");
    diceCountWrap.classList.remove("hidden");
    soloStats.classList.remove("hidden");
    versusStats.classList.add("hidden");

    soloDiceRow.innerHTML = "";
    for (let i = 0; i < state.diceCount; i++) {
      soloDiceRow.appendChild(createDieElement((i % 6) + 1));
    }
    setStatus("Ready to roll!");
  } else {
    soloArena.classList.add("hidden");
    versusArena.classList.remove("hidden");
    diceCountWrap.classList.add("hidden");
    soloStats.classList.add("hidden");
    versusStats.classList.remove("hidden");

    p1DiceSlot.innerHTML = "";
    p2DiceSlot.innerHTML = "";
    p1DiceSlot.appendChild(createDieElement(1));
    p2DiceSlot.appendChild(createDieElement(6));
    p1Slot.classList.remove("winner");
    p2Slot.classList.remove("winner");
    setStatus("Player 1 vs Player 2 — Roll!");
  }
}

function setStatus(text, tone = "") {
  statusBanner.textContent = text;
  statusBanner.className = tone ? `status-banner ${tone}` : "status-banner";
}

function addHistoryEntry(label) {
  state.history.unshift(label);
  if (state.history.length > 8) state.history.pop();
  renderHistory();
}

function renderHistory() {
  historyList.innerHTML = "";
  if (state.history.length === 0) {
    const empty = document.createElement("span");
    empty.className = "history-empty";
    empty.textContent = "No rolls yet";
    historyList.appendChild(empty);
    return;
  }
  state.history.forEach((entry) => {
    const chip = document.createElement("span");
    chip.className = "history-chip";
    chip.textContent = entry;
    historyList.appendChild(chip);
  });
}

function updateStatsUI() {
  statRolls.textContent = String(state.soloRolls);
  statHigh.textContent = state.soloHigh > 0 ? String(state.soloHigh) : "—";
  if (state.soloRolls === 0) statTotal.textContent = "—";

  p1ScoreEl.textContent = String(state.p1Score);
  p2ScoreEl.textContent = String(state.p2Score);
  statRounds.textContent = String(state.rounds);
  statDraws.textContent = String(state.draws);

  if (state.p1Score > state.p2Score) {
    statLeader.textContent = "P1";
  } else if (state.p2Score > state.p1Score) {
    statLeader.textContent = "P2";
  } else {
    statLeader.textContent = "Tie";
  }
}

function rollDice() {
  if (state.isRolling) return;
  state.isRolling = true;
  rollBtn.disabled = true;
  p1Slot.classList.remove("winner");
  p2Slot.classList.remove("winner");
  setStatus("Rolling...");
  playDiceSound();

  if (state.mode === "solo") {
    const dice = Array.from(soloDiceRow.querySelectorAll(".die-scene"));
    const results = dice.map((die) => {
      const val = randomDieValue();
      spinDieTo(die, val);
      return val;
    });

    setTimeout(() => {
      const total = results.reduce((sum, n) => sum + n, 0);
      state.soloRolls += 1;
      if (total > state.soloHigh) state.soloHigh = total;
      statTotal.textContent = String(total);

      if (results.length === 1) {
        setStatus(`You rolled a ${total}!`, total === 6 ? "win" : "");
        addHistoryEntry(`${total}`);
      } else {
        setStatus(
          `Total: ${total} (${results.join(" + ")})`,
          total === results.length * 6 ? "win" : ""
        );
        addHistoryEntry(`${results.join("+")}=${total}`);
      }

      updateStatsUI();
      state.isRolling = false;
      rollBtn.disabled = false;
    }, 740);
  } else {
    const p1Val = randomDieValue();
    const p2Val = randomDieValue();
    spinDieTo(p1DiceSlot.querySelector(".die-scene"), p1Val);
    spinDieTo(p2DiceSlot.querySelector(".die-scene"), p2Val);

    setTimeout(() => {
      state.rounds += 1;
      if (p1Val > p2Val) {
        state.p1Score += 1;
        p1Slot.classList.add("winner");
        setStatus(`Player 1 wins (${p1Val} vs ${p2Val})!`, "win");
        addHistoryEntry(`P1 ${p1Val}-${p2Val}`);
      } else if (p2Val > p1Val) {
        state.p2Score += 1;
        p2Slot.classList.add("winner");
        setStatus(`Player 2 wins (${p2Val} vs ${p1Val})!`, "win");
        addHistoryEntry(`P2 ${p2Val}-${p1Val}`);
      } else {
        state.draws += 1;
        setStatus(`It's a draw (${p1Val} vs ${p2Val})!`, "draw");
        addHistoryEntry(`Tie ${p1Val}-${p2Val}`);
      }

      updateStatsUI();
      state.isRolling = false;
      rollBtn.disabled = false;
    }, 740);
  }
}

function resetGame() {
  state.soloRolls = 0;
  state.soloHigh = 0;
  state.p1Score = 0;
  state.p2Score = 0;
  state.draws = 0;
  state.rounds = 0;
  state.history = [];
  p1Slot.classList.remove("winner");
  p2Slot.classList.remove("winner");
  updateStatsUI();
  renderHistory();
  setStatus(state.mode === "solo" ? "Ready to roll!" : "Scores reset — Roll!");
}

modeSoloBtn.addEventListener("click", () => {
  if (state.mode === "solo" || state.isRolling) return;
  state.mode = "solo";
  modeSoloBtn.classList.add("active");
  modeSoloBtn.setAttribute("aria-selected", "true");
  modeVersusBtn.classList.remove("active");
  modeVersusBtn.setAttribute("aria-selected", "false");
  state.history = [];
  renderHistory();
  renderArena();
});

modeVersusBtn.addEventListener("click", () => {
  if (state.mode === "versus" || state.isRolling) return;
  state.mode = "versus";
  modeVersusBtn.classList.add("active");
  modeVersusBtn.setAttribute("aria-selected", "true");
  modeSoloBtn.classList.remove("active");
  modeSoloBtn.setAttribute("aria-selected", "false");
  state.history = [];
  renderHistory();
  renderArena();
});

countBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (state.isRolling) return;
    const count = Number(btn.dataset.count);
    if (count === state.diceCount) return;
    state.diceCount = count;
    countBtns.forEach((b) => {
      const isActive = b === btn;
      b.classList.toggle("active", isActive);
      b.setAttribute("aria-pressed", String(isActive));
    });
    renderArena();
  });
});

rollBtn.addEventListener("click", rollDice);
resetBtn.addEventListener("click", resetGame);

soundToggle.addEventListener("click", () => {
  state.soundEnabled = !state.soundEnabled;
  soundIcon.textContent = state.soundEnabled ? "🔊" : "🔇";
  soundToggle.setAttribute("aria-label", state.soundEnabled ? "Mute sound" : "Unmute sound");
});

document.addEventListener("keydown", (event) => {
  if (event.code === "Space" && event.target.tagName !== "BUTTON") {
    event.preventDefault();
    rollDice();
  }
});

// Initialize
renderArena();
updateStatsUI();