const { bot, botStatus, cronSchedule, goldPrices, saveStatus } = require("./config");
const { GOLD_KEY, fetchBTMCPrices, savePrices } = require("./goldService");
const fs = require("fs");

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function getGoldEntry(prices) {
  if (!prices || typeof prices !== "object") return null;
  if (prices[GOLD_KEY]) return prices[GOLD_KEY];

  const fallbackKey = Object.keys(prices).find((key) => {
    const normalized = key
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .toUpperCase();
    return normalized.includes("VANG") && normalized.includes("BAO TIN MINH CHAU");
  });

  return fallbackKey ? prices[fallbackKey] : null;
}

function formatPriceCard(prices) {
  const current = getGoldEntry(prices);
  if (!current) return "Khong tim thay du lieu gia vang hop le.";

  return (
    "GIA VANG BTMC\n\n" +
    `Cap nhat: ${new Date(current.timestamp).toLocaleString("vi-VN")}\n` +
    `Loai: ${GOLD_KEY}\n` +
    `Mua vao: ${current.buyStr} VND\n` +
    `Ban ra: ${current.sellStr} VND\n` +
    `Chenh lech: ${(current.sell - current.buy).toLocaleString("vi-VN")} VND`
  );
}

function getLast7Days() {
  return Object.entries(goldPrices).slice(-7);
}

function sendKeyboard(chatId, text, keyboard) {
  return bot.sendMessage(chatId, text, {
    reply_markup: {
      keyboard,
      resize_keyboard: true,
      one_time_keyboard: false,
    },
  });
}

function showMainMenu(chatId) {
  return sendKeyboard(chatId, "Menu chinh", [
    ["💰 VÀNG", "🎮 GAME"],
    ["🔍 Status Bot", "⚙️ Cài đặt"],
  ]);
}

function showGoldMenu(chatId) {
  return sendKeyboard(chatId, "Menu vang", [
    ["💰 Giá vàng hiện tại", "📊 Phân tích"],
    ["📚 Lịch sử", "🔄 Cập nhật"],
    ["📈 Theo dõi giá", "🔙 Quay lại"],
  ]);
}

function showGameMenu(chatId) {
  return sendKeyboard(chatId, "Menu game", [
    ["♟️ ChessGame"],
    ["📜 Lịch sử game", "🔙 Quay lại"],
  ]);
}

bot.onText(/\/(start|menu)/, (msg) => {
  showMainMenu(msg.chat.id);
});

bot.onText(/(💰\s*)?VÀNG/i, (msg) => {
  showGoldMenu(msg.chat.id);
});

bot.onText(/(🎮\s*)?GAME/i, (msg) => {
  showGameMenu(msg.chat.id);
});

bot.onText(/(💰\s*)?Giá vàng hiện tại/i, async (msg) => {
  const chatId = msg.chat.id;
  try {
    const prices = await fetchBTMCPrices();
    await bot.sendMessage(chatId, formatPriceCard(prices));
  } catch (error) {
    await bot.sendMessage(chatId, `Lay gia vang that bai: ${error.message}`);
  }
});

bot.onText(/(🔄\s*)?Cập nhật/i, async (msg) => {
  const chatId = msg.chat.id;
  try {
    const prices = await fetchBTMCPrices();
    goldPrices[new Date().toLocaleDateString("vi-VN")] = prices;
    savePrices(goldPrices, cronSchedule);
    await bot.sendMessage(chatId, `Da cap nhat thanh cong\n\n${formatPriceCard(prices)}`);
  } catch (error) {
    await bot.sendMessage(chatId, `Cap nhat that bai: ${error.message}`);
  }
});

bot.onText(/(📊\s*)?Phân tích/i, async (msg) => {
  const chatId = msg.chat.id;
  const last7Days = getLast7Days();

  if (last7Days.length < 2) {
    await bot.sendMessage(chatId, "Chua du du lieu de phan tich.");
    return;
  }

  const firstPrice = getGoldEntry(last7Days[0][1]);
  const lastPrice = getGoldEntry(last7Days[last7Days.length - 1][1]);
  if (!firstPrice || !lastPrice) {
    await bot.sendMessage(chatId, "Du lieu lich su hien chua hop le.");
    return;
  }

  const buyChange = lastPrice.buy - firstPrice.buy;
  const sellChange = lastPrice.sell - firstPrice.sell;
  const text =
    "PHAN TICH GIA VANG\n\n" +
    `Tu ${last7Days[0][0]} den ${last7Days[last7Days.length - 1][0]}\n` +
    `Mua: ${firstPrice.buyStr} -> ${lastPrice.buyStr} VND\n` +
    `Ban: ${firstPrice.sellStr} -> ${lastPrice.sellStr} VND\n` +
    `Bien dong mua: ${buyChange > 0 ? "+" : ""}${buyChange.toLocaleString("vi-VN")} VND\n` +
    `Bien dong ban: ${sellChange > 0 ? "+" : ""}${sellChange.toLocaleString("vi-VN")} VND`;

  await bot.sendMessage(chatId, text);
});

bot.onText(/(📚\s*)?Lịch sử$/i, async (msg) => {
  const chatId = msg.chat.id;
  const last7Days = getLast7Days();

  if (last7Days.length === 0) {
    await bot.sendMessage(chatId, "Chua co lich su gia vang.");
    return;
  }

  let text = "LICH SU GIA VANG\n\n";
  last7Days.forEach(([date, prices]) => {
    const item = getGoldEntry(prices);
    if (!item) return;
    text += `${date}\nMua: ${item.buyStr} VND\nBan: ${item.sellStr} VND\n\n`;
  });

  await bot.sendMessage(chatId, text);
});

bot.onText(/(📈\s*)?Theo dõi giá/i, async (msg) => {
  const chatId = msg.chat.id;
  const values = getLast7Days()
    .map(([date, prices]) => ({ date, price: getGoldEntry(prices) }))
    .filter((entry) => entry.price);

  if (values.length < 2) {
    await bot.sendMessage(chatId, "Chua du du lieu theo doi.");
    return;
  }

  const minBuy = Math.min(...values.map((entry) => entry.price.buy));
  const maxBuy = Math.max(...values.map((entry) => entry.price.buy));
  const minSell = Math.min(...values.map((entry) => entry.price.sell));
  const maxSell = Math.max(...values.map((entry) => entry.price.sell));

  const text =
    "THEO DOI GIA VANG\n\n" +
    `Lich auto: ${cronSchedule}\n` +
    `So ngay du lieu: ${values.length}\n` +
    `Mua min/max: ${minBuy.toLocaleString("vi-VN")} / ${maxBuy.toLocaleString("vi-VN")} VND\n` +
    `Ban min/max: ${minSell.toLocaleString("vi-VN")} / ${maxSell.toLocaleString("vi-VN")} VND`;

  await bot.sendMessage(chatId, text);
});

bot.onText(/(🔍\s*)?Status Bot/i, async (msg) => {
  const chatId = msg.chat.id;
  saveStatus();

  let text = "STATUS BOT\n\n";
  text += `Status: ${botStatus.current_status}\n`;
  text += `Started: ${new Date(botStatus.started_at).toLocaleString("vi-VN")}\n`;
  text += `Uptime: ${formatUptime(botStatus.uptime_seconds)}\n`;
  text += `Runs: ${botStatus.total_cron_runs}\n`;
  text += `OK: ${botStatus.successful_fetches}\n`;
  text += `Fail: ${botStatus.failed_fetches}\n`;

  if (fs.existsSync("./data")) {
    const dataFiles = fs.readdirSync("./data").filter((file) => file.endsWith("_gold_prices.json"));
    text += `Data files: ${dataFiles.length}\n`;
  }

  await bot.sendMessage(chatId, text);
});

bot.onText(/(⚙️\s*)?Cài đặt/i, async (msg) => {
  const chatId = msg.chat.id;
  const text =
    "CAI DAT BOT\n\n" +
    `Cron: ${cronSchedule}\n` +
    "Nguon: BTMC\n" +
    "Luu gia: gold_prices.json\n" +
    "Auto update: bat";
  await bot.sendMessage(chatId, text);
});

bot.onText(/(📜\s*)?Lịch sử game/i, async (msg) => {
  const chatId = msg.chat.id;
  const { getGameHistory } = require("./chessGame");
  const history = getGameHistory(chatId);

  if (history.length === 0) {
    await bot.sendMessage(chatId, "Chua co lich su game.");
    return;
  }

  let text = "LICH SU GAME\n\n";
  history.slice(-5).reverse().forEach((game, index) => {
    text += `Tran ${history.length - index}\n`;
    text += `Mode: ${game.mode}\n`;
    text += `Winner: ${game.winner}\n`;
    text += `Moves: ${game.duration}\n`;
    text += `Time: ${new Date(game.timestamp).toLocaleString("vi-VN")}\n\n`;
  });

  await bot.sendMessage(chatId, text);
});

bot.onText(/(🔙\s*)?Quay lại/i, (msg) => {
  showMainMenu(msg.chat.id);
});

module.exports = {
  showMainMenu,
  showGoldMenu,
  showGameMenu,
};
