<div align="center">

# ✨ AIGC Experience

**一张照片，百种风格 · One photo, every style**

上传 / 摄像头拍照 → 选择风格 → 火山方舟 Seedream 生成 → 编号入库取图。

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Python](https://img.shields.io/badge/python-3.10+-green.svg)](https://www.python.org/)
![FastAPI](https://img.shields.io/badge/backend-FastAPI-009688.svg)
![Frontend](https://img.shields.io/badge/frontend-HTML%20+%20Tailwind-6366f1.svg)
![Ark](https://img.shields.io/badge/AI-Volcengine%20Ark%20Seedream-orange.svg)

</div>

---

## 这是什么

面向活动 / 体验场景的「照片变身」小应用：

- 上传照片，或**调用系统摄像头拍照**
- 内置 **23 种**风格（提示词写在 `styles.yaml`，用户无需手写）
- 使用**火山方舟** `doubao-seedream` 做图生图（OpenAI 兼容接口）
- 生成后展示**结果图 + 照片编号**（不再与原图对比）
- 编号写入 **SQLite**，主页底部「我要取图」可按编号查询下载
- 未配置 API Key 时自动进入**演示模式**（本地 Pillow 滤镜）

## 快速开始

```bash
cd aigc-experience
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # 按需填写 ARK_API_KEY
python run.py
```

打开 <http://localhost:8000>

- 生成页：`/`
- 取图页：`/pickup`

### 配置真实生成（火山方舟）

1. 在 [方舟 API Key 管理](https://console.volcengine.com/ark/region:ark+cn-beijing/apiKey) 创建 Key  
2. 开通并确认模型可用（默认 `doubao-seedream-5-0-flash-260915`）  
3. 编辑 `.env`：

```bash
ARK_API_KEY=你的方舟APIKey
ARK_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
ARK_MODEL=doubao-seedream-5-0-flash-260915
ARK_SIZE=2K
ARK_WATERMARK=true
PORT=8000
```

4. 重启服务；页面右上角显示「Seedream 生成」即为真实模式。

> 若提示用量上限 / 安全体验模式，请到方舟控制台调整模型开通与限额。

## 照片编号规则

生成成功后会分配 **15 位**编号：

| 段 | 位数 | 含义 | 示例 |
|---|---|---|---|
| 日期 | 8 | `YYYYMMDD` | `20261208` |
| 风格 | 3 | 风格编号 `001`–`023` | `008`（乐高） |
| 序号 | 4 | 当日该风格第 n 位用户 | `0001` |

完整示例：`202612080080001`

取图页会展示今日日期、编号规则说明，以及全部风格编号一览。

数据位置：

- 数据库：`data/aigc_experience.db`
- 图片文件：按 **年 / 月 / 风格** 分层存放，例如：

```text
output/
└── 2026/
    └── 12/
        └── lego/
            └── 202612080080001.jpg
```

数据库 `photos.file_name` 存相对路径（如 `2026/12/lego/202612080080001.jpg`）。

可用 [DB Browser for SQLite](https://sqlitebrowser.org) 打开数据库可视化查看。

## 风格与提示词

提示词库在 **`styles.yaml`**，按文件顺序对应风格编号：

| 编号 | 分类 | 风格 |
|---|---|---|
| 001–005 | 动漫 | 日漫·新海诚 / 吉卜力 / Q版 / 日系漫画 / 像素 |
| 006–010 | 影视/3D | 皮克斯 / 黏土 / 乐高 / 潮玩手办 / 3D渲染 |
| 011–014 | 艺术 | 油画 / 水彩 / 素描 / 浮世绘 |
| 015–017 | 科幻 | 赛博朋克 / 机器人 / 机甲 |
| 018–020 | 古风 | 国风写真 / 汉服 / 水墨 |
| 021–023 | 趣味 | 猫咪 / 布偶娃娃 / 黄金雕像 |

新增风格：在 `styles.yaml` 末尾追加即可（编号按顺序自动递增）：

```yaml
- id: mystyle
  emoji: 🎨
  category: art
  name_zh: 我的风格
  name_en: My Style
  desc_zh: 一句话描述
  desc_en: one-line description
  prompt: "A {subject} in my style, [关键词]"
  params: { scale: 0.7 }
```

`{subject}` 生成时会替换为 `this person`。

## 项目结构

```
aigc-experience/
├── backend/
│   ├── main.py          # FastAPI 路由、风格编号、取图 API
│   ├── providers.py     # Ark Seedream + MockProvider
│   ├── db.py            # SQLite 编号分配与查询
│   └── config.py        # 环境变量
├── frontend/
│   ├── index.html       # 生成页（上传/摄像头/风格/结果）
│   └── pickup.html      # 取图页（编号查询/重制/风格编号一览）
├── styles.yaml          # 23 种风格提示词
├── data/aigc_experience.db  # 本地数据库（运行后生成）
├── output/              # 生成图片：年/月/风格/编号.jpg
├── .env.example
├── requirements.txt
└── run.py
```

## API

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 状态（`ark` / `demo`） |
| GET | `/api/styles?lang=zh\|en` | 风格列表（含三位 `code`） |
| POST | `/api/transform` | 上传图 + 风格 → 生成并登记编号 |
| GET | `/api/photos/{code}` | 按编号查询照片 |
| GET | `/` | 生成页 |
| GET | `/pickup` | 取图页 |

`POST /api/transform` 成功响应主要字段：

```json
{
  "code": "202612080080001",
  "style_id": "lego",
  "style_code": "008",
  "style_name": "乐高小人",
  "seq": 1,
  "file_name": "2026/12/lego/202612080080001.jpg",
  "image_url": "/output/2026/12/lego/202612080080001.jpg",
  "mode": "ark"
}
```

## 部署

```bash
docker build -t aigc-experience .
docker run -p 8000:8000 --env-file .env aigc-experience
```

注意：摄像头仅在浏览器安全环境（`localhost` 或 HTTPS）下可用。

## 合规提醒

本工具生成内容为 **AI 生成内容**。在社交平台发布时请按要求标注。请勿用于生成他人肖像、名人或受版权保护的形象。

## 许可

[Apache License 2.0](LICENSE)

生成能力由[火山方舟](https://console.volcengine.com/ark) Seedream 图像模型提供（需自行申请 API Key 与计费）。
