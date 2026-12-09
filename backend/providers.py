"""生成 Provider / Generation providers.

统一实现 transform()：
  - ArkSeedreamProvider  火山方舟 Seedream（OpenAI 兼容 images.generate）
  - MockProvider         本地演示滤镜（未配置密钥时）
"""
import base64
import io
import logging

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps

logger = logging.getLogger(__name__)


class BaseProvider:
    def transform(self, image_bytes: bytes, style: dict, subject: str, out_path) -> None:
        raise NotImplementedError


class ArkSeedreamProvider(BaseProvider):
    """火山方舟图片生成：https://ark.cn-beijing.volces.com/api/v3

    用法与官方示例一致：
      client.images.generate(model=..., prompt=..., size=..., extra_body={image, watermark})
    上传本地照片时，把图片编成 data URL 放进 extra_body["image"] 做图生图。
    """

    def __init__(
        self,
        api_key: str,
        model: str = "doubao-seedream-5-0-flash-260915",
        base_url: str = "https://ark.cn-beijing.volces.com/api/v3",
        size: str = "2K",
        watermark: bool = True,
    ):
        self.api_key = api_key
        self.model = model
        self.base_url = base_url.rstrip("/")
        self.size = size
        self.watermark = watermark

    def _client(self):
        try:
            from openai import OpenAI
        except ImportError as exc:
            raise RuntimeError("缺少 openai SDK，请执行：.venv/bin/pip install openai") from exc
        return OpenAI(base_url=self.base_url, api_key=self.api_key)

    def _prompt(self, style: dict, subject: str) -> str:
        raw = style["prompt"].format(subject=subject or "this person")
        name = style.get("name_zh") or style.get("name") or style.get("id", "")
        # 中文编辑指令更稳：强制整幅画面改造，避免只换脸/只改人像
        text = (
            f"将整张照片整体改造成{name}风格，不要只改人像。"
            f"背景、场景、环境光影、道具与氛围都要同步变为该风格世界；"
            f"人物身份与面部特征保持可识别，但服装质感、周围环境与画面氛围都要明显变化；"
            f"避免原图背景原样保留，画面整体风格统一。"
            f"{raw}"
        )
        return text[:1000]

    def _to_data_url(self, image_bytes: bytes) -> str:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        img.thumbnail((2048, 2048))
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=92)
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/jpeg;base64,{b64}"

    def transform(self, image_bytes: bytes, style: dict, subject: str, out_path) -> None:
        import httpx

        client = self._client()
        prompt = self._prompt(style, subject)
        image_data = self._to_data_url(image_bytes)
        logger.info("ark seedream model=%s size=%s prompt=%r", self.model, self.size, prompt[:120])

        try:
            resp = client.images.generate(
                model=self.model,
                prompt=prompt,
                size=self.size,
                response_format="url",
                extra_body={
                    "image": image_data,
                    "watermark": self.watermark,
                },
            )
        except Exception as exc:
            raise RuntimeError(f"方舟 Seedream 调用失败：{exc}") from exc

        if not resp.data:
            raise RuntimeError(f"方舟 Seedream 无返回图片：{resp!r}")

        item = resp.data[0]
        url = getattr(item, "url", None)
        b64_json = getattr(item, "b64_json", None)

        if url:
            r = httpx.get(url, timeout=120, follow_redirects=True)
            r.raise_for_status()
            out_path.write_bytes(r.content)
            return
        if b64_json:
            out_path.write_bytes(base64.b64decode(b64_json))
            return
        raise RuntimeError(f"方舟 Seedream 返回格式异常：{item!r}")


class MockProvider(BaseProvider):
    """用 Pillow 滤镜模拟风格化，仅用于演示产品流程，非真实 AI 生成。"""

    def transform(self, image_bytes: bytes, style: dict, subject: str, out_path) -> None:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        img = _style_filter(img, style.get("id", ""))
        _draw_demo_badge(img)
        img.save(out_path, "JPEG", quality=92)


def _draw_demo_badge(img: Image.Image) -> None:
    draw = ImageDraw.Draw(img)
    label = "AIGC Experience DEMO"
    try:
        font = ImageFont.load_default(size=26)
    except TypeError:  # Pillow < 10.1
        font = ImageFont.load_default()
    box = draw.textbbox((0, 0), label, font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    x, y = img.width - w - 18, img.height - h - 18
    draw.rounded_rectangle([x - 10, y - 8, x + w + 10, y + h + 8], radius=8, fill=(0, 0, 0, 190))
    draw.text((x, y), label, font=font, fill=(255, 255, 255))


def _matrix(img: Image.Image, matrix: list) -> Image.Image:
    return img.convert("RGB", matrix)


def _style_filter(img: Image.Image, style_id: str) -> Image.Image:
    sid = style_id or ""
    if sid == "pixel":
        small = img.resize((max(8, img.width // 12), max(8, img.height // 12)), Image.Resampling.NEAREST)
        return small.resize(img.size, Image.Resampling.NEAREST)
    if sid == "sketch":
        gray = ImageOps.grayscale(img)
        edges = ImageOps.invert(gray.filter(ImageFilter.FIND_EDGES))
        return ImageOps.autocontrast(edges).convert("RGB")
    if sid == "manga":
        gray = ImageOps.grayscale(img).filter(ImageFilter.SMOOTH_MORE)
        return ImageOps.posterize(gray, 4).convert("RGB")
    if sid == "goldstatue":
        return ImageOps.posterize(_matrix(img, SEPIA), 5)
    if sid == "oil":
        return ImageOps.posterize(_matrix(img, SEPIA), 6)
    if sid in ("anime", "ghibli"):
        return ImageEnhance.Color(ImageOps.posterize(img, 5)).enhance(1.6).filter(ImageFilter.SMOOTH)
    if sid == "cyberpunk":
        return ImageEnhance.Contrast(_matrix(img, TEAL_MAGENTA)).enhance(1.3)
    if sid in ("clay", "toy", "lego", "chibi", "3drender", "pixar", "robot", "mecha", "cat", "doll", "guofeng", "hanfu"):
        return img.quantize(colors=32).convert("RGB").filter(ImageFilter.SHARPEN)
    if sid == "watercolor":
        return ImageEnhance.Brightness(img.filter(ImageFilter.GaussianBlur(1.5))).enhance(1.05)
    if sid == "inkwash":
        return _matrix(ImageOps.autocontrast(img), WARM)
    return img.filter(ImageFilter.SMOOTH)


SEPIA = [0.393, 0.769, 0.189, 0, 0.349, 0.686, 0.168, 0, 0.272, 0.534, 0.131, 0]
TEAL_MAGENTA = [0.95, 0.0, 0.25, 0, 0.0, 1.0, 0.0, 0, 0.25, 0.0, 1.1, 0]
WARM = [1.05, 0.08, 0.04, 0, 0.0, 0.98, 0.05, 0, 0.0, 0.0, 0.92, 0]
