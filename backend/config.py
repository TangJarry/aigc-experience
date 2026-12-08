"""AIGC Experience 配置 / Configuration."""
import os
from pathlib import Path

try:
    from dotenv import load_dotenv
except ImportError:
    load_dotenv = None

BASE_DIR = Path(__file__).resolve().parent.parent

if load_dotenv:
    load_dotenv(BASE_DIR / ".env")

STYLES_FILE = BASE_DIR / "styles.yaml"
FRONTEND_DIR = BASE_DIR / "frontend"
OUTPUT_DIR = BASE_DIR / "output"


def _truthy(value: str) -> bool:
    return str(value).strip().lower() in {"1", "true", "yes", "on", "y"}


# 火山方舟 Ark（Seedream）
ARK_API_KEY = os.getenv("ARK_API_KEY", "").strip()
ARK_BASE_URL = os.getenv("ARK_BASE_URL", "https://ark.cn-beijing.volces.com/api/v3").strip()
ARK_MODEL = os.getenv("ARK_MODEL", "doubao-seedream-5-0-flash-260915").strip()
ARK_SIZE = os.getenv("ARK_SIZE", "2K").strip()
ARK_WATERMARK = _truthy(os.getenv("ARK_WATERMARK", "true"))

_FORCE_MOCK = _truthy(os.getenv("MOCK_MODE", ""))


def resolve_provider() -> str:
    if _FORCE_MOCK:
        return "mock"
    if ARK_API_KEY:
        return "ark"
    return "mock"


PORT = int(os.getenv("PORT", "8000"))

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
(BASE_DIR / "data").mkdir(parents=True, exist_ok=True)
