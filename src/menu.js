const { bot, botStatus, cronSchedule } = require("./config");
const { formatUptime } = require("./handlers");
const fs = require("fs");

bot.onText(/📈 Theo dõi giá/, async (msg) => {
  const chatId = msg.chat.id;
  const { goldPrices } = require("./config");

  const today = new Date().toLocaleDateString("vi-VN");
  let trackingMessage = "📈 THEO DÕI GIÁ VÀNG 📈\n\n";

  if (Object.keys(goldPrices).length === 0) {
    trackingMessage += "📝 Chưa có dữ liệu để theo dõi.\n\n";
    trackingMessage += "💡 Bot sẽ tự động thu thập dữ liệu theo thời gian.";
  } else {
    const last7Days = Object.entries(goldPrices).slice(-7);

    if (last7Days.length > 1) {
      const firstPrice = last7Days[0][1]["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"];
      const lastPrice =
        last7Days[last7Days.length - 1][1][
          "VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"
        ];

      const buyChange = lastPrice.buy - firstPrice.buy;
      const sellChange = lastPrice.sell - firstPrice.sell;
      const buyChangePercent = ((buyChange / firstPrice.buy) * 100).toFixed(2);
      const sellChangePercent = ((sellChange / firstPrice.sell) * 100).toFixed(
        2,
      );

      trackingMessage += "📊 Phân tích 7 ngày gần nhất:\n\n";
      trackingMessage += "💰 Giá mua:\n";
      trackingMessage += `   Đầu kỳ: ${firstPrice.buyStr} VNĐ\n`;
      trackingMessage += `   Hiện tại: ${lastPrice.buyStr} VNĐ\n`;
      trackingMessage += `   Thay đổi: ${buyChange > 0 ? "📈" : "📉"} ${buyChange > 0 ? "+" : ""}${buyChange.toLocaleString("vi-VN")} (${buyChangePercent}%)\n\n`;

      trackingMessage += "💸 Giá bán:\n";
      trackingMessage += `   Đầu kỳ: ${firstPrice.sellStr} VNĐ\n`;
      trackingMessage += `   Hiện tại: ${lastPrice.sellStr} VNĐ\n`;
      trackingMessage += `   Thay đổi: ${sellChange > 0 ? "📈" : "📉"} ${sellChange > 0 ? "+" : ""}${sellChange.toLocaleString("vi-VN")} (${sellChangePercent}%)\n\n`;

      let highestBuy = firstPrice.buy;
      let lowestBuy = firstPrice.buy;
      let highestSell = firstPrice.sell;
      let lowestSell = firstPrice.sell;

      last7Days.forEach(([date, prices]) => {
        const price = prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"];
        if (price) {
          if (price.buy > highestBuy) highestBuy = price.buy;
          if (price.buy < lowestBuy) lowestBuy = price.buy;
          if (price.sell > highestSell) highestSell = price.sell;
          if (price.sell < lowestSell) lowestSell = price.sell;
        }
      });

      trackingMessage += "🏆 Cao nhất (7 ngày):\n";
      trackingMessage += `   Mua: ${highestBuy.toLocaleString("vi-VN")} VNĐ\n`;
      trackingMessage += `   Bán: ${highestSell.toLocaleString("vi-VN")} VNĐ\n\n`;

      trackingMessage += "📉 Thấp nhất (7 ngày):\n";
      trackingMessage += `   Mua: ${lowestBuy.toLocaleString("vi-VN")} VNĐ\n`;
      trackingMessage += `   Bán: ${lowestSell.toLocaleString("vi-VN")} VNĐ\n\n`;
    }

    trackingMessage += `🕐 Cập nhật tự động: ${cronSchedule}\n`;
    trackingMessage += `📅 Tổng số ngày dữ liệu: ${Object.keys(goldPrices).length}`;
  }

  bot.sendMessage(chatId, trackingMessage);
});

bot.onText(/🔍 Status Bot/, async (msg) => {
  const chatId = msg.chat.id;
  const { saveStatus } = require("./config");

  saveStatus();

  let statusMessage = `🔍 **STATUS BOT** 🔍\n\n`;

  statusMessage += `🤖 **Bot Information:**\n`;
  statusMessage += `   Status: ${botStatus.current_status === "success" ? "✅ Running" : botStatus.current_status === "error" ? "❌ Error" : "🔄 Starting"}\n`;
  statusMessage += `   Started: ${new Date(botStatus.started_at).toLocaleString("vi-VN")}\n`;
  statusMessage += `   Uptime: ${formatUptime(botStatus.uptime_seconds)}\n\n`;

  statusMessage += `⏰ **Cron Statistics:**\n`;
  statusMessage += `   Schedule: ${cronSchedule}\n`;
  statusMessage += `   Total runs: ${botStatus.total_cron_runs}\n`;
  statusMessage += `   Successful: ${botStatus.successful_fetches} ✅\n`;
  statusMessage += `   Failed: ${botStatus.failed_fetches} ❌\n`;
  statusMessage += `   Success rate: ${botStatus.total_cron_runs > 0 ? ((botStatus.successful_fetches / botStatus.total_cron_runs) * 100).toFixed(1) : 0}%\n\n`;

  if (botStatus.last_cron_run) {
    statusMessage += `🕐 **Last Activity:**\n`;
    statusMessage += `   Last cron: ${new Date(botStatus.last_cron_run).toLocaleString("vi-VN")}\n`;
    if (botStatus.last_successful_fetch) {
      statusMessage += `   Last success: ${new Date(botStatus.last_successful_fetch).toLocaleString("vi-VN")}\n`;
    }
    statusMessage += `\n`;
  }

  if (botStatus.errors.length > 0) {
    statusMessage += `❌ **Recent Errors (${botStatus.errors.length}):**\n`;
    botStatus.errors.slice(-3).forEach((error, index) => {
      statusMessage += `   ${index + 1}. ${new Date(error.timestamp).toLocaleTimeString("vi-VN")}: ${error.error}\n`;
    });
    statusMessage += `\n`;
  }

  statusMessage += `📊 **Data Statistics:**\n`;
  const { goldPrices } = require("./config");
  statusMessage += `   Days tracked: ${Object.keys(goldPrices).length}\n`;

  try {
    if (fs.existsSync("./data")) {
      const dataFiles = fs
        .readdirSync("./data")
        .filter((file) => file.endsWith("_gold_prices.json"));
      statusMessage += `   Data files: ${dataFiles.length}\n`;

      if (dataFiles.length > 0) {
        const latestFile = dataFiles[dataFiles.length - 1];
        const filePath = `./data/${latestFile}`;
        const fileContent = JSON.parse(fs.readFileSync(filePath, "utf8"));
        const recordCount = Array.isArray(fileContent) ? fileContent.length : 1;
        statusMessage += `   Latest records: ${recordCount}\n`;
      }
    }
  } catch (error) {
    statusMessage += `   Data files: Error reading\n`;
  }

  bot.sendMessage(chatId, statusMessage);
});

bot.onText(/📊 Live Monitor/, async (msg) => {
  const chatId = msg.chat.id;

  const initialMessage = await bot.sendMessage(
    chatId,
    "🔄 **Starting Live Monitor...** 🔄\n\n⏳ Initializing real-time status tracking...",
  );

  let monitorCount = 0;
  const maxMonitors = 10;

  const monitorInterval = setInterval(async () => {
    monitorCount++;

    const { saveStatus } = require("./config");
    saveStatus();

    let timeSinceLastCron = "N/A";
    if (botStatus.last_cron_run) {
      const lastCronTime = new Date(botStatus.last_cron_run);
      const now = new Date();
      const diffSeconds = Math.floor((now - lastCronTime) / 1000);
      timeSinceLastCron = `${diffSeconds}s ago`;
    }

    let liveMessage = `📊 **LIVE MONITOR** 📊\n\n`;
    liveMessage += `🔄 **Update #${monitorCount}/${maxMonitors}**\n\n`;

    liveMessage += `🤖 **Current Status:**\n`;
    liveMessage += `   Status: ${botStatus.current_status === "success" ? "✅ Running" : botStatus.current_status === "error" ? "❌ Error" : "🔄 Starting"}\n`;
    liveMessage += `   Uptime: ${formatUptime(botStatus.uptime_seconds)}\n\n`;

    liveMessage += `⏰ **Cron Activity:**\n`;
    liveMessage += `   Schedule: ${cronSchedule}\n`;
    liveMessage += `   Total runs: ${botStatus.total_cron_runs}\n`;
    liveMessage += `   Success rate: ${botStatus.total_cron_runs > 0 ? ((botStatus.successful_fetches / botStatus.total_cron_runs) * 100).toFixed(1) : 0}%\n`;
    liveMessage += `   Last run: ${timeSinceLastCron}\n\n`;

    liveMessage += `📈 **Real-time Data:**\n`;
    const { goldPrices } = require("./config");
    if (Object.keys(goldPrices).length > 0) {
      const today = new Date().toLocaleDateString("vi-VN");
      const todayData = goldPrices[today];
      if (todayData && todayData["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"]) {
        const prices = todayData["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"];
        liveMessage += `   Buy: ${prices.buyStr} VNĐ\n`;
        liveMessage += `   Sell: ${prices.sellStr} VNĐ\n`;
        liveMessage += `   Updated: ${new Date(prices.timestamp).toLocaleTimeString("vi-VN")}\n`;
      }
    } else {
      liveMessage += `   No data available\n`;
    }

    liveMessage += `\n🕐 **Next update in:** ${60 - new Date().getSeconds()}s`;

    try {
      await bot.editMessageText(liveMessage, {
        chat_id: chatId,
        message_id: initialMessage.message_id,
      });
    } catch (error) {
      clearInterval(monitorInterval);
      return;
    }

    if (monitorCount >= maxMonitors) {
      clearInterval(monitorInterval);
      await bot.editMessageText(
        liveMessage +
          '\n\n✅ **Monitor completed!**\n\n💡 Use /menu or "📊 Live Monitor" to start again.',
        {
          chat_id: chatId,
          message_id: initialMessage.message_id,
        },
      );
    }
  }, 5000);
});

bot.onText(/⚙️ Cài đặt/, (msg) => {
  const chatId = msg.chat.id;

  const settingsMessage =
    `⚙️ CÀI ĐẶT BOT ⚙️\n\n` +
    `🕐 Cron Schedule: ${cronSchedule}\n` +
    `📊 Nguồn dữ liệu: BTMC\n` +
    `💾 Database: gold_prices.json\n` +
    `🔄 Tự động cập nhật: Bật\n\n` +
    `📋 Cron hiện tại:\n` +
    `${cronSchedule === "*/1 * * * *" ? "• Mỗi 1 phút" : ""}\n` +
    `${cronSchedule === "*/5 * * * *" ? "• Mỗi 5 phút" : ""}\n` +
    `${cronSchedule === "0 */1 * * *" ? "• Mỗi 1 giờ" : ""}\n` +
    `${cronSchedule === "0 8,12,18 * * *" ? "• 8:00, 12:00, 18:00" : ""}\n\n` +
    `💡 Để thay đổi cron schedule, chỉnh sửa file .env\n` +
    `Ví dụ: CRON_SCHEDULE=*/5 * * * * (mỗi 5 phút)`;

  bot.sendMessage(chatId, settingsMessage);
});

function showMainMenu(chatId) {
  const keyboard = {
    reply_markup: {
      keyboard: [
        ["💰 VÀNG", "🎮 GAME"],
        ["🔍 Status Bot", "⚙️ Cài đặt"],
      ],
      resize_keyboard: true,
      one_time_keyboard: false,
    },
  };

  bot.sendMessage(chatId, "📋 **MENU CHÍNH** 📋", {
    parse_mode: "Markdown",
    ...keyboard,
  });
}

// Gold submenu
bot.onText(/💰 VÀNG/, (msg) => {
  const chatId = msg.chat.id;
  const keyboard = {
    reply_markup: {
      keyboard: [
        ["💰 Giá vàng hiện tại", "📊 Phân tích"],
        ["📚 Lịch sử", "🔄 Cập nhật"],
        ["📈 Theo dõi giá", "🔙 Quay lại"],
      ],
      resize_keyboard: true,
      one_time_keyboard: false,
    },
  };

  bot.sendMessage(chatId, "💰 **MENU VÀNG** 💰", keyboard);
});

// Gold submenu handlers
bot.onText(/💰 Giá vàng hiện tại/, async (msg) => {
  const chatId = msg.chat.id;
  await bot.sendMessage(chatId, "🔄 Đang lấy giá vàng...");
  
  try {
    const { fetchBTMCPrices } = require('./goldService');
    const prices = await fetchBTMCPrices();
    if (prices) {
      const config = require('./config');
      config.lastPrices = { ...prices };
      
      let message = "🏆 **GIÁ VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9** 🏆\n";
      message += `📅 Cập nhật: ${new Date().toLocaleString('vi-VN')}\n\n`;
      
      Object.entries(prices).forEach(([type, data]) => {
        message += `💰 ${type}\n`;
        message += `📈 Mua vào: ${data.buyStr}\n`;
        message += `📉 Bán ra: ${data.sellStr}\n\n`;
      });
      
      bot.sendMessage(chatId, message);
    } else {
      bot.sendMessage(chatId, "❌ Không thể lấy dữ liệu giá vàng. Vui lòng thử lại sau.");
    }
  } catch (error) {
    console.error("Error fetching prices:", error);
    bot.sendMessage(chatId, "❌ Lỗi khi lấy dữ liệu giá vàng.");
  }
});

bot.onText(/📊 Phân tích/, async (msg) => {
  const chatId = msg.chat.id;
  await bot.sendMessage(chatId, "🔄 Đang phân tích dữ liệu...");
  
  try {
    const { fetchBTMCPrices } = require('./goldService');
    const prices = await fetchBTMCPrices();
    if (prices) {
      const today = new Date().toLocaleDateString("vi-VN");
      let analysis = `📊 **PHÂN TÍCH GIÁ VÀNG NGÀY ${today}** 📊\n\n`;
      
      Object.entries(prices).forEach(([type, data]) => {
        const spread = data.sell - data.buy;
        analysis += `💎 ${type}\n`;
        analysis += `💵 Chênh lệch: ${spread.toLocaleString('vi-VN')} VNĐ\n\n`;
      });
      
      bot.sendMessage(chatId, analysis);
    } else {
      bot.sendMessage(chatId, "❌ Không thể lấy dữ liệu để phân tích.");
    }
  } catch (error) {
    console.error("Error analyzing prices:", error);
    bot.sendMessage(chatId, "❌ Lỗi khi phân tích dữ liệu.");
  }
});

bot.onText(/🔄 Cập nhật/, async (msg) => {
  const chatId = msg.chat.id;
  await bot.sendMessage(chatId, "🔄 Đang cập nhật giá vàng...");
  
  try {
    const { fetchBTMCPrices, savePrices } = require('./goldService');
    const prices = await fetchBTMCPrices();
    if (prices) {
      const config = require('./config');
      config.lastPrices = { ...prices };
      config.goldPrices[new Date().toLocaleDateString("vi-VN")] = prices;
      savePrices(config.goldPrices, process.env.CRON_SCHEDULE || "*/1 * * * *");
      bot.sendMessage(chatId, "✅ Đã cập nhật giá vàng thành công!");
      
      let message = "🏆 **GIÁ VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9** 🏆\n";
      message += `📅 Cập nhật: ${new Date().toLocaleString('vi-VN')}\n\n`;
      
      Object.entries(prices).forEach(([type, data]) => {
        message += `💰 ${type}\n`;
        message += `📈 Mua vào: ${data.buyStr}\n`;
        message += `📉 Bán ra: ${data.sellStr}\n\n`;
      });
      
      bot.sendMessage(chatId, message);
    } else {
      bot.sendMessage(chatId, "❌ Không thể cập nhật giá vàng.");
    }
  } catch (error) {
    console.error("Error updating prices:", error);
    bot.sendMessage(chatId, "❌ Lỗi khi cập nhật giá vàng.");
  }
});

bot.onText(/📚 Lịch sử/, async (msg) => {
  const chatId = msg.chat.id;
  const { goldPrices } = require('./config');
  
  if (Object.keys(goldPrices).length === 0) {
    bot.sendMessage(chatId, "📚 Chưa có lịch sử giá vàng!");
    return;
  }

  let historyMessage = "📚 **LỊCH SỬ GIÁ VÀNG** 📚\n\n";
  const last7Days = Object.entries(goldPrices).slice(-7);
  
  last7Days.forEach(([date, prices]) => {
    if (prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"]) {
      const price = prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"];
      historyMessage += `📅 ${date}\n`;
      historyMessage += `   Mua: ${price.buyStr} VNĐ\n`;
      historyMessage += `   Bán: ${price.sellStr} VNĐ\n\n`;
    }
  });

  bot.sendMessage(chatId, historyMessage);
});

bot.onText(/📈 Theo dõi giá/, async (msg) => {
  const chatId = msg.chat.id;
  const { goldPrices } = require('./config');

  const today = new Date().toLocaleDateString("vi-VN");
  let trackingMessage = "📈 **THEO DÕI GIÁ VÀNG** 📈\n\n";

  if (Object.keys(goldPrices).length === 0) {
    trackingMessage += "📝 Chưa có dữ liệu để theo dõi.\n\n";
    trackingMessage += "💡 Bot sẽ tự động thu thập dữ liệu theo thời gian.";
  } else {
    const last7Days = Object.entries(goldPrices).slice(-7);

    if (last7Days.length > 1) {
      const firstPrice = last7Days[0][1]["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"];
      const lastPrice = last7Days[last7Days.length - 1][1]["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"];

      const buyChange = lastPrice.buy - firstPrice.buy;
      const sellChange = lastPrice.sell - firstPrice.sell;

      trackingMessage += "📊 Phân tích 7 ngày gần nhất:\n\n";
      trackingMessage += "💰 Giá mua:\n";
      trackingMessage += `   Đầu kỳ: ${firstPrice.buyStr} VNĐ\n`;
      trackingMessage += `   Hiện tại: ${lastPrice.buyStr} VNĐ\n`;
      trackingMessage += `   Thay đổi: ${buyChange > 0 ? "📈" : "📉"} ${buyChange > 0 ? "+" : ""}${buyChange.toLocaleString('vi-VN')} VNĐ\n\n`;

      trackingMessage += "💸 Giá bán:\n";
      trackingMessage += `   Đầu kỳ: ${firstPrice.sellStr} VNĐ\n`;
      trackingMessage += `   Hiện tại: ${lastPrice.sellStr} VNĐ\n`;
      trackingMessage += `   Thay đổi: ${sellChange > 0 ? "📈" : "📉"} ${sellChange > 0 ? "+" : ""}${sellChange.toLocaleString('vi-VN')} VNĐ\n\n`;
    }

    trackingMessage += `🕐 Cập nhật tự động: ${process.env.CRON_SCHEDULE || "*/1 * * * *"}\n`;
    trackingMessage += `📅 Tổng số ngày dữ liệu: ${Object.keys(goldPrices).length}`;
  }

  bot.sendMessage(chatId, trackingMessage);
});

// Game submenu  
bot.onText(/🎮 GAME/, (msg) => {
  const chatId = msg.chat.id;
  const keyboard = {
    reply_markup: {
      keyboard: [
        ["🎮 Cờ Tướng"],
        ["📜 Lịch sử game", "🔙 Quay lại"],
      ],
      resize_keyboard: true,
      one_time_keyboard: false,
    },
  };

  bot.sendMessage(chatId, "🎮 **MENU GAME** 🎮", keyboard);
});

// Game history handler
bot.onText(/📜 Lịch sử game/, (msg) => {
  const chatId = msg.chat.id;
  const { getGameHistory } = require('./chessGame');
  const history = getGameHistory(chatId);
  
  if (history.length === 0) {
    bot.sendMessage(chatId, "📜 Chưa có lịch sử chơi game!");
    return;
  }

  let historyMessage = "📜 **LỊCH SỬ CHƠI GAME** 📜\n\n";
  history.slice(-5).reverse().forEach((game, index) => {
    const date = new Date(game.timestamp).toLocaleString('vi-VN');
    const mode = game.mode === 'easy' ? 'Dễ' : game.mode === 'medium' ? 'Trung bình' : 'Khó';
    const winner = game.winner === 'red' ? 'ĐỎ' : 'ĐEN';
    historyMessage += `🎮 Trận ${history.length - index}: ${mode}\n`;
    historyMessage += `   🏆 Người thắng: ${winner}\n`;
    historyMessage += `   ⏱️ Số nước: ${game.duration}\n`;
    historyMessage += `   🕐 Thời gian: ${date}\n\n`;
  });

  bot.sendMessage(chatId, historyMessage);
});
});

// Game submenu
bot.onText(/🎮 GAME/, (msg) => {
  const chatId = msg.chat.id;
  const keyboard = {
    reply_markup: {
      keyboard: [["🎮 Cờ Tướng"], ["📜 Lịch sử game", "🔙 Quay lại"]],
      resize_keyboard: true,
      one_time_keyboard: false,
    },
  };

  bot.sendMessage(chatId, "🎮 **MENU GAME** 🎮", keyboard);
});

bot.onText(/🔙 Quay lại/, (msg) => {
  const chatId = msg.chat.id;
  showMainMenu(chatId);
});

bot.onText(/\/menu/, (msg) => {
  const chatId = msg.chat.id;
  showMainMenu(chatId);
});

module.exports = {
  showMainMenu,
};
