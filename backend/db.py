"""SQLite 照片编号存储。

编号规则：YYYYMMDD(8) + 风格编号(3) + 当日该风格序号(4)
示例：202603260010001
"""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path
from typing import Any, Iterator, Optional

from . import config

DB_PATH = config.BASE_DIR / "data" / "aigc_experience.db"


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), timeout=30, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


@contextmanager
def get_conn() -> Iterator[sqlite3.Connection]:
    conn = _connect()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with get_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS photos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                code TEXT NOT NULL UNIQUE,
                date_key TEXT NOT NULL,
                style_id TEXT NOT NULL,
                style_code TEXT NOT NULL,
                style_name TEXT,
                seq INTEGER NOT NULL,
                file_name TEXT NOT NULL,
                created_at TEXT NOT NULL,
                UNIQUE(date_key, style_code, seq)
            )
            """
        )
        conn.execute("CREATE INDEX IF NOT EXISTS idx_photos_code ON photos(code)")
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_photos_day_style ON photos(date_key, style_code)"
        )


def build_relative_path(date_key: str, style_id: str, code: str) -> str:
    """按 年/月/风格/文件名 生成相对路径（相对 output/）。

    例：2026/12/lego/202612080080001.jpg
    """
    year = date_key[:4]
    month = date_key[4:6]
    return f"{year}/{month}/{style_id}/{code}.jpg"


def resolve_output_path(relative_path: str) -> Path:
    """将库中的相对路径解析为绝对路径。"""
    rel = (relative_path or "").replace("\\", "/").lstrip("/")
    return config.OUTPUT_DIR.joinpath(*rel.split("/")) if rel else config.OUTPUT_DIR


def allocate_code(style_id: str, style_code: str, style_name: str, file_name: str = "") -> dict[str, Any]:
    """原子分配当日该风格下一个序号，并写入记录。

    file_name 为空时自动按 年/月/风格/编号.jpg 生成相对路径。
    """
    now = datetime.now()
    date_key = now.strftime("%Y%m%d")
    created_at = now.isoformat(timespec="seconds")

    with get_conn() as conn:
        row = conn.execute(
            """
            SELECT COALESCE(MAX(seq), 0) AS max_seq
            FROM photos
            WHERE date_key = ? AND style_code = ?
            """,
            (date_key, style_code),
        ).fetchone()
        next_seq = int(row["max_seq"]) + 1
        if next_seq > 9999:
            raise RuntimeError("今日该风格编号已满（9999），请明日再试")

        code = f"{date_key}{style_code}{next_seq:04d}"
        final_name = file_name or build_relative_path(date_key, style_id, code)
        conn.execute(
            """
            INSERT INTO photos (
                code, date_key, style_id, style_code, style_name, seq, file_name, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (code, date_key, style_id, style_code, style_name, next_seq, final_name, created_at),
        )
        return {
            "code": code,
            "date_key": date_key,
            "style_id": style_id,
            "style_code": style_code,
            "style_name": style_name,
            "seq": next_seq,
            "file_name": final_name,
            "created_at": created_at,
        }


def get_photo_by_code(code: str) -> Optional[dict[str, Any]]:
    normalized = "".join(ch for ch in (code or "").strip() if ch.isalnum())
    if not normalized:
        return None
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM photos WHERE code = ?",
            (normalized,),
        ).fetchone()
    return dict(row) if row else None
