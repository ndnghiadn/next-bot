require("dotenv").config();
const TelegramBot = require("node-telegram-bot-api");
const axios = require("axios");
const cheerio = require("cheerio");
const cron = require("node-cron");
const fs = require("fs");

const token = process.env.TELEGRAM_BOT_TOKEN;
const cronSchedule = process.env.CRON_SCHEDULE || "*/1 * * * *";
const bot = new TelegramBot(token, { polling: true });

const DATA_FILE = "./gold_prices.json";
const STATUS_FILE = "./data/bot_status.json";

let goldPrices = {};
let lastPrices = {};
let botStatus = {
  started_at: new Date().toISOString(),
  last_cron_run: null,
  last_successful_fetch: null,
  total_cron_runs: 0,
  successful_fetches: 0,
  failed_fetches: 0,
  uptime_seconds: 0,
  current_status: "starting",
  errors: [],
  last_error: null,
};

function loadPrices() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, "utf8");
      goldPrices = JSON.parse(data);
      console.log("Loaded historical prices from file");
    }
  } catch (error) {
    console.error("Error loading prices:", error);
  }
}

function loadStatus() {
  try {
    if (fs.existsSync(STATUS_FILE)) {
      const data = fs.readFileSync(STATUS_FILE, "utf8");
      const savedStatus = JSON.parse(data);
      // Keep start time from previous session
      botStatus = {
        ...savedStatus,
        started_at: savedStatus.started_at || botStatus.started_at,
        errors: savedStatus.errors || [],
        uptime_seconds: Math.floor(
          (Date.now() -
            new Date(savedStatus.started_at || botStatus.started_at)) /
            1000,
        ),
      };
      console.log("Loaded bot status from file");
    }
  } catch (error) {
    console.error("Error loading status:", error);
  }
}

function saveStatus() {
  try {
    // Update uptime
    botStatus.uptime_seconds = Math.floor(
      (Date.now() - new Date(botStatus.started_at)) / 1000,
    );

    // Create data directory if not exists
    if (!fs.existsSync("./data")) {
      fs.mkdirSync("./data");
    }

    fs.writeFileSync(STATUS_FILE, JSON.stringify(botStatus, null, 2));
  } catch (error) {
    console.error("Error saving status:", error);
  }
}

function updateStatus(status, error = null) {
  botStatus.current_status = status;
  botStatus.last_cron_run = new Date().toISOString();

  if (status === "success") {
    botStatus.last_successful_fetch = new Date().toISOString();
    botStatus.successful_fetches++;
    botStatus.last_error = null;
  } else if (status === "error") {
    botStatus.failed_fetches++;
    botStatus.last_error = {
      timestamp: new Date().toISOString(),
      error: error ? error.message : "Unknown error",
    };
    botStatus.errors.push(botStatus.last_error);

    // Keep only last 10 errors
    if (botStatus.errors.length > 10) {
      botStatus.errors = botStatus.errors.slice(-10);
    }
  }

  botStatus.total_cron_runs++;
  saveStatus();
}

function savePrices() {
  try {
    // Lưu vào file chính (backward compatibility)
    fs.writeFileSync(DATA_FILE, JSON.stringify(goldPrices, null, 2));

    // Lưu từng ngày vào file riêng cho AI analysis
    const today = new Date().toLocaleDateString("vi-VN");
    if (goldPrices[today]) {
      const dailyDataFile = `./data/${today.replace(/\//g, "-")}_gold_prices.json`;

      // Tạo thư mục data nếu chưa có
      if (!fs.existsSync("./data")) {
        fs.mkdirSync("./data");
      }

      // Đọc data cũ nếu có
      let existingData = [];
      if (fs.existsSync(dailyDataFile)) {
        try {
          const existingContent = fs.readFileSync(dailyDataFile, "utf8");
          const existingJson = JSON.parse(existingContent);

          // Nếu file cũ có dạng array, thêm vào array
          if (Array.isArray(existingJson)) {
            existingData = existingJson;
          } else {
            // Nếu file cũ có dạng object, chuyển thành array
            existingData = [existingJson];
          }
        } catch (error) {
          console.log("Creating new daily data file");
          existingData = [];
        }
      }

      // Chuẩn bị data cho AI analysis
      const newPriceData =
        goldPrices[today]["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"];
      const aiData = {
        date: today,
        timestamp: new Date().toISOString(),
        source: "BTMC",
        gold_type: "VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9",
        prices: newPriceData,
        metadata: {
          currency: "VND",
          unit: "chỉ",
          purity: "999.9",
          provider: "BẢO TÍN MINH CHÂU",
          location: "Vietnam",
          update_frequency: cronSchedule,
        },
        analysis_ready: true,
      };

      // Chỉ thêm data khi giá thay đổi hoặc là record đầu tiên
      const shouldAddData =
        existingData.length === 0 ||
        existingData[existingData.length - 1].prices.buy !== newPriceData.buy ||
        existingData[existingData.length - 1].prices.sell !== newPriceData.sell;

      if (shouldAddData) {
        // Thêm data mới vào array
        existingData.push(aiData);

        // Ghi toàn bộ array vào file
        fs.writeFileSync(dailyDataFile, JSON.stringify(existingData, null, 2));
        console.log(
          `💾 Added new data point to: ${dailyDataFile} (total: ${existingData.length} records)`,
        );
        console.log(
          `📈 Price change detected - Buy: ${newPriceData.buyStr}, Sell: ${newPriceData.sellStr}`,
        );
      } else {
        console.log(
          `⏸️ No price change - skipping data save (Buy: ${newPriceData.buyStr}, Sell: ${newPriceData.sellStr})`,
        );
      }

      // Tạo file index cho tất cả các ngày
      updateDataIndex();
    }
  } catch (error) {
    console.error("Error saving prices:", error);
  }
}

function updateDataIndex() {
  try {
    if (!fs.existsSync("./data")) {
      return;
    }

    // Đọc tất cả file data
    const dataFiles = fs
      .readdirSync("./data")
      .filter((file) => file.endsWith("_gold_prices.json"))
      .sort();

    const index = {
      last_updated: new Date().toISOString(),
      total_days: dataFiles.length,
      files: dataFiles.map((file) => {
        const dateStr = file
          .replace("_gold_prices.json", "")
          .replace(/-/g, "/");
        return {
          file: file,
          date: dateStr,
          path: `./data/${file}`,
        };
      }),
      source: "BTMC Gold Price Bot",
      description: "Daily gold price data for AI analysis",
    };

    fs.writeFileSync("./data/index.json", JSON.stringify(index, null, 2));
    console.log("📋 Updated data index");
  } catch (error) {
    console.error("Error updating data index:", error);
  }
}

async function fetchBTMCPrices() {
  try {
    console.log("Fetching BTMC prices...");
    const url = "https://btmc.vn/";
    const response = await axios.get(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
      },
    });

    console.log("Response received, length:", response.data.length);
    const $ = cheerio.load(response.data);
    const prices = {};

    // Tìm tất cả các bảng giá vàng
    console.log("Searching tables...");
    $("table").each((tableIndex, table) => {
      const $table = $(table);
      const $rows = $table.find("tr");

      $rows.each((rowIndex, row) => {
        const $row = $(row);
        const $cells = $row.find("td");

        if ($cells.length >= 4) {
          let type = $cells.eq(0).text().trim();
          const col1 = $cells.eq(1).text().trim();
          const col2 = $cells.eq(2).text().trim();
          const col3 = $cells.eq(3).text().trim();

          // Làm sạch loại vàng
          type = type.replace(/\s+/g, " ").trim();

          console.log(
            `Row ${rowIndex}: "${type}" | "${col1}" | "${col2}" | "${col3}"`,
          );

          // Tìm VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9
          if (
            (type.includes("VÀNG MIẾNG") || col1.includes("VÀNG MIẾNG")) &&
            (col1.includes("BẢO TÍN") ||
              col1.includes("MINH CHÂU") ||
              type.includes("BẢO TÍN") ||
              type.includes("MINH CHÂU"))
          ) {
            // Nếu row 1 chỉ có giá bán, dùng row 2
            let buyMatch = null;
            let sellMatch = null;

            if (col2.match(/(\d{4,5})/) && col3.match(/(\d{4,5})/)) {
              // Row có cả hai giá
              buyMatch = col2.match(/(\d{4,5})/);
              sellMatch = col3.match(/(\d{4,5})/);
              console.log(
                `Row ${rowIndex} has both prices: Buy from "${col2}" = ${buyMatch[1]}, Sell from "${col3}" = ${sellMatch[1]}`,
              );
            } else if (col3.match(/(\d{4,5})/) && rowIndex === 1) {
              // Row 1 chỉ có giá bán, dùng giá của row 2
              console.log(
                `Row ${rowIndex} has only sell price, will use row 2 for buy price`,
              );
              // Đánh dấu để xử lý sau
              if (!prices.pendingBuy) {
                prices.pendingBuy = {
                  sellMatch: col3.match(/(\d{4,5})/),
                  rowIndex,
                };
              }
            }

            if (buyMatch && sellMatch) {
              const buyNum = parseFloat(buyMatch[1]);
              const sellNum = parseFloat(sellMatch[1]);

              if (buyNum >= 10000 && buyNum <= 99999) {
                prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"] = {
                  buy: buyNum,
                  sell: sellNum,
                  buyStr: buyNum.toLocaleString("vi-VN"),
                  sellStr: sellNum.toLocaleString("vi-VN"),
                  timestamp: new Date().toISOString(),
                };
                console.log(
                  `✅ Found gold price: Buy=${buyNum}, Sell=${sellNum}, Type="${col1}"`,
                );
              }
            }
          }
        }
      });
    });

    // Xử lý trường hợp pending (row 1 chỉ có giá bán, row 2 có cả hai)
    if (prices.pendingBuy && !prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"]) {
      console.log("Processing pending buy price...");
      console.log("Pending sell price:", prices.pendingBuy.sellMatch[1]);

      // Tìm lại row 2 để lấy giá mua
      $("table").each((tableIndex, table) => {
        const $table = $(table);
        const $rows = $table.find("tr");

        $rows.each((rowIndex, row) => {
          const $row = $(row);
          const $cells = $row.find("td");

          if ($cells.length >= 4) {
            const type = $cells.eq(0).text().trim();
            const col1 = $cells.eq(1).text().trim();
            const col2 = $cells.eq(2).text().trim();
            const col3 = $cells.eq(3).text().trim();

            console.log(
              `Checking row ${rowIndex} for combination: Type="${type}" | "${col1}" | "${col2}" | "${col3}"`,
            );

            // Row 2 có NHẪN TRÒN TRƠN BẢO TÍN MINH CHÂU ở type (cột 0) với cả hai giá
            if (type.includes("NHẪN TRÒN TRƠN") && type.includes("BẢO TÍN")) {
              const buyMatch = col2.match(/(\d{4,5})/);
              const sellMatch = col3.match(/(\d{4,5})/);

              console.log(
                `Found row 2: Buy=${buyMatch ? buyMatch[1] : "none"}, Sell=${sellMatch ? sellMatch[1] : "none"}`,
              );

              if (buyMatch && sellMatch) {
                const buyNum = parseFloat(buyMatch[1]);
                const sellNum = parseFloat(sellMatch[1]);

                console.log(
                  `Using both prices from row 2: Buy=${buyNum}, Sell=${sellNum}`,
                );

                if (buyNum >= 10000 && buyNum <= 99999) {
                  prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"] = {
                    buy: buyNum,
                    sell: sellNum,
                    buyStr: buyNum.toLocaleString("vi-VN"),
                    sellStr: sellNum.toLocaleString("vi-VN"),
                    timestamp: new Date().toISOString(),
                  };
                  console.log(
                    `✅ Combined prices: Buy=${buyNum}, Sell=${sellNum} (both from row 2)`,
                  );
                }
              }
            }
          }
        });
      });
    }

    // Xóa pending data
    delete prices.pendingBuy;
    if (Object.keys(prices).length === 0) {
      console.log("Searching in text content...");
      const bodyText = response.data;

      // Tìm pattern trong toàn bộ text
      const goldSectionPattern =
        /VÀNG\s+MIẾNG[^:]*:[^0-9]*?(\d{4,5})[^0-9]*?(\d{4,5})/gi;
      const matches = [...bodyText.matchAll(goldSectionPattern)];
      console.log("Gold section matches:", matches.length);

      if (matches.length > 0) {
        const lastMatch = matches[matches.length - 1];
        const buyNum = parseFloat(lastMatch[1]);
        const sellNum = parseFloat(lastMatch[2]);

        if (buyNum >= 10000 && buyNum <= 99999) {
          prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"] = {
            buy: buyNum,
            sell: sellNum,
            buyStr: buyNum.toLocaleString("vi-VN"),
            sellStr: sellNum.toLocaleString("vi-VN"),
            timestamp: new Date().toISOString(),
          };
          console.log(`✅ Found in text: Buy=${buyNum}, Sell=${sellNum}`);
        }
      }

      // Thử pattern khác
      if (Object.keys(prices).length === 0) {
        const patterns = [
          /BẢO\s+TÍN\s+MINH\s+CHÂU[^0-9]*?(\d{4,5})[^0-9]*?(\d{4,5})/gi,
          /(\d{4,5})\s+(\d{4,5})\s*24k/gi,
        ];

        for (const pattern of patterns) {
          const patternMatches = [...bodyText.matchAll(pattern)];
          console.log(`Pattern "${pattern}" matches:`, patternMatches.length);

          if (patternMatches.length > 0) {
            const match = patternMatches[0];
            const buyNum = parseFloat(match[1]);
            const sellNum = parseFloat(match[2]);

            if (buyNum >= 10000 && buyNum <= 99999) {
              prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"] = {
                buy: buyNum,
                sell: sellNum,
                buyStr: buyNum.toLocaleString("vi-VN"),
                sellStr: sellNum.toLocaleString("vi-VN"),
                timestamp: new Date().toISOString(),
              };
              console.log(
                `✅ Found with pattern: Buy=${buyNum}, Sell=${sellNum}`,
              );
              break;
            }
          }
        }
      }
    }

    console.log("Final prices found:", Object.keys(prices).length, "items");
    if (Object.keys(prices).length > 0) {
      console.log("Price data:", JSON.stringify(prices, null, 2));
    }
    return Object.keys(prices).length > 0 ? prices : null;
  } catch (error) {
    console.error("Error fetching BTMC prices:", error);
    return null;
  }
}

function formatPriceMessage(prices) {
  if (!prices || Object.keys(prices).length === 0) {
    return "❌ Không thể lấy dữ liệu giá vàng. Vui lòng thử lại sau.";
  }

  let message = "🏆 **GIÁ VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9** 🏆\n";
  message += `📅 Cập nhật: ${new Date().toLocaleString("vi-VN")}\n\n`;

  Object.entries(prices).forEach(([type, data]) => {
    message += `💰 ${type}\n`;
    message += `📈 Mua vào: ${data.buyStr}\n`;
    message += `📉 Bán ra: ${data.sellStr}\n`;

    if (lastPrices[type]) {
      const buyDiff = data.buy - lastPrices[type].buy;
      const sellDiff = data.sell - lastPrices[type].sell;

      if (buyDiff > 0) {
        message += `📊 Tăng mua: +${buyDiff.toLocaleString("vi-VN")} VNĐ\n`;
      } else if (buyDiff < 0) {
        message += `📊 Giảm mua: ${buyDiff.toLocaleString("vi-VN")} VNĐ\n`;
      }

      if (sellDiff > 0) {
        message += `📊 Tăng bán: +${sellDiff.toLocaleString("vi-VN")} VNĐ\n`;
      } else if (sellDiff < 0) {
        message += `📊 Giảm bán: ${sellDiff.toLocaleString("vi-VN")} VNĐ\n`;
      }
    }
    message += "\n";
  });

  return message;
}

function analyzePrices(prices) {
  const today = new Date().toLocaleDateString("vi-VN");
  let analysis = `📊 **PHÂN TÍCH GIÁ VÀNG NGÀY ${today}** 📊\n\n`;

  Object.entries(prices).forEach(([type, data]) => {
    const spread = data.sell - data.buy;
    analysis += `💎 ${type}\n`;
    analysis += `💵 Chênh lệch: ${spread.toLocaleString("vi-VN")} VNĐ\n`;

    const historicalData = Object.values(goldPrices)
      .filter((p) => p[type])
      .slice(-7);

    if (historicalData.length > 1) {
      const avgBuy =
        historicalData.reduce((sum, p) => sum + p[type].buy, 0) /
        historicalData.length;
      const avgSell =
        historicalData.reduce((sum, p) => sum + p[type].sell, 0) /
        historicalData.length;

      analysis += `📈 TB mua 7 ngày: ${avgBuy.toLocaleString("vi-VN")} VNĐ\n`;
      analysis += `📉 TB bán 7 ngày: ${avgSell.toLocaleString("vi-VN")} VNĐ\n`;

      if (data.buy > avgBuy) {
        analysis += `🔺 Giá mua cao hơn TB: +${(data.buy - avgBuy).toLocaleString("vi-VN")} VNĐ\n`;
      } else {
        analysis += `🔻 Giá mua thấp hơn TB: ${(avgBuy - data.buy).toLocaleString("vi-VN")} VNĐ\n`;
      }
    }
    analysis += "\n";
  });

  return analysis;
}

async function updatePrices() {
  return new Promise(async (resolve, reject) => {
    try {
      console.log("Updating gold prices...");
      const prices = await fetchBTMCPrices();

      if (prices) {
        const today = new Date().toLocaleDateString("vi-VN");

        // Thêm record mới thay vì ghi đè
        if (!goldPrices[today]) {
          goldPrices[today] = {};
        }

        // Cập nhật giá cho hôm nay
        goldPrices[today] = {
          ...goldPrices[today],
          ...prices,
        };

        // Giới hạn chỉ giữ 30 ngày gần nhất
        const dates = Object.keys(goldPrices);
        if (dates.length > 30) {
          const datesToDelete = dates.slice(0, dates.length - 30);
          datesToDelete.forEach((date) => {
            delete goldPrices[date];
          });
        }

        savePrices();
        console.log("Prices updated successfully");
        updateStatus("success");
        resolve(prices);
      } else {
        updateStatus("error", new Error("Failed to fetch prices"));
        reject(new Error("Failed to fetch prices"));
      }
    } catch (error) {
      console.error("Error updating prices:", error);
      updateStatus("error", error);
      reject(error);
    }
  });
}

// ... rest of the code remains the same ...
bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  const welcomeMessage =
    `🤖 **BOT THEO DÕI GIÁ VÀNG VIỆT NAM** 🤖\n\n` +
    `Chào ${msg.from.first_name}!\n\n` +
    `🕐 Bot tự động cập nhật giá vàng mỗi lúc 8:00, 12:00, 18:00\n` +
    `📊 Nguồn dữ liệu: BTMC (VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9)`;

  const keyboard = {
    reply_markup: {
      keyboard: [
        ["💰 Giá vàng hiện tại", "📊 Phân tích"],
        ["📚 Lịch sử", "🔄 Cập nhật"],
        ["📈 Theo dõi giá", "⚙️ Cài đặt"],
      ],
      resize_keyboard: true,
      one_time_keyboard: false,
    },
  };

  bot.sendMessage(chatId, welcomeMessage, {
    parse_mode: "Markdown",
    ...keyboard,
  });
});

bot.on("callback_query", async (callbackQuery) => {
  const chatId = callbackQuery.message.chat.id;
  const data = callbackQuery.data;

  bot.answerCallbackQuery(callbackQuery.id);

  switch (data) {
    case "gia":
      await bot.sendMessage(chatId, "🔄 Đang cập nhật giá vàng...");
      const prices = await updatePrices();
      if (prices) {
        const message = formatPriceMessage(prices);
        bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
      } else {
        bot.sendMessage(
          chatId,
          "❌ Không thể lấy dữ liệu giá vàng. Vui lòng thử lại sau.",
        );
      }
      break;

    case "phan_tich":
      await bot.sendMessage(chatId, "🔄 Đang phân tích dữ liệu...");
      const analysisPrices = await updatePrices();
      if (analysisPrices) {
        const analysis = analyzePrices(analysisPrices);
        bot.sendMessage(chatId, analysis, { parse_mode: "Markdown" });
      } else {
        bot.sendMessage(
          chatId,
          "❌ Không thể lấy dữ liệu để phân tích. Vui lòng thử lại sau.",
        );
      }
      break;

    case "lich_su":
      if (Object.keys(goldPrices).length === 0) {
        bot.sendMessage(chatId, "📝 Chưa có dữ liệu lịch sử.");
        return;
      }

      let historyMessage = "📚 **LỊCH SỬ GIÁ VÀNG** 📚\n\n";

      Object.entries(goldPrices)
        .slice(-5)
        .reverse()
        .forEach(([date, prices]) => {
          historyMessage += `📅 ${date}\n`;
          Object.entries(prices).forEach(([type, data]) => {
            historyMessage += `  ${type}: Mua ${data.buyStr} | Bán ${data.sellStr}\n`;
          });
          historyMessage += "\n";
        });

      bot.sendMessage(chatId, historyMessage, { parse_mode: "Markdown" });
      break;

    case "update":
      await bot.sendMessage(chatId, "🔄 Đang cập nhật giá vàng...");
      const updatePricesResult = await updatePrices();
      if (updatePricesResult) {
        bot.sendMessage(chatId, "✅ Đã cập nhật giá vàng thành công!");
        const message = formatPriceMessage(updatePricesResult);
        bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
      } else {
        bot.sendMessage(
          chatId,
          "❌ Không thể cập nhật giá vàng. Vui lòng thử lại sau.",
        );
      }
      break;
  }
});

bot.onText(/\/gia/, async (msg) => {
  const chatId = msg.chat.id;
  await bot.sendMessage(chatId, "🔄 Đang cập nhật giá vàng...");

  const prices = await updatePrices();
  if (prices) {
    const message = formatPriceMessage(prices);
    bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
  } else {
    bot.sendMessage(
      chatId,
      "❌ Không thể lấy dữ liệu giá vàng. Vui lòng thử lại sau.",
    );
  }
});

bot.onText(/\/menu/, (msg) => {
  const chatId = msg.chat.id;
  const keyboard = {
    reply_markup: {
      inline_keyboard: [
        [
          { text: "💰 Giá vàng hiện tại", callback_data: "gia" },
          { text: "📊 Phân tích", callback_data: "phan_tich" },
        ],
        [
          { text: "📚 Lịch sử", callback_data: "lich_su" },
          { text: "🔄 Cập nhật", callback_data: "update" },
        ],
      ],
    },
  };

  bot.sendMessage(chatId, "📋 **MENU CHÍNH** 📋", {
    parse_mode: "Markdown",
    ...keyboard,
  });
});

bot.onText(/\/phan_tich/, async (msg) => {
  const chatId = msg.chat.id;
  await bot.sendMessage(chatId, "🔄 Đang phân tích dữ liệu...");

  const prices = await updatePrices();
  if (prices) {
    const analysis = analyzePrices(prices);
    bot.sendMessage(chatId, analysis, { parse_mode: "Markdown" });
  } else {
    bot.sendMessage(
      chatId,
      "❌ Không thể lấy dữ liệu để phân tích. Vui lòng thử lại sau.",
    );
  }
});

bot.onText(/\/lich_su/, (msg) => {
  const chatId = msg.chat.id;

  if (Object.keys(goldPrices).length === 0) {
    bot.sendMessage(chatId, "📝 Chưa có dữ liệu lịch sử.");
    return;
  }

  let message = "📚 **LỊCH SỬ GIÁ VÀNG** 📚\n\n";

  Object.entries(goldPrices)
    .slice(-5)
    .reverse()
    .forEach(([date, prices]) => {
      message += `📅 ${date}\n`;
      Object.entries(prices).forEach(([type, data]) => {
        message += `  ${type}: Mua ${data.buyStr} | Bán ${data.sellStr}\n`;
      });
      message += "\n";
    });

  bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
});

bot.onText(/\/update/, async (msg) => {
  const chatId = msg.chat.id;
  await bot.sendMessage(chatId, "🔄 Đang cập nhật giá vàng...");

  const prices = await updatePrices();
  if (prices) {
    bot.sendMessage(chatId, "✅ Đã cập nhật giá vàng thành công!");
    const message = formatPriceMessage(prices);
    bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
  } else {
    bot.sendMessage(
      chatId,
      "❌ Không thể cập nhật giá vàng. Vui lòng thử lại sau.",
    );
  }
});

// Handle text commands for keyboard buttons
bot.onText(/💰 Giá vàng hiện tại/, async (msg) => {
  const chatId = msg.chat.id;
  await bot.sendMessage(chatId, "🔄 Đang cập nhật giá vàng...");

  const prices = await updatePrices();
  if (prices) {
    const message = formatPriceMessage(prices);
    bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
  } else {
    bot.sendMessage(
      chatId,
      "❌ Không thể lấy dữ liệu giá vàng. Vui lòng thử lại sau.",
    );
  }
});

bot.onText(/📊 Phân tích/, async (msg) => {
  const chatId = msg.chat.id;
  await bot.sendMessage(chatId, "🔄 Đang phân tích dữ liệu...");

  const prices = await updatePrices();
  if (prices) {
    const analysis = analyzePrices(prices);
    bot.sendMessage(chatId, analysis, { parse_mode: "Markdown" });
  } else {
    bot.sendMessage(
      chatId,
      "❌ Không thể lấy dữ liệu để phân tích. Vui lòng thử lại sau.",
    );
  }
});

bot.onText(/🔄 Cập nhật/, async (msg) => {
  const chatId = msg.chat.id;
  await bot.sendMessage(chatId, "🔄 Đang cập nhật giá vàng...");

  const prices = await updatePrices();
  if (prices) {
    bot.sendMessage(chatId, "✅ Đã cập nhật giá vàng thành công!");
    const message = formatPriceMessage(prices);
    bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
  } else {
    bot.sendMessage(
      chatId,
      "❌ Không thể cập nhật giá vàng. Vui lòng thử lại sau.",
    );
  }
});

bot.onText(/📈 Theo dõi giá/, async (msg) => {
  const chatId = msg.chat.id;

  // Get price tracking analysis
  const today = new Date().toLocaleDateString("vi-VN");
  let trackingMessage = "📈 THEO DÕI GIÁ VÀNG 📈\n\n";

  if (Object.keys(goldPrices).length === 0) {
    trackingMessage += "📝 Chưa có dữ liệu để theo dõi.\n\n";
    trackingMessage += "💡 Bot sẽ tự động thu thập dữ liệu theo thời gian.";
  } else {
    // Get last 7 days for analysis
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

      // Find highest and lowest prices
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

bot.onText(/🔍 Status Bot/, async (msg) => {
  const chatId = msg.chat.id;

  // Update current status
  saveStatus();

  let statusMessage = `🔍 **STATUS BOT** 🔍\n\n`;

  // Basic info
  statusMessage += `🤖 **Bot Information:**\n`;
  statusMessage += `   Status: ${botStatus.current_status === "success" ? "✅ Running" : botStatus.current_status === "error" ? "❌ Error" : "🔄 Starting"}\n`;
  statusMessage += `   Started: ${new Date(botStatus.started_at).toLocaleString("vi-VN")}\n`;
  statusMessage += `   Uptime: ${formatUptime(botStatus.uptime_seconds)}\n\n`;

  // Cron statistics
  statusMessage += `⏰ **Cron Statistics:**\n`;
  statusMessage += `   Schedule: ${cronSchedule}\n`;
  statusMessage += `   Total runs: ${botStatus.total_cron_runs}\n`;
  statusMessage += `   Successful: ${botStatus.successful_fetches} ✅\n`;
  statusMessage += `   Failed: ${botStatus.failed_fetches} ❌\n`;
  statusMessage += `   Success rate: ${botStatus.total_cron_runs > 0 ? ((botStatus.successful_fetches / botStatus.total_cron_runs) * 100).toFixed(1) : 0}%\n\n`;

  // Last runs
  if (botStatus.last_cron_run) {
    statusMessage += `🕐 **Last Activity:**\n`;
    statusMessage += `   Last cron: ${new Date(botStatus.last_cron_run).toLocaleString("vi-VN")}\n`;
    if (botStatus.last_successful_fetch) {
      statusMessage += `   Last success: ${new Date(botStatus.last_successful_fetch).toLocaleString("vi-VN")}\n`;
    }
    statusMessage += `\n`;
  }

  // Errors
  if (botStatus.errors.length > 0) {
    statusMessage += `❌ **Recent Errors (${botStatus.errors.length}):**\n`;
    botStatus.errors.slice(-3).forEach((error, index) => {
      statusMessage += `   ${index + 1}. ${new Date(error.timestamp).toLocaleTimeString("vi-VN")}: ${error.error}\n`;
    });
    statusMessage += `\n`;
  }

  // Data statistics
  statusMessage += `📊 **Data Statistics:**\n`;
  statusMessage += `   Days tracked: ${Object.keys(goldPrices).length}\n`;

  // Check data files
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

  // Send initial message
  const initialMessage = await bot.sendMessage(
    chatId,
    "🔄 **Starting Live Monitor...** 🔄\n\n⏳ Initializing real-time status tracking...",
  );

  // Start live monitoring
  let monitorCount = 0;
  const maxMonitors = 10; // Monitor for 10 cycles

  const monitorInterval = setInterval(async () => {
    monitorCount++;

    // Update status
    saveStatus();

    // Calculate time since last cron
    let timeSinceLastCron = "N/A";
    if (botStatus.last_cron_run) {
      const lastCronTime = new Date(botStatus.last_cron_run);
      const now = new Date();
      const diffSeconds = Math.floor((now - lastCronTime) / 1000);
      timeSinceLastCron = `${diffSeconds}s ago`;
    }

    // Create live status message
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

    // Update the message
    try {
      await bot.editMessageText(liveMessage, {
        chat_id: chatId,
        message_id: initialMessage.message_id,
      });
    } catch (error) {
      // Message might be deleted, stop monitoring
      clearInterval(monitorInterval);
      return;
    }

    // Stop after max monitors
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
  }, 5000); // Update every 5 seconds
});

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  } else if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else {
    return `${minutes}m`;
  }
}

bot.onText(/\/menu/, (msg) => {
  const chatId = msg.chat.id;
  const keyboard = {
    reply_markup: {
      keyboard: [
        ["💰 Giá vàng hiện tại", "📊 Phân tích"],
        ["📚 Lịch sử", "🔄 Cập nhật"],
        ["📈 Theo dõi giá", "🔍 Status Bot"],
        ["📊 Live Monitor", "⚙️ Cài đặt"],
      ],
      resize_keyboard: true,
      one_time_keyboard: false,
    },
  };

  bot.sendMessage(chatId, "📋 **MENU CHÍNH** 📋", {
    parse_mode: "Markdown",
    ...keyboard,
  });
});

// Auto update prices with cron schedule
console.log(`🕐 Starting auto price updates with schedule: ${cronSchedule}`);
cron.schedule(cronSchedule, async () => {
  console.log("⏰ Running scheduled price update...");
  const prices = await updatePrices();
  if (prices) {
    console.log("✅ Auto price update successful");
    console.log(
      `💰 Current prices - Buy: ${prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"].buyStr}, Sell: ${prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"].sellStr}`,
    );

    // Track price changes
    const today = new Date().toLocaleDateString("vi-VN");
    const currentPrice = prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"];

    // Get previous prices for comparison
    const previousDates = Object.keys(goldPrices).slice(-2);
    if (previousDates.length > 0) {
      const previousDate = previousDates[previousDates.length - 1];
      const previousPrice =
        goldPrices[previousDate]["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"];

      if (previousPrice) {
        const buyChange = currentPrice.buy - previousPrice.buy;
        const sellChange = currentPrice.sell - previousPrice.sell;

        if (buyChange !== 0 || sellChange !== 0) {
          console.log(`📈 Price changes detected:`);
          console.log(
            `   Buy: ${buyChange > 0 ? "+" : ""}${buyChange.toLocaleString("vi-VN")} VNĐ`,
          );
          console.log(
            `   Sell: ${sellChange > 0 ? "+" : ""}${sellChange.toLocaleString("vi-VN")} VNĐ`,
          );
        }
      }
    }
  } else {
    console.log("❌ Auto price update failed");
  }
});

// Keep the existing fixed schedules for backward compatibility
cron.schedule("0 8 * * *", async () => {
  console.log("🌅 Running morning price update at 8:00");
  const prices = await updatePrices();
  if (prices) {
    console.log("✅ Morning price update completed");
  }
});

cron.schedule("0 12 * * *", async () => {
  console.log("☀️ Running noon price update at 12:00");
  const prices = await updatePrices();
  if (prices) {
    console.log("✅ Noon price update completed");
  }
});

cron.schedule("0 18 * * *", async () => {
  console.log("🌆 Running evening price update at 18:00");
  const prices = await updatePrices();
  if (prices) {
    console.log("✅ Evening price update completed");
  }
});

bot.on("polling_error", (error) => {
  console.error("Polling error:", error);
});

console.log("🤖 Gold Price Tracking Bot started...");
loadPrices();
loadStatus();
updateStatus("starting");
