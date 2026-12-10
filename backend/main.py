"""AIGC Experience —— 照片 + 提示词 → 百种风格

FastAPI 服务：
  GET  /api/health
  GET  /api/styles
  POST /api/transform      生成并登记编号
  GET  /api/photos/{code}  按编号查询
  GET  /                   主页面
  GET  /pickup             编号取图页
"""
import logging
import os

import yaml
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import config, db
from .providers import ArkSeedreamProvider, MockProvider

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
logger = logging.getLogger("aigc_experience")

app = FastAPI(title="AIGC Experience", version="1.2.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

db.init_db()

# ---------------- 加载提示词库 ----------------
with open(config.STYLES_FILE, encoding="utf-8") as f:
    LIBRARY = yaml.safe_load(f)
STYLES = LIBRARY["styles"]
STYLE_MAP = {s["id"]: s for s in STYLES}
STYLE_CODES = {s["id"]: f"{i:03d}" for i, s in enumerate(STYLES, start=1)}
DEFAULT_NEGATIVE = LIBRARY.get("common_negative", "")

CATEGORIES = {
    "anime": {"zh": "动漫", "en": "Anime"},
    "film3d": {"zh": "影视/3D", "en": "Film & 3D"},
    "art": {"zh": "艺术", "en": "Art"},
    "scifi": {"zh": "科幻", "en": "Sci-fi"},
    "guofeng": {"zh": "古风", "en": "Chinese"},
    "fun": {"zh": "趣味", "en": "Fun"},
}

# ---------------- Provider 选择 ----------------
MODE = config.resolve_provider()
if MODE == "ark":
    provider = ArkSeedreamProvider(
        api_key=config.ARK_API_KEY,
        model=config.ARK_MODEL,
        base_url=config.ARK_BASE_URL,
        size=config.ARK_SIZE,
        watermark=config.ARK_WATERMARK,
    )
    logger.info("运行在方舟 Seedream 模式，model=%s", config.ARK_MODEL)
else:
    provider = MockProvider()
    logger.warning("运行在演示模式(Mock)——未配置 ARK_API_KEY")

MAX_IMAGE_BYTES = 15_000_000


def _localize(style: dict, lang: str) -> dict:
    return {
        "id": style["id"],
        "code": STYLE_CODES.get(style["id"], "000"),
        "emoji": style.get("emoji", "✨"),
        "category": style["category"],
        "category_zh": CATEGORIES.get(style["category"], {}).get("zh", ""),
        "category_en": CATEGORIES.get(style["category"], {}).get("en", ""),
        "name": style["name_zh"] if lang == "zh" else style["name_en"],
        "desc": style["desc_zh"] if lang == "zh" else style["desc_en"],
        "prompt": style["prompt"],
        "negative_prompt": style.get("negative_prompt", DEFAULT_NEGATIVE),
        "params": style.get("params", {}),
    }


def _build_prompt(style: dict, subject: str, prompt_override: str) -> str:
    if prompt_override and prompt_override.strip():
        return prompt_override.strip()
    return style["prompt"].format(subject=(subject or "this person").strip())


def _photo_payload(record: dict) -> dict:
    # file_name 存相对路径，如 2026/12/lego/202612080080001.jpg
    rel = str(record.get("file_name") or "").replace("\\", "/").lstrip("/")
    return {
        "code": record["code"],
        "style_id": record["style_id"],
        "style_code": record["style_code"],
        "style_name": record.get("style_name") or "",
        "seq": record["seq"],
        "date_key": record["date_key"],
        "created_at": record["created_at"],
        "file_name": rel,
        "image_url": f"/output/{rel}",
    }


# ---------------- 路由 ----------------
@app.get("/api/health")
def health():
    return {
        "ok": True,
        "mode": MODE,
        "styles": len(STYLES),
        "model": config.ARK_MODEL if MODE == "ark" else "mock",
    }


@app.get("/api/styles")
def list_styles(lang: str = "zh"):
    return {
        "categories": [{"key": k, "name_zh": v["zh"], "name_en": v["en"]} for k, v in CATEGORIES.items()],
        "styles": [_localize(s, lang) for s in STYLES],
    }


@app.post("/api/transform")
async def transform(
    image: UploadFile = File(...),
    style_id: str = Form(...),
    subject: str = Form("this person"),
    prompt: str = Form(""),
):
    if style_id not in STYLE_MAP:
        raise HTTPException(404, f"未知风格 / unknown style: {style_id}")

    data = await image.read()
    if not data:
        raise HTTPException(400, "空图片 / empty image")
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "图片过大，请压缩到 15MB 以内 / image too large (max 15MB)")

    style = STYLE_MAP[style_id]
    style_code = STYLE_CODES[style_id]
    style_name = style.get("name_zh") or style_id
    final_prompt = _build_prompt(style, subject, prompt)
    logger.info("transform style=%s code=%s prompt=%r", style_id, style_code, final_prompt[:120])

    tmp_dir = config.OUTPUT_DIR / "_tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    tmp_path = tmp_dir / f"{style_id}_{os.getpid()}.jpg"
    try:
        provider.transform(data, style, subject or "this person", tmp_path)
    except Exception as exc:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)
        logger.exception("生成失败 / generation failed")
        raise HTTPException(502, f"生成失败 / generation failed: {exc}")

    try:
        record = db.allocate_code(style_id, style_code, style_name)
        final_path = db.resolve_output_path(record["file_name"])
        final_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path.replace(final_path)
    except Exception as exc:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)
        logger.exception("登记编号失败")
        raise HTTPException(500, f"登记编号失败 / failed to allocate code: {exc}")

    return {
        "style_id": style_id,
        "mode": MODE,
        **_photo_payload(record),
    }


@app.get("/api/photos/{code}")
def get_photo(code: str):
    record = db.get_photo_by_code(code)
    if not record:
        raise HTTPException(404, "未找到该编号 / code not found")
    file_path = db.resolve_output_path(record["file_name"])
    if not file_path.exists():
        raise HTTPException(404, "照片文件不存在 / image file missing")
    return _photo_payload(record)


# ---------------- 静态资源 / 页面 ----------------
app.mount("/output", StaticFiles(directory=str(config.OUTPUT_DIR)), name="output")
app.mount("/assets", StaticFiles(directory=str(config.FRONTEND_DIR / "assets")), name="assets")


@app.get("/")
def index():
    return FileResponse(
        config.FRONTEND_DIR / "index.html",
        headers={"Cache-Control": "no-cache"},
    )


@app.get("/pickup")
def pickup_page():
    return FileResponse(config.FRONTEND_DIR / "pickup.html")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend.main:app", host="0.0.0.0", port=config.PORT, reload=True)
