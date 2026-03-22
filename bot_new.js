const { bot, goldPrices, updateStatus } = require("./src/config");
const { fetchBTMCPrices, savePrices } = require("./src/goldService");
const cron = require("node-cron");

async function updatePrices() {
  return new Promise(async (resolve, reject) => {
    try {
      console.log("Updating gold prices...");
      const prices = await fetchBTMCPrices();

      if (prices && Object.keys(prices).length > 0) {
        const today = new Date().toLocaleDateString("vi-VN");
        goldPrices[today] = prices;
        savePrices(goldPrices, process.env.CRON_SCHEDULE || "*/1 * * * *");
        updateStatus("success");

        const previousDate = new Date();
        previousDate.setDate(previousDate.getDate() - 1);
        const previousDateStr = previousDate.toLocaleDateString("vi-VN");

        if (goldPrices[previousDateStr]) {
          const previousPrice =
            goldPrices[previousDateStr]["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"];
          const currentPrice = prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"];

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

        console.log("Prices updated successfully");
        resolve(prices);
      } else {
        updateStatus("error", new Error("No prices found"));
        console.log("No prices found");
        resolve(null);
      }
    } catch (error) {
      updateStatus("error", error);
      console.error("Error updating prices:", error.message);
      resolve(null);
    }
  });
}

console.log(
  `🕐 Starting auto price updates with schedule: ${process.env.CRON_SCHEDULE || "*/1 * * * *"}`,
);
cron.schedule(process.env.CRON_SCHEDULE || "*/1 * * * *", async () => {
  console.log("⏰ Running scheduled price update...");
  const prices = await updatePrices();
  if (prices) {
    console.log("✅ Auto price update successful");
    console.log(
      `💰 Current prices - Buy: ${prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"].buyStr}, Sell: ${prices["VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9"].sellStr}`,
    );
  } else {
    console.log("❌ Auto price update failed");
  }
});

cron.schedule("0 8 * * *", async () => {
  console.log("🌅 Morning price update completed");
});

cron.schedule("0 12 * * *", async () => {
  console.log("☀️ Noon price update completed");
});

cron.schedule("0 18 * * *", async () => {
  console.log("🌆 Evening price update completed");
});

bot.on("polling_error", (error) => {
  console.error("Polling error:", error);
});

console.log("🤖 Gold Price Tracking Bot started...");
require("./src/config").loadPrices();
require("./src/config").loadStatus();
require("./src/config").loadGameHistory();
require("./src/config").updateStatus("starting");

require("./src/handlers");
require("./src/menu_new");
