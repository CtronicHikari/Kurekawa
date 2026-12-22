"""将固定机位单文件包装成 Lively 可直接导入的 ZIP，保持场景模块字节不变。"""
import argparse
import hashlib
import io
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

HERE = Path(__file__).resolve().parent
DEFAULT_COVER = HERE / "thumbnail.jpg"


def render(page):
    marker = "</head>"
    if page.count(marker) != 1 or "kurekawa/frame.js" not in page or "livelyPropertyListener" in page:
        raise ValueError("请使用 npm run build 生成的固定机位页面")
    bridge = (HERE / "bridge.js").read_text(encoding="utf-8")
    # 封面既在 Lively 库中显示，也用于首帧准备和 WebGL 不可用时。
    extra = """<style>
body{background:#17172a url("thumbnail.jpg") center/cover no-repeat;min-height:100vh}
#interface,#cover,canvas[hidden]{display:none!important}
canvas{pointer-events:none}
body:not(.ready) canvas{visibility:hidden}
</style>
<script>
""" + bridge + "</script>\n"
    return page.replace(marker, extra + marker).encode("utf-8")


def pack(page, thumbnail):
    if not thumbnail.startswith(b"\xff\xd8") or not thumbnail.endswith(b"\xff\xd9"):
        raise ValueError("封面需为完整的 JPEG")
    files = {n: (HERE / n).read_bytes() for n in ("LivelyInfo.json", "LivelyProperties.json")}
    for content in files.values():
        json.loads(content)
    files["index.html"] = render(page)
    files["thumbnail.jpg"] = thumbnail
    manual = (HERE / "README.txt").read_text(encoding="utf-8")
    files["README.txt"] = manual.replace("\n", "\r\n").encode("utf-8-sig")

    # Lively 只从 ZIP 根读取元数据。所有文件使用 ASCII 名称，固定顺序与时间戳。
    data = io.BytesIO()
    with ZipFile(data, "w") as archive:
        for name, content in files.items():
            info = ZipInfo(name)
            info.create_system = 0
            info.external_attr = 0x20
            archive.writestr(info, content, compress_type=ZIP_STORED if name.endswith(".jpg") else ZIP_DEFLATED)
    with ZipFile(data) as archive:
        if archive.namelist() != list(files) or any(archive.read(k) != v for k, v in files.items()):
            raise ValueError("Lively 文件还原失败")
    return data.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("page", type=Path, help="Windows 定点单文件 HTML")
    parser.add_argument("output", type=Path, help="目标 ZIP，不覆盖已有文件")
    parser.add_argument("cover", type=Path, nargs="?", default=DEFAULT_COVER, help="实拍 JPG 封面")
    args = parser.parse_args()
    if args.output.suffix.lower() != ".zip" or args.output.exists():
        parser.error("请使用新的 .zip 文件名，保留既有交付")
    data = pack(args.page.read_text(encoding="utf-8-sig"), args.cover.read_bytes())
    args.output.parent.mkdir(exist_ok=True, parents=True)
    with args.output.open("xb") as f:
        f.write(data)
    print(args.output, len(data), hashlib.sha256(data).hexdigest())


if __name__ == "__main__":
    main()
