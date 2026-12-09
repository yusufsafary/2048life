// Playable mini 2048 board. Pure move logic up top, DOM wiring below.
// Logic stays DOM-free so node can unit test move and merge rules.
"use strict";

function slideRow(row) {
  var tiles = row.filter(function (v) { return v !== 0; });
  var out = [];
  var gained = 0;
  var mergedAt = [];
  for (var i = 0; i < tiles.length; i++) {
    if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
      var merged = tiles[i] * 2;
      mergedAt.push(out.length);
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(tiles[i]);
    }
  }
  while (out.length < 4) out.push(0);
  return { row: out, gained: gained, mergedAt: mergedAt };
}

function transpose(board) {
  var out = [];
  for (var c = 0; c < 4; c++) {
    var col = [];
    for (var r = 0; r < 4; r++) col.push(board[r][c]);
    out.push(col);
  }
  return out;
}

function move(board, dir) {
  // dir: left, right, up, down
  var work = board.map(function (r) { return r.slice(); });
  var gained = 0;
  var i, res;
  if (dir === "up" || dir === "down") work = transpose(work);
  if (dir === "right" || dir === "down") {
    work = work.map(function (r) { return r.slice().reverse(); });
  }
  var flipped = dir === "right" || dir === "down";
  var swapped = dir === "up" || dir === "down";
  var mergedCells = [];
  for (i = 0; i < 4; i++) {
    res = slideRow(work[i]);
    work[i] = res.row;
    gained += res.gained;
    for (var m = 0; m < res.mergedAt.length; m++) {
      var wi = i, wj = res.mergedAt[m];
      if (flipped) wj = 3 - wj;
      mergedCells.push(swapped ? [wj, wi] : [wi, wj]);
    }
  }
  if (dir === "right" || dir === "down") {
    work = work.map(function (r) { return r.slice().reverse(); });
  }
  if (dir === "up" || dir === "down") work = transpose(work);
  var changed = JSON.stringify(work) !== JSON.stringify(board);
  return { board: work, gained: gained, changed: changed, merged: mergedCells };
}

function emptyCells(board) {
  var cells = [];
  for (var r = 0; r < 4; r++)
    for (var c = 0; c < 4; c++)
      if (board[r][c] === 0) cells.push([r, c]);
  return cells;
}

function spawn(board, rng) {
  var cells = emptyCells(board);
  if (!cells.length) return board;
  var pick = cells[Math.floor(rng() * cells.length)];
  board[pick[0]][pick[1]] = rng() < 0.9 ? 2 : 4;
  return board;
}

function canMove(board) {
  if (emptyCells(board).length) return true;
  for (var r = 0; r < 4; r++)
    for (var c = 0; c < 4; c++) {
      if (c + 1 < 4 && board[r][c] === board[r][c + 1]) return true;
      if (r + 1 < 4 && board[r][c] === board[r + 1][c]) return true;
    }
  return false;
}

function hasWon(board) {
  for (var r = 0; r < 4; r++)
    for (var c = 0; c < 4; c++)
      if (board[r][c] >= 2048) return true;
  return false;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { slideRow: slideRow, move: move, spawn: spawn, canMove: canMove, hasWon: hasWon, emptyCells: emptyCells };
}

// DOM wiring. Runs only in a browser.
if (typeof document !== "undefined") {
  (function () {
    var boardEl = document.getElementById("game-board");
    if (!boardEl) return;
    var scoreEl = document.getElementById("game-score");
    var bestEl = document.getElementById("game-best");
    var msgEl = document.getElementById("game-msg");
    var againBtn = document.getElementById("game-again");
    var board, score = 0, best = 0, won = false, over = false;
    try { best = parseInt(localStorage.getItem("life2048-best") || "0", 10) || 0; } catch (e) { best = 0; }

    function freshBoard() {
      board = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
      spawn(board, Math.random);
      spawn(board, Math.random);
    }

    function render(newCell, mergedCells) {
      var mergedSet = {};
      (mergedCells || []).forEach(function (cell) { mergedSet[cell[0] + "," + cell[1]] = true; });
      boardEl.innerHTML = "";
      for (var r = 0; r < 4; r++)
        for (var c = 0; c < 4; c++) {
          var v = board[r][c];
          var d = document.createElement("div");
          d.className = "tile " + (v === 0 ? "empty" : "t" + v) + (newCell && newCell[0] === r && newCell[1] === c ? " pop" : "") + (mergedSet[r + "," + c] ? " merge" : "");
          d.textContent = v === 0 ? "·" : String(v);
          boardEl.appendChild(d);
        }
      scoreEl.textContent = String(score);
      bestEl.textContent = String(best);
    }

    function step(dir) {
      if (over) return;
      var before = JSON.stringify(board);
      var res = move(board, dir);
      if (!res.changed) return;
      board = res.board;
      score += res.gained;
      if (score > best) {
        best = score;
        try { localStorage.setItem("life2048-best", String(best)); } catch (e) {}
      }
      var preSpawn = JSON.stringify(board);
      spawn(board, Math.random);
      var cell = null;
      for (var r = 0; r < 4; r++)
        for (var c = 0; c < 4; c++)
          if (JSON.stringify(board[r][c]) !== JSON.stringify(JSON.parse(preSpawn)[r][c])) cell = [r, c];
      void before; void cell;
      render(cell, res.merged);
      if (!won && hasWon(board)) {
        won = true;
        msgEl.textContent = "2048 made. Crown energy. Keep merging.";
      } else if (!canMove(board)) {
        over = true;
        msgEl.textContent = "Board full. Round over. Start a new round.";
      } else {
        msgEl.textContent = "";
      }
    }

    function reset() {
      score = 0; won = false; over = false;
      msgEl.textContent = "";
      freshBoard();
      render(null);
    }

    document.addEventListener("keydown", function (e) {
      var keys = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", a: "left", d: "right", w: "up", s: "down" };
      var dir = keys[e.key];
      if (!dir) return;
      var rect = boardEl.getBoundingClientRect();
      var inView = rect.top < window.innerHeight && rect.bottom > 0;
      if (!inView) return;
      e.preventDefault();
      step(dir);
    });

    var tx = 0, ty = 0;
    boardEl.addEventListener("touchstart", function (e) {
      tx = e.changedTouches[0].clientX; ty = e.changedTouches[0].clientY;
    }, { passive: true });
    boardEl.addEventListener("touchend", function (e) {
      var dx = e.changedTouches[0].clientX - tx;
      var dy = e.changedTouches[0].clientY - ty;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      e.preventDefault();
      step(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
    }, { passive: false });

    if (againBtn) againBtn.addEventListener("click", reset);
    reset();
  })();
}
