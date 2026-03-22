const { bot } = require("./config");
const {
  createGame,
  getGame,
  deleteGame,
  saveGameHistory,
  getGameHistory,
} = require("./chessGame");

function formatPriceMessage(prices) {
  if (!prices || Object.keys(prices).length === 0) {
    return "Khong the lay du lieu gia vang.";
  }

  const [type, data] = Object.entries(prices)[0];
  return (
    `Gia vang\n` +
    `${type}\n` +
    `Mua: ${data.buyStr} VND\n` +
    `Ban: ${data.sellStr} VND`
  );
}

function analyzePrices(prices) {
  if (!prices || Object.keys(prices).length === 0) {
    return "Khong co du lieu de phan tich.";
  }

  const [type, data] = Object.entries(prices)[0];
  return (
    `Phan tich ${type}\n` +
    `Chenh lech: ${(data.sell - data.buy).toLocaleString("vi-VN")} VND`
  );
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function buildBoardKeyboard(game) {
  const inline_keyboard = [];

  for (let row = 0; row < game.board.length; row++) {
    const keyboardRow = [];
    for (let col = 0; col < game.board[row].length; col++) {
      const isSelected =
        game.selected && game.selected.row === row && game.selected.col === col;
      const label = game.getPieceLabel(game.board[row][col]);
      keyboardRow.push({
        text: isSelected ? `[${label}]` : label,
        callback_data: `chess:pick:${row}:${col}`,
      });
    }
    inline_keyboard.push(keyboardRow);
  }

  inline_keyboard.push([
    { text: "Bo chon", callback_data: "chess:clear" },
    { text: "Dung van", callback_data: "chess:resign" },
  ]);
  inline_keyboard.push([{ text: "Menu game", callback_data: "menu:game" }]);

  return { inline_keyboard };
}

function renderBoardText(game, extraMessage = "") {
  let message = "CHESSGAME\n\n";
  if (extraMessage) {
    message += `${extraMessage}\n\n`;
  }
  message += `${game.getStatusText()}\n\n`;
  message += "Chu thich: R = do, B = den\n";
  message += "Ban cung co the nhap tay theo dang a4 a5";
  return message;
}

async function openChessModeMenu(chatId, messageId = null) {
  const text = "Chon do kho cho ChessGame";
  const reply_markup = {
    inline_keyboard: [
      [
        { text: "De", callback_data: "chess:mode:easy" },
        { text: "Trung binh", callback_data: "chess:mode:medium" },
        { text: "Kho", callback_data: "chess:mode:hard" },
      ],
      [{ text: "Lich su game", callback_data: "game:history" }],
      [{ text: "Ve menu game", callback_data: "menu:game" }],
    ],
  };

  if (messageId) {
    await bot.editMessageText(text, { chat_id: chatId, message_id: messageId, reply_markup });
    return { message_id: messageId };
  }

  return bot.sendMessage(chatId, text, { reply_markup });
}

async function startChessGame(chatId, mode, messageId = null) {
  const game = createGame(chatId);
  const result = game.startGame(mode);
  const text = renderBoardText(game, result.message);
  const reply_markup = buildBoardKeyboard(game);

  if (messageId) {
    await bot.editMessageText(text, {
      chat_id: chatId,
      message_id: messageId,
      reply_markup,
    });
    game.setBoardMessageId(messageId);
    return;
  }

  const sent = await bot.sendMessage(chatId, text, { reply_markup });
  game.setBoardMessageId(sent.message_id);
}

async function updateChessBoard(chatId, game, extraMessage = "") {
  if (!game || !game.boardMessageId) return;

  await bot.editMessageText(renderBoardText(game, extraMessage), {
    chat_id: chatId,
    message_id: game.boardMessageId,
    reply_markup: buildBoardKeyboard(game),
  });
}

async function finishChessGame(chatId, game, result) {
  if (game.boardMessageId) {
    await bot.editMessageText(renderBoardText(game, result.message), {
      chat_id: chatId,
      message_id: game.boardMessageId,
      reply_markup: {
        inline_keyboard: [
          [{ text: "Choi lai", callback_data: "chess:menu" }],
          [{ text: "Menu game", callback_data: "menu:game" }],
        ],
      },
    });
  }

  saveGameHistory(chatId, {
    mode: game.gameMode,
    moves: game.moveHistory,
    winner: result.winner,
    duration: game.moveHistory.length,
  });
  deleteGame(chatId);
}

bot.onText(/(♟️\s*ChessGame|ChessGame)/i, async (msg) => {
  await openChessModeMenu(msg.chat.id);
});

bot.onText(/^([a-i](?:10|[1-9]))\s+([a-i](?:10|[1-9]))$/i, async (msg) => {
  const chatId = msg.chat.id;
  const game = getGame(chatId);

  if (!game) {
    await bot.sendMessage(chatId, "Chua co van co nao. Mo ChessGame de bat dau.");
    return;
  }

  const result = game.makeMove(msg.text.trim());
  if (!result.success) {
    await updateChessBoard(chatId, game, result.message);
    return;
  }

  if (result.winner) {
    await finishChessGame(chatId, game, result);
    return;
  }

  await updateChessBoard(chatId, game, result.message);
});

bot.on("callback_query", async (query) => {
  const chatId = query.message?.chat?.id;
  const messageId = query.message?.message_id;
  const data = query.data || "";

  if (!chatId || !data.startsWith("chess:") && data !== "game:history") {
    return;
  }

  try {
    if (data === "chess:menu") {
      await openChessModeMenu(chatId, messageId);
    } else if (data.startsWith("chess:mode:")) {
      await startChessGame(chatId, data.split(":")[2], messageId);
    } else if (data === "chess:clear") {
      const game = getGame(chatId);
      if (game) {
        game.selected = null;
        await updateChessBoard(chatId, game, "Da bo chon quan.");
      }
    } else if (data === "chess:resign") {
      const game = getGame(chatId);
      if (game) {
        deleteGame(chatId);
      }
      await openChessModeMenu(chatId, messageId);
    } else if (data.startsWith("chess:pick:")) {
      const game = getGame(chatId);
      if (!game) {
        await openChessModeMenu(chatId, messageId);
      } else {
        const [, , row, col] = data.split(":");
        const result = game.selectCell(Number(row), Number(col));
        if (result.success && result.winner) {
          await finishChessGame(chatId, game, result);
        } else if (result.success && game.gameStatus === "finished") {
          await finishChessGame(chatId, game, result);
        } else {
          await updateChessBoard(chatId, game, result.message);
        }
      }
    } else if (data === "game:history") {
      const history = getGameHistory(chatId);
      let text = "Lich su game\n\n";

      if (history.length === 0) {
        text += "Chua co tran nao.";
      } else {
        history.slice(-5).reverse().forEach((game, index) => {
          text += `Tran ${history.length - index}: ${game.mode}\n`;
          text += `Winner: ${game.winner}\n`;
          text += `Moves: ${game.duration}\n`;
          text += `Time: ${new Date(game.timestamp).toLocaleString("vi-VN")}\n\n`;
        });
      }

      await bot.editMessageText(text, {
        chat_id: chatId,
        message_id: messageId,
        reply_markup: {
          inline_keyboard: [[{ text: "Ve ChessGame", callback_data: "chess:menu" }]],
        },
      });
    }
  } catch (error) {
    console.error("Chess callback error:", error);
  } finally {
    try {
      await bot.answerCallbackQuery(query.id);
    } catch (error) {
      console.error("answerCallbackQuery error:", error.message);
    }
  }
});

module.exports = {
  formatPriceMessage,
  analyzePrices,
  formatUptime,
  openChessModeMenu,
};
