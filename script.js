// --- Einstellungen ---
const GRID_SIZE = 10;     // 10x10 Kästchen
const CELL_SIZE = 60;     // Größe eines Kästchens in Pixeln

// --- Spielfeld vorbereiten ---
const canvas = document.getElementById("spielfeld");
const ctx = canvas.getContext("2d");

canvas.width = GRID_SIZE * CELL_SIZE;
canvas.height = GRID_SIZE * CELL_SIZE;

// lebendig = true (schwarz), tot = false (weiß)
let zellen = [];
for (let zeile = 0; zeile < GRID_SIZE; zeile++) {
  zellen.push(new Array(GRID_SIZE).fill(false));
}

// --- Generationen-Zähler ---
let generation = 0;
const counterAnzeige = document.getElementById("counter");

function counterAktualisieren() {
  counterAnzeige.textContent = "Generation: " + generation;
}

// --- Zeichnen ---
function zeichnen() {
  // Kästchen füllen
  for (let zeile = 0; zeile < GRID_SIZE; zeile++) {
    for (let spalte = 0; spalte < GRID_SIZE; spalte++) {
      ctx.fillStyle = zellen[zeile][spalte] ? "black" : "white";
      ctx.fillRect(spalte * CELL_SIZE, zeile * CELL_SIZE, CELL_SIZE, CELL_SIZE);
    }
  }

  // Gitterlinien
  ctx.strokeStyle = "#999";
  ctx.lineWidth = 1;
  for (let i = 0; i <= GRID_SIZE; i++) {
    // senkrechte Linie
    ctx.beginPath();
    ctx.moveTo(i * CELL_SIZE, 0);
    ctx.lineTo(i * CELL_SIZE, canvas.height);
    ctx.stroke();

    // waagerechte Linie
    ctx.beginPath();
    ctx.moveTo(0, i * CELL_SIZE);
    ctx.lineTo(canvas.width, i * CELL_SIZE);
    ctx.stroke();
  }
}

// --- Klick auf ein Kästchen ---
canvas.addEventListener("click", (event) => {
  // Mausposition relativ zum Canvas berechnen
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  // Von Pixeln in Zeile und Spalte umrechnen
  const spalte = Math.floor(x / CELL_SIZE);
  const zeile = Math.floor(y / CELL_SIZE);

  if (zeile < 0 || zeile >= GRID_SIZE || spalte < 0 || spalte >= GRID_SIZE) {
    return;
  }

  // Zelle umschalten: lebendig <-> tot
  zellen[zeile][spalte] = !zellen[zeile][spalte];

  zeichnen();
});

// --- Die 4 Regeln von Conway ---

// Hier merken wir uns die letzten Generationen für den Zurück-Button
const verlauf = [];

// Zählt die lebendigen Nachbarn einer Zelle (maximal 8 Stück).
// Zellen außerhalb des Spielfelds zählen nicht mit.
function nachbarnZaehlen(zeile, spalte) {
  let anzahl = 0;

  for (let dz = -1; dz <= 1; dz++) {
    for (let ds = -1; ds <= 1; ds++) {
      if (dz === 0 && ds === 0) {
        continue; // die Zelle selbst zählt nicht als Nachbar
      }

      const z = zeile + dz;
      const s = spalte + ds;

      if (z >= 0 && z < GRID_SIZE && s >= 0 && s < GRID_SIZE) {
        if (zellen[z][s]) {
          anzahl++;
        }
      }
    }
  }

  return anzahl;
}

// Berechnet eine neue Generation nach den 4 Regeln
function naechsteGeneration() {
  // Alten Zustand für den Zurück-Button speichern.
  // Nur die letzten 500 Generationen behalten, damit der Speicher nicht überläuft.
  verlauf.push(zellen.map((zeile) => [...zeile]));
  if (verlauf.length > 500) {
    verlauf.shift();
  }

  const neu = [];
  for (let zeile = 0; zeile < GRID_SIZE; zeile++) {
    neu.push(new Array(GRID_SIZE).fill(false));
  }

  for (let zeile = 0; zeile < GRID_SIZE; zeile++) {
    for (let spalte = 0; spalte < GRID_SIZE; spalte++) {
      const nachbarn = nachbarnZaehlen(zeile, spalte);
      const lebendig = zellen[zeile][spalte];

      if (lebendig) {
        // Regel 1: 2 oder 3 Nachbarn -> lebt weiter
        // Regel 2 + 3: weniger als 2 oder mehr als 3 -> stirbt
        neu[zeile][spalte] = nachbarn === 2 || nachbarn === 3;
      } else {
        // Regel 4: genau 3 Nachbarn -> wird geboren
        neu[zeile][spalte] = nachbarn === 3;
      }
    }
  }

  // Die neue Generation ersetzt die alte
  zellen = neu;
  generation++;
  counterAktualisieren();
  zeichnen();
}

document.getElementById("weiter").addEventListener("click", naechsteGeneration);

// --- Zurück-Button: eine Generation zurück ---
document.getElementById("zurueck").addEventListener("click", () => {
  if (verlauf.length === 0) {
    return; // es gibt noch kein altes Bild
  }

  zellen = verlauf.pop();
  generation = Math.max(0, generation - 1);
  counterAktualisieren();
  zeichnen();
});

// --- Löschen-Button: Feld leeren und neu anfangen ---
document.getElementById("loeschen").addEventListener("click", () => {
  pausieren();

  for (let zeile = 0; zeile < GRID_SIZE; zeile++) {
    zellen[zeile].fill(false);
  }

  verlauf.length = 0;
  generation = 0;
  counterAktualisieren();
  zeichnen();
});

// --- Start / Pause ---
const startButton = document.getElementById("start");
const speedInput = document.getElementById("speed");
let laeuft = false;
let timer = null;

// Liest die Geschwindigkeit aus dem Feld und hält sie im erlaubten Bereich (1 bis 1.000.000).
function geschwindigkeit() {
  let speed = Number(speedInput.value);

  if (!Number.isFinite(speed) || speed < 1) {
    speed = 1;
  }
  if (speed > 1000000) {
    speed = 1000000;
  }

  return speed;
}

function starten() {
  laeuft = true;
  clearInterval(timer); // falls schon ein Timer läuft: erst den alten stoppen

  const speed = geschwindigkeit();
  speedInput.value = speed;

  // Speed = Generationen pro Sekunde -> daraus die Pause in Millisekunden berechnen
  timer = setInterval(naechsteGeneration, 1000 / speed);
  startButton.textContent = "Pause ⏸";
}

function pausieren() {
  laeuft = false;
  clearInterval(timer);
  timer = null;
  startButton.textContent = "Start ▶";
}

startButton.addEventListener("click", () => {
  if (laeuft) {
    pausieren();
  } else {
    starten();
  }
});

// Wenn die Geschwindigkeit geändert wird und das Spiel läuft, starten wir den Timer neu.
speedInput.addEventListener("change", () => {
  speedInput.value = geschwindigkeit();

  if (laeuft) {
    starten();
  }
});

zeichnen();
