# Gold Price Data for AI Analysis

Thư mục này chứa dữ liệu giá vàng hàng ngày được thu thập tự động từ BTMC để phục vụ cho việc phân tích bằng AI.

## Cấu trúc Data

### 📁 Daily Files
Mỗi ngày sẽ có một file riêng với định dạng: `{DD-MM-YYYY}_gold_prices.json`

**Ví dụ:** `22-3-2026_gold_prices.json`

### 📄 File Structure
Mỗi file chứa **array của các data points** theo thời gian:

```json
[
  {
    "date": "22/3/2026",
    "timestamp": "2026-03-22T12:34:01.569Z",
    "source": "BTMC",
    "gold_type": "VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9",
    "prices": {
      "buy": 16860,
      "sell": 17160,
      "buyStr": "16.860",
      "sellStr": "17.160",
      "timestamp": "2026-03-22T12:34:01.569Z"
    },
    "metadata": {
      "currency": "VND",
      "unit": "chỉ",
      "purity": "999.9",
      "provider": "BẢO TÍN MINH CHÂU",
      "location": "Vietnam",
      "update_frequency": "*/1 * * * *"
    },
    "analysis_ready": true
  },
  {
    "date": "22/3/2026",
    "timestamp": "2026-03-22T12:35:01.123Z",
    "source": "BTMC",
    "gold_type": "VÀNG MIẾNG BẢO TÍN MINH CHÂU 999.9",
    "prices": {
      "buy": 16860,
      "sell": 17160,
      "buyStr": "16.860",
      "sellStr": "17.160",
      "timestamp": "2026-03-22T12:35:01.123Z"
    },
    "metadata": {
      "currency": "VND",
      "unit": "chỉ",
      "purity": "999.9",
      "provider": "BẢO TÍN MINH CHÂU",
      "location": "Vietnam",
      "update_frequency": "*/1 * * * *"
    },
    "analysis_ready": true
  }
]
```

### 📋 Index File
`index.json` chứa danh sách tất cả các file data:

```json
{
  "last_updated": "2026-03-22T12:34:01.569Z",
  "total_days": 7,
  "files": [
    {
      "file": "16-3-2026_gold_prices.json",
      "date": "16/3/2026",
      "path": "./data/16-3-2026_gold_prices.json"
    }
  ],
  "source": "BTMC Gold Price Bot",
  "description": "Daily gold price data for AI analysis"
}
```

## 🔍 Data Fields Explanation

| Field | Description | Type |
|-------|-------------|------|
| `date` | Ngày thu thập (DD/MM/YYYY) | String |
| `timestamp` | Thời gian thu thập (ISO 8601) | String |
| `source` | Nguồn dữ liệu | String |
| `gold_type` | Loại vàng | String |
| `prices.buy` | Giá mua vào (VNĐ) | Number |
| `prices.sell` | Giá bán ra (VNĐ) | Number |
| `prices.buyStr` | Giá mua (format string) | String |
| `prices.sellStr` | Giá bán (format string) | String |
| `metadata.currency` | Đơn vị tiền tệ | String |
| `metadata.unit` | Đơn vị trọng lượng | String |
| `metadata.purity` | Độ tinh khiết | String |
| `metadata.provider` | Nhà cung cấp | String |
| `metadata.location` | Địa điểm | String |
| `metadata.update_frequency` | Tần suất cập nhật | String |
| `analysis_ready` | Đã sẵn sàng cho AI | Boolean |

## 🤖 AI Usage Examples

### Python Example:
```python
import json
import os
from datetime import datetime
import pandas as pd

# Load all gold price data
def load_gold_data():
    data_dir = './data'
    all_data = []
    
    for file in sorted(os.listdir(data_dir)):
        if file.endswith('_gold_prices.json'):
            with open(os.path.join(data_dir, file), 'r') as f:
                daily_data = json.load(f)
                # File là array của các data points
                all_data.extend(daily_data)
    
    return all_data

# Convert to DataFrame for analysis
def create_dataframe(data):
    df = pd.DataFrame(data)
    df['timestamp'] = pd.to_datetime(df['timestamp'])
    df['buy_price'] = df['prices'].apply(lambda x: x['buy'])
    df['sell_price'] = df['prices'].apply(lambda x: x['sell'])
    return df

# Analyze intraday patterns
def analyze_intraday_patterns(df):
    df['hour'] = df['timestamp'].dt.hour
    df['minute'] = df['timestamp'].dt.minute
    
    hourly_avg = df.groupby('hour').agg({
        'buy_price': ['mean', 'std'],
        'sell_price': ['mean', 'std']
    }).round(2)
    
    print("Hourly Price Patterns:")
    print(hourly_avg)
    
    return hourly_avg

# Usage
data = load_gold_data()
df = create_dataframe(data)
patterns = analyze_intraday_patterns(df)
```

### JavaScript/Node.js Example:
```javascript
const fs = require('fs');
const path = require('path');

// Load all data files
function loadAllData() {
    const dataDir = './data';
    const files = fs.readdirSync(dataDir)
        .filter(file => file.endsWith('_gold_prices.json'))
        .sort();
    
    let allData = [];
    
    files.forEach(file => {
        const content = fs.readFileSync(path.join(dataDir, file), 'utf8');
        const dailyData = JSON.parse(content);
        // Mỗi file là array, merge tất cả
        allData = allData.concat(dailyData);
    });
    
    return allData;
}

// Analyze intraday volatility
function analyzeIntradayVolatility(data) {
    const groupedByHour = {};
    
    data.forEach(point => {
        const hour = new Date(point.timestamp).getHours();
        
        if (!groupedByHour[hour]) {
            groupedByHour[hour] = [];
        }
        
        groupedByHour[hour].push(point.prices.buy);
    });
    
    const volatility = {};
    Object.keys(groupedByHour).forEach(hour => {
        const prices = groupedByHour[hour];
        const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
        const variance = prices.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / prices.length;
        const stdDev = Math.sqrt(variance);
        
        volatility[hour] = {
            hour: parseInt(hour),
            avgPrice: mean,
            volatility: stdDev,
            dataPoints: prices.length
        };
    });
    
    return volatility;
}

// Usage
const allData = loadAllData();
console.log(`Total data points: ${allData.length}`);
const volatility = analyzeIntradayVolatility(allData);
console.log('Hourly volatility:', volatility);
```

## 📊 Data Analysis Ideas

### 1. **Intraday Analysis**
- Phân tích giá theo giờ trong ngày
- Tìm giờ cao điểm/thấp điểm
- Đo lường biến động theo giờ

### 2. **Real-time Monitoring**
- Detect sudden price changes
- Alert khi có biến động lớn
- Track price stability

### 3. **Pattern Recognition**
- Xác định các mẫu lặp lại
- Phân tích theo ngày trong tuần
- Tìm seasonal patterns

### 4. **Volatility Analysis**
- Đo lường độ biến động
- So sánh volatility các giờ
- Risk assessment

### 5. **Price Prediction**
- Time series forecasting
- Machine learning models
- Real-time prediction

## 🔄 Update Frequency

- **Default**: Mỗi 1 phút (`*/1 * * * *`)
- **Customizable**: Thay đổi trong file `.env`
- **Data Format**: Array của timestamps theo thời gian thực

## 📈 Data Quality

- **High Frequency**: Mỗi phút một data point
- **Real-time**: Timestamp chính xác đến giây
- **Consistent**: Định dạng đồng nhất
- **Complete**: Full metadata cho AI analysis
- **Append Mode**: Không mất data cũ

## 🛠️ Technical Notes

- Files được append thay vì overwrite
- Mỗi file là array của các data points
- Timestamp theo ISO 8601 để dễ sort
- Metadata đầy đủ để AI hiểu context
- Tự động tạo index để track files

## 📞 Data Points per Day

Với cron `*/1 * * * *` (mỗi phút):
- **1,440 data points** mỗi ngày
- **10,080 data points** mỗi tuần
- **43,200 data points** mỗi tháng

## 🎯 AI Advantages

1. **High Resolution**: Data chi tiết theo phút
2. **Time Series**: Perfect cho time series analysis
3. **Real-time**: Live data streams
4. **Structured**: JSON format dễ parse
5. **Metadata**: Context đầy đủ
6. **Scalable**: Có thể handle nhiều ngày data

## 📞 Support

Nếu có vấn đề về data, liên hệ maintainer của bot hoặc kiểm tra log của bot.
