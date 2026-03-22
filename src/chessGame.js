const fs = require("fs");

const RED_PIECES = ["兵", "炮", "車", "馬", "相", "仕", "帥"];
const BLACK_PIECES = ["卒", "砲", "車", "馬", "象", "士", "將"];

class ChessGame {
  constructor() {
    this.board = this.initializeBoard();
    this.currentPlayer = "red";
    this.gameMode = null;
    this.moveHistory = [];
    this.gameStatus = "waiting";
    this.selected = null;
    this.boardMessageId = null;
  }

  initializeBoard() {
    return [
      ["車", "馬", "象", "士", "將", "士", "象", "馬", "車"],
      [null, null, null, null, null, null, null, null, null],
      [null, "砲", null, null, null, null, null, "砲", null],
      ["卒", null, "卒", null, "卒", null, "卒", null, "卒"],
      [null, null, null, null, null, null, null, null, null],
      [null, null, null, null, null, null, null, null, null],
      ["兵", null, "兵", null, "兵", null, "兵", null, "兵"],
      [null, "炮", null, null, null, null, null, "炮", null],
      [null, null, null, null, null, null, null, null, null],
      ["車", "馬", "相", "仕", "帥", "仕", "相", "馬", "車"],
    ];
  }

  startGame(mode) {
    this.gameMode = mode;
    this.gameStatus = "playing";
    this.selected = null;

    return {
      success: true,
      message:
        `ChessGame ${mode === "easy" ? "De" : mode === "medium" ? "Trung binh" : "Kho"}\n` +
        "Cham vao quan cua ban, sau do cham o dich de di chuyen.\n" +
        "Neu can, van co the nhap tay theo dang: a4 a5",
    };
  }

  setBoardMessageId(messageId) {
    this.boardMessageId = messageId;
  }

  selectCell(row, col) {
    const piece = this.board[row][col];

    if (!this.selected) {
      if (!piece) {
        return { success: false, message: "Hay chon mot quan de di." };
      }
      if (this.getPieceColor(piece) !== this.currentPlayer) {
        return { success: false, message: "Day khong phai quan cua ban." };
      }

      this.selected = { row, col };
      return { success: true, message: `Da chon ${this.toPosition(row, col)}.` };
    }

    if (this.selected.row === row && this.selected.col === col) {
      this.selected = null;
      return { success: true, message: "Da bo chon quan." };
    }

    const result = this.makeMoveCoords(this.selected, { row, col });
    if (result.success) {
      this.selected = null;
    }
    return result;
  }

  makeMove(move) {
    if (this.gameStatus !== "playing") {
      return { success: false, message: "Tro choi chua bat dau." };
    }

    const match = move.trim().match(/^([a-i](?:10|[1-9]))\s+([a-i](?:10|[1-9]))$/i);
    if (!match) {
      return { success: false, message: "Sai dinh dang. Vi du: a4 a5 hoac e10 e9" };
    }

    return this.makeMoveCoords(
      this.parsePosition(match[1]),
      this.parsePosition(match[2]),
      match[1].toLowerCase(),
      match[2].toLowerCase(),
    );
  }

  makeMoveCoords(from, to, fromLabel = null, toLabel = null) {
    if (!this.isInsideBoard(from) || !this.isInsideBoard(to)) {
      return { success: false, message: "Toa do ngoai ban co." };
    }

    const piece = this.board[from.row][from.col];
    if (!piece) {
      return { success: false, message: "O xuat phat khong co quan." };
    }

    if (this.getPieceColor(piece) !== this.currentPlayer) {
      return {
        success: false,
        message: `Dang den luot ${this.currentPlayer === "red" ? "DO" : "DEN"}.`,
      };
    }

    const targetPiece = this.board[to.row][to.col];
    if (targetPiece && this.getPieceColor(targetPiece) === this.currentPlayer) {
      return { success: false, message: "Khong the di vao o co quan cung phe." };
    }

    const fromText = fromLabel || this.toPosition(from.row, from.col);
    const toText = toLabel || this.toPosition(to.row, to.col);

    this.moveHistory.push({
      from: fromText,
      to: toText,
      player: this.currentPlayer,
      piece,
      captured: targetPiece || null,
    });

    this.board[to.row][to.col] = piece;
    this.board[from.row][from.col] = null;

    const winner = this.checkWinner();
    if (winner) {
      this.gameStatus = "finished";
      return {
        success: true,
        winner,
        message: `${winner === "red" ? "DO" : "DEN"} thang sau nuoc ${fromText} -> ${toText}.`,
      };
    }

    this.currentPlayer = this.currentPlayer === "red" ? "black" : "red";
    return {
      success: true,
      message: `Da di ${fromText} -> ${toText}. Den luot ${this.currentPlayer === "red" ? "DO" : "DEN"}.`,
    };
  }

  parsePosition(pos) {
    const normalized = pos.toLowerCase();
    const col = normalized.charCodeAt(0) - 97;
    const rowNumber = Number(normalized.slice(1));
    return { row: 10 - rowNumber, col };
  }

  toPosition(row, col) {
    return `${String.fromCharCode(97 + col)}${10 - row}`;
  }

  isInsideBoard(position) {
    return (
      position.row >= 0 &&
      position.row < 10 &&
      position.col >= 0 &&
      position.col < 9
    );
  }

  getPieceColor(piece) {
    if (RED_PIECES.includes(piece)) return "red";
    if (BLACK_PIECES.includes(piece)) return "black";
    return null;
  }

  getPieceLabel(piece) {
    if (!piece) return "·";
    return `${this.getPieceColor(piece) === "red" ? "R" : "B"}${piece}`;
  }

  checkWinner() {
    let hasRedGeneral = false;
    let hasBlackGeneral = false;

    for (const row of this.board) {
      for (const piece of row) {
        if (piece === "帥") hasRedGeneral = true;
        if (piece === "將") hasBlackGeneral = true;
      }
    }

    if (!hasRedGeneral) return "black";
    if (!hasBlackGeneral) return "red";
    return null;
  }

  getStatusText() {
    const selectedText = this.selected
      ? `Quan dang chon: ${this.toPosition(this.selected.row, this.selected.col)}`
      : "Chua chon quan";

    return (
      `Luot hien tai: ${this.currentPlayer === "red" ? "DO" : "DEN"}\n` +
      `${selectedText}\n` +
      `So nuoc da di: ${this.moveHistory.length}`
    );
  }
}

const gameSessions = {};

function createGame(chatId) {
  gameSessions[chatId] = new ChessGame();
  return gameSessions[chatId];
}

function getGame(chatId) {
  return gameSessions[chatId];
}

function deleteGame(chatId) {
  delete gameSessions[chatId];
}

function saveGameHistory(chatId, gameData) {
  try {
    if (!fs.existsSync("./data")) {
      fs.mkdirSync("./data");
    }

    let history = {};
    if (fs.existsSync("./data/game_history.json")) {
      history = JSON.parse(fs.readFileSync("./data/game_history.json", "utf8"));
    }

    if (!history[chatId]) {
      history[chatId] = [];
    }

    history[chatId].push({
      ...gameData,
      timestamp: new Date().toISOString(),
    });

    if (history[chatId].length > 10) {
      history[chatId] = history[chatId].slice(-10);
    }

    fs.writeFileSync("./data/game_history.json", JSON.stringify(history, null, 2));
  } catch (error) {
    console.error("Error saving game history:", error);
  }
}

function getGameHistory(chatId) {
  try {
    if (!fs.existsSync("./data/game_history.json")) {
      return [];
    }

    const history = JSON.parse(fs.readFileSync("./data/game_history.json", "utf8"));
    return history[chatId] || [];
  } catch (error) {
    console.error("Error loading game history:", error);
    return [];
  }
}

module.exports = {
  ChessGame,
  createGame,
  getGame,
  deleteGame,
  saveGameHistory,
  getGameHistory,
};
