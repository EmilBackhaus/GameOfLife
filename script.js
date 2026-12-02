// --- Einstellungen ---
const SPIELFELD_BREITE = 600; // Das Spielfeld bleibt immer etwa 600 Pixel breit
let GRID_SIZE = 10;           // Anzahl Kästchen pro Seite (wird vom Regler gesetzt)
let cellSize = 60;            // Größe eines Kästchens in Pixeln (wird berechnet)

// Farbverlauf für das Alter: jung = hell, alt = dunkel.
// Blau läuft von Hellblau nach Dunkelblau, Rot von Hellrot nach Dunkelrot.
const FARBE_BLAU_HELL = [147, 197, 253];
const FARBE_BLAU_DUNKEL = [30, 58, 138];
const FARBE_ROT_HELL = [252, 165, 165];
const FARBE_ROT_DUNKEL = [127, 29, 29];
const MAX_ALTER = 50; // ab diesem Alter ist eine Zelle komplett dunkel

// Welche Spezies wird gesetzt? 1 = blau, -1 = rot
let aktiveSpezies = 1;

// --- Spielfeld vorbereiten ---
const canvas = document.getElementById("spielfeld");
const ctx = canvas.getContext("2d");

// In zellen steht das Alter jeder Zelle:
// 0 = tot, 1 = gerade geboren, 2 = zwei Generationen alt, usw.
let zellen = [];

function feldAufbauen() {
  // Kästchen so groß machen, dass das Feld in etwa SPIELFELD_BREITE Pixel passt
  cellSize = Math.floor(SPIELFELD_BREITE / GRID_SIZE);

  canvas.width = cellSize * GRID_SIZE;
  canvas.height = cellSize * GRID_SIZE;

  zellen = [];
  for (let zeile = 0; zeile < GRID_SIZE; zeile++) {
    zellen.push(new Array(GRID_SIZE).fill(0));
  }

  mausUeber = null;
}

// --- Generationen-Zähler ---
let generation = 0;
const counterAnzeige = document.getElementById("counter");

function counterAktualisieren() {
  counterAnzeige.textContent = "Generation: " + generation;
}

// --- Zeichnen ---
// Rechnet aus, welche Farbe eine Zelle mit diesem Alter hat (hell -> dunkel).
function zellFarbe(alter, rot) {
  const hell = rot ? FARBE_ROT_HELL : FARBE_BLAU_HELL;
  const dunkel = rot ? FARBE_ROT_DUNKEL : FARBE_BLAU_DUNKEL;
  const t = Math.min(alter, MAX_ALTER) / MAX_ALTER;

  const r = Math.round(hell[0] + (dunkel[0] - hell[0]) * t);
  const g = Math.round(hell[1] + (dunkel[1] - hell[1]) * t);
  const b = Math.round(hell[2] + (dunkel[2] - hell[2]) * t);

  return `rgb(${r}, ${g}, ${b})`;
}

// Die Zelle, über der die Maus gerade ist (für die Formen-Vorschau)
let mausUeber = null;

function zeichnen() {
  // Kästchen füllen
  for (let zeile = 0; zeile < GRID_SIZE; zeile++) {
    for (let spalte = 0; spalte < GRID_SIZE; spalte++) {
      const wert = zellen[zeile][spalte];

      if (wert === 0) {
        ctx.fillStyle = "white";
      } else {
        ctx.fillStyle = zellFarbe(Math.abs(wert), wert < 0);
      }

      ctx.fillRect(spalte * cellSize, zeile * cellSize, cellSize, cellSize);
    }
  }

  // Gitterlinien
  ctx.strokeStyle = "#999";
  ctx.lineWidth = 1;
  for (let i = 0; i <= GRID_SIZE; i++) {
    // senkrechte Linie
    ctx.beginPath();
    ctx.moveTo(i * cellSize, 0);
    ctx.lineTo(i * cellSize, canvas.height);
    ctx.stroke();

    // waagerechte Linie
    ctx.beginPath();
    ctx.moveTo(0, i * cellSize);
    ctx.lineTo(canvas.width, i * cellSize);
    ctx.stroke();
  }

  vorschauZeichnen();
}

// --- Formen (Muster) ---
// Jede Form ist eine Liste von [zeile, spalte]-Positionen.
// Die 4 Gleiter fliegen in verschiedene Richtungen: Der Pfeil zeigt, wohin.
const MUSTER = [
  { name: "Gleiter ↘", zellen: [[0, 1], [1, 2], [2, 0], [2, 1], [2, 2]] },
  { name: "Gleiter ↙", zellen: [[0, 1], [1, 0], [2, 0], [2, 1], [2, 2]] },
  { name: "Gleiter ↗", zellen: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 1]] },
  { name: "Gleiter ↖", zellen: [[0, 0], [0, 1], [0, 2], [1, 0], [2, 1]] },
  { name: "Blinker", zellen: [[0, 0], [0, 1], [0, 2]] },
  { name: "Block", zellen: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { name: "R-Pentomino", zellen: [[0, 1], [0, 2], [1, 0], [1, 1], [2, 1]] },
  {
    // Die Gosper Glider Gun: 36 x 9 Kaestchen, schiesst alle 30 Generationen
    // einen Gleiter nach unten rechts ab.
    name: "Gosper Glider Gun",
    hinweis: "Braucht ein Feld ab 36 × 9 Kästchen (Feldgröße-Regler hochziehen).",
    zellen: [
      [0, 24],
      [1, 22], [1, 24],
      [2, 12], [2, 13], [2, 20], [2, 21], [2, 34], [2, 35],
      [3, 11], [3, 15], [3, 20], [3, 21], [3, 34], [3, 35],
      [4, 0], [4, 1], [4, 10], [4, 16], [4, 20], [4, 21],
      [5, 0], [5, 1], [5, 10], [5, 14], [5, 16], [5, 17], [5, 22], [5, 24],
      [6, 10], [6, 16], [6, 24],
      [7, 11], [7, 15],
      [8, 12], [8, 13],
    ],
  },
];

let aktivesMuster = null; // die gerade ausgewählte Form (oder null)

// Breite und Höhe einer Form in Kästchen
function musterGroesse(muster) {
  const maxZeile = Math.max(...muster.zellen.map(([zeile]) => zeile));
  const maxSpalte = Math.max(...muster.zellen.map(([, spalte]) => spalte));

  return { hoehe: maxZeile + 1, breite: maxSpalte + 1 };
}

// Zeichnet eine kleine Vorschau der Form für die Kachel links.
// Große Formen (z. B. die Gosper Glider Gun) werden automatisch kleiner
// gezeichnet, damit die Kachel nicht aus dem Kasten herauswächst.
function musterVorschau(vorschauCanvas, muster) {
  const maxKachel = 12;   // normale Kästchengröße in der Vorschau
  const maxBreite = 132;  // so breit darf die Vorschau höchstens werden
  const rand = 2;

  const { hoehe, breite } = musterGroesse(muster);
  const kachel = Math.max(2, Math.min(maxKachel, Math.floor(maxBreite / breite)));

  vorschauCanvas.width = breite * kachel + rand * 2;
  vorschauCanvas.height = hoehe * kachel + rand * 2;

  const vorschauCtx = vorschauCanvas.getContext("2d");
  vorschauCtx.fillStyle = zellFarbe(1, false);

  for (const [zeile, spalte] of muster.zellen) {
    vorschauCtx.fillRect(
      rand + spalte * kachel,
      rand + zeile * kachel,
      Math.max(1, kachel - 1),
      Math.max(1, kachel - 1)
    );
  }
}

// Baut die Kacheln links neben dem Spielfeld auf
const musterListe = document.getElementById("muster-liste");

function aktiveKachelMarkieren() {
  const kacheln = musterListe.querySelectorAll(".muster");

  kacheln.forEach((kachel, index) => {
    kachel.classList.toggle("aktiv", MUSTER[index] === aktivesMuster);
  });

  canvas.classList.toggle("muster-aktiv", aktivesMuster !== null);
}

MUSTER.forEach((muster) => {
  const kachel = document.createElement("button");
  kachel.type = "button";
  kachel.className = "muster";

  if (muster.hinweis) {
    kachel.title = muster.hinweis;
  }

  const vorschauCanvas = document.createElement("canvas");
  musterVorschau(vorschauCanvas, muster);

  const name = document.createElement("span");
  name.textContent = muster.name;

  kachel.append(vorschauCanvas, name);

  kachel.addEventListener("click", () => {
    // Nochmal auf dieselbe Form klicken = Auswahl aufheben
    aktivesMuster = aktivesMuster === muster ? null : muster;

    // Formen und Malen schließen sich gegenseitig aus
    if (aktivesMuster) {
      malModusSetzen(false);
    }

    aktiveKachelMarkieren();
    zeichnen();
  });

  musterListe.append(kachel);
});

// Setzt die ausgewählte Form mit der Mausposition als Mittelpunkt ins Feld
function musterPlatzieren(mausZeile, mausSpalte) {
  const { hoehe, breite } = musterGroesse(aktivesMuster);

  const startZeile = mausZeile - Math.floor(hoehe / 2);
  const startSpalte = mausSpalte - Math.floor(breite / 2);

  for (const [zeile, spalte] of aktivesMuster.zellen) {
    const z = startZeile + zeile;
    const s = startSpalte + spalte;

    if (z >= 0 && z < GRID_SIZE && s >= 0 && s < GRID_SIZE) {
      zellen[z][s] = aktiveSpezies; // neue Zellen starten jung (Alter 1)
    }
  }

  zeichnen();
}

// Zeichnet die halbtransparente Vorschau der Form unter der Maus
function vorschauZeichnen() {
  if (!aktivesMuster || !mausUeber) {
    return;
  }

  const { hoehe, breite } = musterGroesse(aktivesMuster);

  const startZeile = mausUeber.zeile - Math.floor(hoehe / 2);
  const startSpalte = mausUeber.spalte - Math.floor(breite / 2);

  ctx.fillStyle = aktiveSpezies < 0 ? "rgba(220, 38, 38, 0.45)" : "rgba(37, 99, 235, 0.45)";

  for (const [zeile, spalte] of aktivesMuster.zellen) {
    const z = startZeile + zeile;
    const s = startSpalte + spalte;

    if (z >= 0 && z < GRID_SIZE && s >= 0 && s < GRID_SIZE) {
      ctx.fillRect(s * cellSize, z * cellSize, cellSize, cellSize);
    }
  }
}

// --- Spezies auswählen (blau oder rot) ---
const speziesButtons = document.querySelectorAll(".spezies");

function speziesMarkieren() {
  speziesButtons.forEach((button) => {
    const istRot = button.dataset.spezies === "rot";
    button.classList.toggle("aktiv", istRot === (aktiveSpezies < 0));
  });

  document.getElementById("spezies-status").textContent =
    "Ausgewählt: " + (aktiveSpezies < 0 ? "Rot" : "Blau");
}

speziesButtons.forEach((button) => {
  button.addEventListener("click", () => {
    aktiveSpezies = button.dataset.spezies === "rot" ? -1 : 1;
    speziesMarkieren();
    zeichnen(); // Vorschau ggf. in der neuen Farbe zeichnen
  });
});

speziesMarkieren();

// --- Paint Brush: mit gedrückter linker Maustaste zeichnen ---
const malenButton = document.getElementById("malen");
let malModus = false;
let mausGedrueckt = false;

function malModusSetzen(an) {
  malModus = an;
  mausGedrueckt = false;

  malenButton.classList.toggle("aktiv", malModus);
  canvas.classList.toggle("malen", malModus);
}

malenButton.addEventListener("click", () => {
  const an = !malModus;

  if (an) {
    pausieren();

    // Formen-Auswahl aufheben, damit Malen und Formen sich nicht in die Quere kommen
    if (aktivesMuster) {
      aktivesMuster = null;
      aktiveKachelMarkieren();
    }
  }

  malModusSetzen(an);
  zeichnen();
});

// --- Mausposition in Zeile/Spalte umrechnen ---
function zelleUnterMaus(event) {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  const spalte = Math.floor(x / cellSize);
  const zeile = Math.floor(y / cellSize);

  if (zeile < 0 || zeile >= GRID_SIZE || spalte < 0 || spalte >= GRID_SIZE) {
    return null;
  }

  return { zeile, spalte };
}

// --- Klick auf das Spielfeld ---
canvas.addEventListener("click", (event) => {
  const pos = zelleUnterMaus(event);
  if (!pos) {
    return;
  }

  // Ist eine Form ausgewählt? Dann wird sie platziert statt umgeschaltet.
  if (aktivesMuster) {
    musterPlatzieren(pos.zeile, pos.spalte);
    return;
  }

  // Im Malmodus wird über mousedown/mousemove gezeichnet, nicht umgeschaltet.
  if (malModus) {
    return;
  }

  // Zelle umschalten: lebendig <-> tot (lebendig in der aktiven Spezies)
  zellen[pos.zeile][pos.spalte] =
    zellen[pos.zeile][pos.spalte] !== 0 ? 0 : aktiveSpezies;
  zeichnen();
});

// Linke Maustaste gedrückt: Malen beginnt
canvas.addEventListener("mousedown", (event) => {
  if (!malModus || event.button !== 0) {
    return;
  }

  mausGedrueckt = true;
  const pos = zelleUnterMaus(event);

  if (pos) {
    zellen[pos.zeile][pos.spalte] = aktiveSpezies;
    zeichnen();
  }

  event.preventDefault(); // verhindert z. B. Textauswahl beim Ziehen
});

// Auch außerhalb des Spielfelds loslassen beendet das Malen
window.addEventListener("mouseup", () => {
  mausGedrueckt = false;
});

// Vorschau mitbewegen, solange die Maus über dem Feld ist
canvas.addEventListener("mousemove", (event) => {
  mausUeber = zelleUnterMaus(event);

  if (malModus && mausGedrueckt && mausUeber) {
    zellen[mausUeber.zeile][mausUeber.spalte] = aktiveSpezies;
    zeichnen();
    return;
  }

  if (aktivesMuster) {
    zeichnen();
  }
});

canvas.addEventListener("mouseleave", () => {
  mausUeber = null;
  mausGedrueckt = false;

  if (aktivesMuster || malModus) {
    zeichnen();
  }
});

// --- Die 4 Regeln von Conway ---

// Hier merken wir uns die letzten Generationen für den Zurück-Button
const verlauf = [];

// Zählt die lebendigen Nachbarn einer Zelle (maximal 8 Stück) und
// unterscheidet dabei, wie viele blau und wie viele rot sind.
// Zellen außerhalb des Spielfelds zählen nicht mit.
function nachbarnInfo(zeile, spalte) {
  let anzahl = 0;
  let blau = 0;
  let rot = 0;

  for (let dz = -1; dz <= 1; dz++) {
    for (let ds = -1; ds <= 1; ds++) {
      if (dz === 0 && ds === 0) {
        continue; // die Zelle selbst zählt nicht als Nachbar
      }

      const z = zeile + dz;
      const s = spalte + ds;

      if (z >= 0 && z < GRID_SIZE && s >= 0 && s < GRID_SIZE) {
        const wert = zellen[z][s];

        if (wert !== 0) {
          anzahl++;

          if (wert < 0) {
            rot++;
          } else {
            blau++;
          }
        }
      }
    }
  }

  return { anzahl, blau, rot };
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
    neu.push(new Array(GRID_SIZE).fill(0));
  }

  // Die aktuellen Regler-Werte gelten für diese ganze Generation
  const regeln = regelnLesen();

  for (let zeile = 0; zeile < GRID_SIZE; zeile++) {
    for (let spalte = 0; spalte < GRID_SIZE; spalte++) {
      const info = nachbarnInfo(zeile, spalte);
      const wert = zellen[zeile][spalte];

      if (wert !== 0) {
        // Blau und Rot sind getrennte Welten: Jede Zelle zählt nur ihresgleichen.
        const nachbarn = wert < 0 ? info.rot : info.blau;

        // Lebende Zelle: überlebt im eingestellten Nachbar-Bereich
        const ueberlebt =
          nachbarn >= regeln.ueberlebenMin && nachbarn <= regeln.ueberlebenMax;

        if (ueberlebt) {
          // Spezies bleibt erhalten (Vorzeichen), Alter wächst um 1
          neu[zeile][spalte] = wert > 0 ? wert + 1 : wert - 1;
        }
      } else {
        // Die stärkere Spezies entscheidet über die Geburt.
        // Bei Gleichstand sind beide gleich stark -> dann entscheidet der Zufall 50/50.
        const nachbarn = Math.max(info.rot, info.blau);

        // Tote Zelle: wird im eingestellten Geburts-Bereich geboren
        const wirdGeboren =
          nachbarn >= regeln.geburtMin && nachbarn <= regeln.geburtMax;

        if (wirdGeboren) {
          const wirdRot =
            info.rot === info.blau ? Math.random() < 0.5 : info.rot > info.blau;

          neu[zeile][spalte] = wirdRot ? -1 : 1;
        }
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
    zellen[zeile].fill(0);
  }

  verlauf.length = 0;
  generation = 0;
  counterAktualisieren();
  zeichnen();
});

// --- Random-Button: zufällig lebendige und tote Zellen ---
document.getElementById("random").addEventListener("click", () => {
  pausieren();

  // Math.random() liefert eine Zahl zwischen 0 und 1.
  // Bei < 0,5 ist eine Zelle mit 50 % Wahrscheinlichkeit lebendig.
  // Ist sie lebendig, entscheidet ein zweiter Münzwurf über die Spezies:
  // 50 % blau (1) und 50 % rot (-1).
  for (let zeile = 0; zeile < GRID_SIZE; zeile++) {
    for (let spalte = 0; spalte < GRID_SIZE; spalte++) {
      if (Math.random() < 0.5) {
        zellen[zeile][spalte] = Math.random() < 0.5 ? 1 : -1;
      } else {
        zellen[zeile][spalte] = 0;
      }
    }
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

// --- Feldgröße-Regler ---
const groesseInput = document.getElementById("groesse");
const groesseAnzeige = document.getElementById("groesse-wert");

// Während des Ziehens nur die Anzeige aktualisieren ...
groesseInput.addEventListener("input", () => {
  groesseAnzeige.textContent = groesseInput.value + " × " + groesseInput.value;
});

// ... und erst beim Loslassen das Feld neu aufbauen.
groesseInput.addEventListener("change", () => {
  pausieren();
  GRID_SIZE = Number(groesseInput.value);

  feldAufbauen();
  verlauf.length = 0;
  generation = 0;
  counterAktualisieren();
  zeichnen();
});

// --- Regeln von Conway einstellen ---
const CONWAY = {
  "ueberleben-min": 2,
  "ueberleben-max": 3,
  "geburt-min": 3,
  "geburt-max": 3,
};

const regelFelder = {
  "ueberleben-min": document.getElementById("ueberleben-min"),
  "ueberleben-max": document.getElementById("ueberleben-max"),
  "geburt-min": document.getElementById("geburt-min"),
  "geburt-max": document.getElementById("geburt-max"),
};

// Welcher Regler gehört mit welchem zusammen? "ab" darf nie größer als "bis" sein.
const regelPartner = {
  "ueberleben-min": "ueberleben-max",
  "ueberleben-max": "ueberleben-min",
  "geburt-min": "geburt-max",
  "geburt-max": "geburt-min",
};

function regelAnzeigenAktualisieren() {
  for (const id in regelFelder) {
    document.getElementById(id + "-wert").textContent = regelFelder[id].value;
  }
}

// Wenn "ab" über "bis" geschoben wird (oder umgekehrt), ziehen wir den Partner mit.
function regelAusgleichen(id) {
  const partnerId = regelPartner[id];
  const wert = Number(regelFelder[id].value);
  const partnerWert = Number(regelFelder[partnerId].value);

  const istMin = id.endsWith("-min");

  if (istMin && wert > partnerWert) {
    regelFelder[partnerId].value = wert;
  } else if (!istMin && wert < partnerWert) {
    regelFelder[partnerId].value = wert;
  }
}

function regelnLesen() {
  return {
    ueberlebenMin: Number(regelFelder["ueberleben-min"].value),
    ueberlebenMax: Number(regelFelder["ueberleben-max"].value),
    geburtMin: Number(regelFelder["geburt-min"].value),
    geburtMax: Number(regelFelder["geburt-max"].value),
  };
}

for (const id in regelFelder) {
  regelFelder[id].addEventListener("input", () => {
    regelAusgleichen(id);
    regelAnzeigenAktualisieren();
  });
}

// Reset-Buttons: einzelne Regel zurück auf den Conway-Standard
document.querySelectorAll(".regel .reset").forEach((button) => {
  button.addEventListener("click", () => {
    const id = button.dataset.ziel;

    regelFelder[id].value = CONWAY[id];
    regelAusgleichen(id);
    regelAnzeigenAktualisieren();
  });
});

regelAnzeigenAktualisieren();

feldAufbauen();
zeichnen();
