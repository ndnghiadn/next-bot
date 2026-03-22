const axios = require("axios");
const cheerio = require("cheerio");
const fs = require("fs");

const GOLD_KEY = "VANG MIENG BAO TIN MINH CHAU 999.9";

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function extractPriceNumbers(text) {
  const matches = String(text || "").match(/\d[\d.,]*/g) || [];
  return matches
    .map((raw) => Number(raw.replace(/[.,]/g, "")))
    .filter((num) => Number.isFinite(num) && num >= 10000 && num <= 999999999);
}

function buildPriceObject(buy, sell) {
  return {
    buy,
    sell,
    buyStr: buy.toLocaleString("vi-VN"),
    sellStr: sell.toLocaleString("vi-VN"),
    timestamp: new Date().toISOString(),
  };
}

function parsePricesFromHtml(html) {
  const $ = cheerio.load(html);
  let detected = null;

  $("table tr").each((_, row) => {
    if (detected) return;

    const cells = $(row)
      .find("td,th")
      .map((__, cell) => $(cell).text().trim())
      .get()
      .filter(Boolean);

    if (cells.length < 2) {
      return;
    }

    const normalizedRow = normalizeText(cells.join(" "));
    const looksLikeTarget =
      normalizedRow.includes("VANG MIENG") &&
      normalizedRow.includes("BAO TIN MINH CHAU") &&
      normalizedRow.includes("999.9");

    if (!looksLikeTarget) {
      return;
    }

    const values = extractPriceNumbers(cells.join(" "));
    if (values.length < 2) {
      return;
    }

    const sorted = values.sort((a, b) => b - a);
    const sell = sorted[0];
    const buy = sorted[1];

    if (sell >= buy) {
      detected = buildPriceObject(buy, sell);
    }
  });

  if (!detected) {
    const textValues = extractPriceNumbers($.text());
    if (textValues.length >= 2) {
      const sorted = textValues.sort((a, b) => b - a);
      const sell = sorted[0];
      const buy = sorted[1];
      if (sell >= buy) {
        detected = buildPriceObject(buy, sell);
      }
    }
  }

  return detected ? { [GOLD_KEY]: detected } : {};
}

async function fetchBTMCPrices() {
  try {
    const response = await axios.get("https://btmc.vn/", {
      timeout: 20000,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    const prices = parsePricesFromHtml(response.data);
    if (Object.keys(prices).length === 0) {
      throw new Error("Khong tim thay gia vang hop le tren BTMC");
    }

    return prices;
  } catch (error) {
    console.error("Error fetching BTMC prices:", error.message);
    throw error;
  }
}

function savePrices(goldPrices, cronSchedule) {
  try {
    fs.writeFileSync("./gold_prices.json", JSON.stringify(goldPrices, null, 2));

    const today = new Date().toLocaleDateString("vi-VN");
    const newPriceData = goldPrices[today]?.[GOLD_KEY];
    if (!newPriceData) {
      return;
    }

    const dailyDataFile = `./data/${today.replace(/\//g, "-")}_gold_prices.json`;

    if (!fs.existsSync("./data")) {
      fs.mkdirSync("./data");
    }

    let existingData = [];
    if (fs.existsSync(dailyDataFile)) {
      try {
        const existingJson = JSON.parse(fs.readFileSync(dailyDataFile, "utf8"));
        existingData = Array.isArray(existingJson) ? existingJson : [existingJson];
      } catch (error) {
        existingData = [];
      }
    }

    const aiData = {
      date: today,
      timestamp: new Date().toISOString(),
      source: "BTMC",
      gold_type: GOLD_KEY,
      prices: newPriceData,
      metadata: {
        currency: "VND",
        unit: "chi",
        purity: "999.9",
        provider: "Bao Tin Minh Chau",
        location: "Vietnam",
        update_frequency: cronSchedule,
      },
      analysis_ready: true,
    };

    const previous = existingData[existingData.length - 1];
    const shouldAddData =
      !previous ||
      previous.prices.buy !== newPriceData.buy ||
      previous.prices.sell !== newPriceData.sell;

    if (shouldAddData) {
      existingData.push(aiData);
      fs.writeFileSync(dailyDataFile, JSON.stringify(existingData, null, 2));
    }

    updateDataIndex();
  } catch (error) {
    console.error("Error saving prices:", error);
  }
}

function updateDataIndex() {
  try {
    if (!fs.existsSync("./data")) {
      return;
    }

    const dataFiles = fs
      .readdirSync("./data")
      .filter((file) => file.endsWith("_gold_prices.json"))
      .sort();

    const index = {
      last_updated: new Date().toISOString(),
      total_days: dataFiles.length,
      files: dataFiles.map((file) => ({
        file,
        date: file.replace("_gold_prices.json", "").replace(/-/g, "/"),
        path: `./data/${file}`,
      })),
      source: "BTMC Gold Price Bot",
      description: "Daily gold price data",
    };

    fs.writeFileSync("./data/index.json", JSON.stringify(index, null, 2));
  } catch (error) {
    console.error("Error updating data index:", error);
  }
}

module.exports = {
  GOLD_KEY,
  fetchBTMCPrices,
  savePrices,
  updateDataIndex,
};
