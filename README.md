# Telegram Gold Price Tracking Bot

Bot Telegram chuyên theo dõi và phân tích giá vàng tại Việt Nam, lấy dữ liệu từ BTMC (Vàng 999.9).

## Tính năng

- 🏆 Theo dõi giá vàng 999.9 từ BTMC
- 📊 Phân tích giá vàng hàng ngày
- 📈 So sánh với giá trung bình 7 ngày
- 🕐 Tự động cập nhật giá (cấu hình được)
- 📚 Lưu lịch sử giá vàng
- 💬 Giao diện Telegram thân thiện

## Cài đặt

1. Clone repository:
```bash
git clone <repository-url>
cd next-bot
```

2. Cài đặt dependencies:
```bash
npm install
```

3. Tạo file `.env` từ file mẫu:
```bash
cp .env.example .env
```

4. Cấu hình bot token và cron schedule trong file `.env`:
```
TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here
CRON_SCHEDULE=*/1 * * * *
```

## Cron Schedule Configuration

Bot hỗ trợ tùy chỉnh cron schedule trong file `.env`:

### Các ví dụ cron schedule:
- `*/1 * * * *` - Mỗi 1 phút (mặc định)
- `*/5 * * * *` - Mỗi 5 phút
- `0 */1 * * *` - Mỗi 1 giờ
- `0 */2 * * *` - Mỗi 2 giờ
- `0 8,12,18 * * *` - Vào lúc 8:00, 12:00, 18:00 mỗi ngày
- `0 8 * * *` - Mỗi ngày lúc 8:00
- `30 9 * * 1-5` - 9:30 sáng từ thứ 2 đến thứ 6

### Định dạng Cron:
```
* * * * *
│ │ │ │ │
│ │ │ │ └─── Thứ trong tuần (0-7, 0 và 7 là Chủ nhật)
│ │ │ └───── Tháng (1-12)
│ │ └─────── Ngày (1-31)
│ └───────── Giờ (0-23)
└─────────── Phút (0-59)
```

5. Chạy bot:
```bash
npm start
```

## Lệnh sử dụng

- `/start` - Hiển thị menu chính với inline keyboard
- `/menu` - Hiển thị menu inline
- `/gia` - Xem giá vàng hiện tại
- `/phan_tich` - Xem phân tích giá vàng
- `/lich_su` - Xem lịch sử giá vàng
- `/update` - Cập nhật giá vàng thủ công

## Cấu trúc dự án

```
next-bot/
├── bot.js              # Main bot file
├── package.json        # Dependencies
├── .env.example        # Environment variables template
├── .env                # Environment variables (không commit)
├── README.md           # Documentation
└── gold_prices.json    # Historical price data (auto-generated)
```

## Dependencies

- `node-telegram-bot-api` - Telegram Bot API
- `axios` - HTTP client
- `cheerio` - HTML parsing
- `node-cron` - Scheduled tasks
- `dotenv` - Environment variables

## Nguồn dữ liệu

- **BTMC** (https://btmc.vn/) - Giá vàng 999.9 chính thức

## Auto Update Features

- **Configurable cron schedule** - Tự đặt thời gian cập nhật
- **Fixed schedules** - Vẫn giữ 8:00, 12:00, 18:00 để tương thích
- **Database logging** - Tự động lưu vào gold_prices.json
- **Console logging** - Hiển thị log chi tiết

## Log Messages

Bot sẽ hiển thị các log message:
- `🕐 Starting auto price updates with schedule: */1 * * * *`
- `⏰ Running scheduled price update...`
- `✅ Auto price update successful`
- `💰 Current prices - Buy: 16.860, Sell: 17.160`

## Lưu ý

- Bot tự động lưu lịch sử giá vào file `gold_prices.json`
- Dữ liệu được cập nhật theo cron schedule
- Bot có thể xử lý nhiều người dùng cùng lúc
- Cron schedule có thể tùy chỉnh trong file `.env`

## License

ISC
