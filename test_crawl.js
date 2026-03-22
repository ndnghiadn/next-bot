const axios = require("axios");
const cheerio = require("cheerio");

async function testCrawl() {
  try {
    console.log("Testing BTMC website crawl...");
    const url = "https://btmc.vn/";
    const response = await axios.get(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
      },
    });

    console.log("Response status:", response.status);
    console.log("Response length:", response.data.length);

    const $ = cheerio.load(response.data);
    console.log("Tables found:", $("table").length);

    // Tìm tất cả các bảng
    $("table").each((tableIndex, table) => {
      console.log(`\n=== TABLE ${tableIndex} ===`);
      const $table = $(table);
      const $rows = $table.find("tr");

      $rows.each((rowIndex, row) => {
        const $row = $(row);
        const $cells = $row.find("td");

        if ($cells.length >= 3) {
          const type = $cells.eq(0).text().trim();
          const buy = $cells.eq(1).text().trim();
          const sell = $cells.eq(2).text().trim();

          console.log(`Row ${rowIndex}: "${type}" | "${buy}" | "${sell}"`);
        }
      });
    });

    // Tìm theo text
    console.log("\n=== TEXT SEARCH ===");
    const bodyText = response.data;
    const goldPattern = /VÀNG\s+MIẾNG[^0-9]*?(\d+)\s+(\d+)/gi;
    const matches = bodyText.match(goldPattern);
    console.log("Pattern matches:", matches);

    // Tìm tất cả các số có 4-5 chữ số
    const numberPattern = /\b(\d{4,5})\b/g;
    const numbers = bodyText.match(numberPattern);
    console.log("Numbers found:", numbers ? numbers.slice(0, 20) : "None");
  } catch (error) {
    console.error("Error:", error.message);
  }
}

testCrawl();
