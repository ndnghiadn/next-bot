require("dotenv").config();
const TelegramBot = require("node-telegram-bot-api");
const cron = require("node-cron");
const fs = require("fs");

const token = process.env.TELEGRAM_BOT_TOKEN;
const cronSchedule = process.env.CRON_SCHEDULE || "*/1 * * * *";
const bot = new TelegramBot(token, { polling: true });

const DATA_FILE = "./gold_prices.json";
const STATUS_FILE = "./data/bot_status.json";
const GAME_FILE = "./data/game_history.json";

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

let gameHistory = {};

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

function loadGameHistory() {
  try {
    if (fs.existsSync(GAME_FILE)) {
      const data = fs.readFileSync(GAME_FILE, "utf8");
      gameHistory = JSON.parse(data);
      console.log("Loaded game history from file");
    }
  } catch (error) {
    console.error("Error loading game history:", error);
  }
}

function saveStatus() {
  try {
    botStatus.uptime_seconds = Math.floor(
      (Date.now() - new Date(botStatus.started_at)) / 1000,
    );

    if (!fs.existsSync("./data")) {
      fs.mkdirSync("./data");
    }

    fs.writeFileSync(STATUS_FILE, JSON.stringify(botStatus, null, 2));
  } catch (error) {
    console.error("Error saving status:", error);
  }
}

function saveGameHistory() {
  try {
    if (!fs.existsSync("./data")) {
      fs.mkdirSync("./data");
    }

    fs.writeFileSync(GAME_FILE, JSON.stringify(gameHistory, null, 2));
  } catch (error) {
    console.error("Error saving game history:", error);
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

    if (botStatus.errors.length > 10) {
      botStatus.errors = botStatus.errors.slice(-10);
    }
  }

  botStatus.total_cron_runs++;
  saveStatus();
}

module.exports = {
  bot,
  goldPrices,
  lastPrices,
  botStatus,
  gameHistory,
  cronSchedule,
  loadPrices,
  loadStatus,
  loadGameHistory,
  saveStatus,
  saveGameHistory,
  updateStatus,
  DATA_FILE,
  STATUS_FILE,
  GAME_FILE,
};
