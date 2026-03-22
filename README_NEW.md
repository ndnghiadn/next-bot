# 🤖 Gold Price & Chess Bot - Refactored Version

## 📁 Project Structure
```
x:\next-bot\
├── bot_new.js              # Main entry point
├── src\
│   ├── config.js           # Bot configuration & global variables
│   ├── goldService.js      # Gold price fetching & saving
│   ├── chessGame.js       # Chess game logic & history
│   ├── handlers.js         # Telegram command handlers
│   └── menu.js            # Menu & status monitoring
├── data\                  # Data storage
│   ├── gold_prices.json
│   ├── bot_status.json
│   └── game_history.json
└── package.json
```

## 🎮 Features

### 💰 Gold Price Tracking
- **Real-time BTMC price scraping**
- **Smart data saving** (only on price changes)
- **AI-ready data format** with metadata
- **Historical analysis** (7-day trends)
- **Price change notifications**

### 🎮 Cờ Tướng Game
- **3 difficulty modes**: Dễ, Trung bình, Khó
- **Beautiful Unicode board** with colored pieces
- **Move validation** and game rules
- **Game history** tracking (last 10 games)
- **Persistent sessions** per chat

### 📊 Monitoring & Status
- **Real-time bot status** monitoring
- **Cron job statistics** with success rates
- **Live monitoring** with 5-second updates
- **Error tracking** and logging
- **Uptime tracking**

## 🚀 Commands

### 📋 Main Menu
```
💰 Giá vàng hiện tại    📊 Phân tích
📚 Lịch sử             🔄 Cập nhật
📈 Theo dõi giá        🔍 Status Bot
📊 Live Monitor        🎮 Cờ Tướng
⚙️ Cài đặt
```

### 🎮 Chess Commands
- **🎮 Cờ Tướng** - Start new game
- **🎯 Dễ** - Easy mode
- **⚖️ Trung bình** - Medium mode  
- **🔥 Khó** - Hard mode
- **📜 Lịch sử** - Game history
- **🔙 Quay lại** - Back to main menu
- **Moves**: `a4 b5` format (algebraic notation)

### 📊 Monitoring Commands
- **🔍 Status Bot** - Bot status & statistics
- **📊 Live Monitor** - Real-time monitoring (10 cycles)
- **📈 Theo dõi giá** - 7-day price analysis

## 🎯 Game Features

### Chess Board Display
```
🏁 BẢN ĐỒ CỜ TƯỚNG 🏁

   a b c d e f g h i
10 ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜
 9 ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜
 8 ⬜ 🔴砲 ⬜ ⬜ ⬜ ⬜ 🔴砲 ⬜ ⬜
 7 🔴兵 ⬜ 🔴兵 ⬜ 🔴兵 ⬜ 🔴兵 ⬜ 🔴兵
 6 ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜
 5 ⬜ ⚫炮 ⬜ ⬜ ⬜ ⬜ ⚫炮 ⬜ ⬜
 4 ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜
 3 ⚫兵 ⬜ ⚫兵 ⬜ ⚫兵 ⬜ ⚫兵 ⬜ ⚫兵
 2 ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜ ⬜
 1 ⚫车 ⚫马 ⚫相 ⚫仕 ⚫帅 ⚫仕 ⚫相 ⚫马 ⚫车
```

### Game History
- **Automatic saving** after each game
- **Last 10 games** stored per user
- **Statistics**: mode, winner, moves, duration
- **Timestamp** tracking

## 📈 Data Features

### AI-Ready Format
```json
{
  "date": "22/3/2026",
  "timestamp": "2026-03-22T12:51:01.450Z",
  "source": "BTMC",
  "gold_type": "VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9",
  "prices": {
    "buy": 16860,
    "sell": 17160,
    "buyStr": "16.860",
    "sellStr": "17.160"
  },
  "metadata": {
    "currency": "VND",
    "unit": "chỉ",
    "purity": "999.9",
    "provider": "BẢO TÍN MINH CHÂU",
    "location": "Vietnam",
    "update_frequency": "*/60 * * * *"
  },
  "analysis_ready": true
}
```

## 🔧 Configuration

### Environment Variables
```env
TELEGRAM_BOT_TOKEN=your_token_here
CRON_SCHEDULE=*/60 * * * *
```

### Cron Schedules
- `*/1 * * * *` - Mỗi phút
- `*/5 * * * *` - Mỗi 5 phút  
- `*/60 * * * *` - Mỗi giờ
- `0 8,12,18 * * *` - 8:00, 12:00, 18:00

## 🚀 Deployment

### Development
```bash
npm run dev    # With nodemon (auto-reload)
npm start      # Production
```

### PM2 Production
```bash
pm2 start bot_new.js --name "gold-chess-bot"
pm2 save
pm2 startup
```

## 📊 Monitoring

### Live Monitor Features
- **5-second refresh** rate
- **10 update cycles** 
- **Real-time cron tracking**
- **Auto-stop** after completion
- **Status persistence**

### Bot Status Tracking
- **Uptime calculation**
- **Success/failure rates**
- **Error logging** (last 10)
- **Data file statistics**
- **Cron activity monitoring**

## 🎨 UI/UX Features

### Beautiful Interface
- **Unicode chess pieces** with color coding
- **Emoji indicators** for status
- **Formatted price displays**
- **Interactive keyboards**
- **Progress indicators**

### User Experience
- **Intuitive move notation** (a4 b5)
- **Game persistence** per chat
- **Historical tracking**
- **Error handling** with helpful messages
- **Responsive design**

## 📝 Maintenance

### Modular Architecture
- **Separate modules** for easy maintenance
- **Clear separation** of concerns
- **Reusable components**
- **Easy testing**
- **Scalable structure**

### Data Management
- **Automatic cleanup** (keep last 10 games)
- **Smart saving** (only on changes)
- **Index generation** for data files
- **Error recovery**

---

**🚀 Ready for production with PM2 deployment!**
