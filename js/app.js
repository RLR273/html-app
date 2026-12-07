// Noughts & Crosses: you (X) play against the computer (O).
//
// The board is stored as a list of 9 squares, numbered like this:
//
//    0 | 1 | 2
//   ---+---+---
//    3 | 4 | 5
//   ---+---+---
//    6 | 7 | 8
//
// Each square holds "X", "O", or "" (empty).

const PLAYER = "X";
const COMPUTER = "O";

// Every set of three squares that makes a line (rows, columns, diagonals).
const WINNING_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
  [0, 4, 8], [2, 4, 6],            // diagonals
];

// ---------- Game state ----------
let board = Array(9).fill("");
let gameOver = false;
let difficulty = "medium";
let playerStarts = true; // you and the computer take turns going first
const scores = { player: 0, computer: 0, draw: 0 };

// ---------- Find things on the page ----------
const cells = document.querySelectorAll(".cell");
const statusText = document.getElementById("status");
const newGameButton = document.getElementById("new-game");
const levelButtons = document.querySelectorAll(".level");

// ---------- Rules ----------

// Returns { winner: "X" or "O", line: [a, b, c] }, "draw", or null if the game isn't over.
function checkResult(b) {
  for (const line of WINNING_LINES) {
    const [first, second, third] = line;
    if (b[first] && b[first] === b[second] && b[first] === b[third]) {
      return { winner: b[first], line };
    }
  }
  if (b.every((square) => square !== "")) {
    return "draw";
  }
  return null;
}

function emptySquares(b) {
  const empty = [];
  b.forEach((square, index) => {
    if (square === "") empty.push(index);
  });
  return empty;
}

// ---------- Computer player ----------

// Minimax: tries every possible future move and scores it.
// Positive scores are good for the computer, negative are good for you.
// Quicker wins score higher, thanks to "depth".
function minimax(b, isComputerTurn, depth) {
  const result = checkResult(b);
  if (result === "draw") return 0;
  if (result) return result.winner === COMPUTER ? 10 - depth : depth - 10;

  const scoresForMoves = emptySquares(b).map((index) => {
    b[index] = isComputerTurn ? COMPUTER : PLAYER; // try the move
    const score = minimax(b, !isComputerTurn, depth + 1);
    b[index] = "";                                 // undo it
    return score;
  });

  return isComputerTurn ? Math.max(...scoresForMoves) : Math.min(...scoresForMoves);
}

function bestMove(b) {
  let bestScore = -Infinity;
  let choices = [];
  for (const index of emptySquares(b)) {
    b[index] = COMPUTER;
    const score = minimax(b, false, 1);
    b[index] = "";
    if (score > bestScore) {
      bestScore = score;
      choices = [index];
    } else if (score === bestScore) {
      choices.push(index);
    }
  }
  // Pick randomly between equally good moves so games feel different.
  return randomFrom(choices);
}

function randomMove(b) {
  return randomFrom(emptySquares(b));
}

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function chooseComputerMove() {
  if (difficulty === "easy") {
    return randomMove(board);
  }
  if (difficulty === "medium") {
    // Plays the best move about 60% of the time, a random one otherwise.
    return Math.random() < 0.6 ? bestMove(board) : randomMove(board);
  }
  return bestMove(board); // hard: never loses
}

// ---------- Playing moves ----------

function placeMark(index, mark) {
  board[index] = mark;
  const cell = cells[index];
  cell.textContent = mark;
  cell.classList.add(mark.toLowerCase());
  cell.disabled = true;
}

// Checks for a win or draw. Returns true if the game has ended.
function finishIfOver() {
  const result = checkResult(board);
  if (!result) return false;

  gameOver = true;
  cells.forEach((cell) => (cell.disabled = true));

  if (result === "draw") {
    scores.draw += 1;
    statusText.textContent = "It's a draw!";
  } else {
    result.line.forEach((index) => cells[index].classList.add("win"));
    if (result.winner === PLAYER) {
      scores.player += 1;
      statusText.textContent = "You win! 🎉";
    } else {
      scores.computer += 1;
      statusText.textContent = "Computer wins!";
    }
  }
  updateScores();
  return true;
}

let computerTimer = null;

function computerTurn() {
  statusText.textContent = "Computer is thinking…";
  setBoardLocked(true);

  // Short pause so it feels like the computer is "thinking".
  computerTimer = setTimeout(() => {
    placeMark(chooseComputerMove(), COMPUTER);
    if (!finishIfOver()) {
      statusText.textContent = "Your turn";
      setBoardLocked(false);
    }
  }, 450);
}

function handleCellClick(event) {
  const index = Number(event.currentTarget.dataset.index);
  if (gameOver || board[index] !== "") return;

  placeMark(index, PLAYER);
  if (!finishIfOver()) {
    computerTurn();
  }
}

// Stops you tapping while the computer is moving.
function setBoardLocked(locked) {
  cells.forEach((cell, index) => {
    cell.disabled = locked || board[index] !== "";
  });
}

// ---------- Screen updates ----------

function updateScores() {
  document.getElementById("score-player").textContent = scores.player;
  document.getElementById("score-computer").textContent = scores.computer;
  document.getElementById("score-draw").textContent = scores.draw;
}

function newGame() {
  clearTimeout(computerTimer); // cancel a computer move that hasn't happened yet
  board = Array(9).fill("");
  gameOver = false;
  cells.forEach((cell) => {
    cell.textContent = "";
    cell.className = "cell";
    cell.disabled = false;
  });

  if (playerStarts) {
    statusText.textContent = "Your turn — you are X";
  } else {
    computerTurn();
  }
  playerStarts = !playerStarts; // swap who goes first next game
}

// ---------- Connect buttons to code ----------

cells.forEach((cell) => cell.addEventListener("click", handleCellClick));
newGameButton.addEventListener("click", newGame);

levelButtons.forEach((button) => {
  button.addEventListener("click", () => {
    levelButtons.forEach((b) => b.classList.remove("selected"));
    button.classList.add("selected");
    difficulty = button.dataset.level;
  });
});

newGame();

// ---------- Offline support ----------
// Registers the service worker (sw.js), which saves the app on the phone
// so it still opens without an internet connection.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js");
  });
}
