"""离线构建 Windows x64 分发包，无需在构建机安装 Windows SDK 或 .NET Framework。"""
import argparse
import hashlib
import io
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
NAME = "Kurekawa-Windows-x64"
SDK = "10.0.103"
# Microsoft.NETFramework.ReferenceAssemblies.net48 1.0.3 与 Microsoft.Web.WebView2 1.0.4402.50
HASHES = {
    "net48.nupkg": "8a7e348538e7eb91351696911689f49e3d4f63f8bab517432bbe159b8b1104a2",
    "webview2.nupkg": "ce932a5fc2e49a050839434eec3d31f8ff0b7cb8e2ffcc79cb541b256f4b1f2b",
}
FRAMEWORK = ("mscorlib", "System", "System.Core", "System.Drawing",
             "System.Windows.Forms", "System.Web.Extensions")
WEBVIEW = ("Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll")


def checked(path):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != HASHES[path.name]:
        raise ValueError(f"{path.name} 的 SHA-256 与锁定值不符，已中止")
    return zipfile.ZipFile(io.BytesIO(data))


def compiler(env):
    sdks = subprocess.check_output(["dotnet", "--list-sdks"], env=env, text=True)
    paths = {}
    for version, parent in re.findall(r"^(\S+) \[(.+)\]\s*$", sdks, re.M):
        csc = Path(parent) / version / "Roslyn/bincore/csc.dll"
        if csc.is_file():
            paths[version] = csc
    if not paths:
        raise RuntimeError("未找到 Roslyn，请先安装 .NET SDK " + SDK)
    if SDK not in paths:
        print("提示：编译器版本不同于原包，二进制校验值可能变化。")
    return paths.get(SDK, next(reversed(paths.values())))


def icon():
    # ICO 内原样保留已验收的 256 像素 RGBA 图标。宽高字节 0 表示 256。
    png = (HERE / "icon.png").read_bytes()
    if png[:8] != b"\x89PNG\r\n\x1a\n" or struct.unpack_from(">IIBB", png, 16) != (256, 256, 8, 6):
        raise ValueError("应用图标须为 256×256 RGBA PNG")
    return struct.pack("<HHHBBBBHHII", 0, 1, 1, 0, 0, 0, 0, 1, 32, len(png), 22) + png


def check_x64(path, program=False):
    data = path.read_bytes()
    pe = struct.unpack_from("<I", data, 60)[0]
    if data[:2] != b"MZ" or data[pe:pe + 6] != b"PE\0\0\x64\x86" or data[pe+24:pe+26] != b"\x0b\x02":
        raise ValueError(f"{path.name} 缺少 x64 PE32+ 文件头")
    if program and (data[pe+92:pe+94] != b"\x02\0" or (HERE / "Bridge.js").read_bytes() not in data):
        raise ValueError("未生成 Windows GUI 程序或 Bridge.js 未嵌入")


def compile_app(work, dependencies, page, folder):
    refs = work / "refs"
    notices = folder / "licenses"
    refs.mkdir()
    notices.mkdir()
    # 只复制名单内的条目。参考程序集限编译使用。
    with checked(dependencies / "net48.nupkg") as pkg:
        for name in FRAMEWORK:
            (refs / (name + ".dll")).write_bytes(pkg.read("build/.NETFramework/v4.8/" + name + ".dll"))
    with checked(dependencies / "webview2.nupkg") as pkg:
        for name in WEBVIEW:
            data = pkg.read("lib/net462/" + name)
            (refs / name).write_bytes(data)
            (folder / name).write_bytes(data)
        loader = folder / "WebView2Loader.dll"
        loader.write_bytes(pkg.read("runtimes/win-x64/native/WebView2Loader.dll"))
        check_x64(loader)
        for name in ("LICENSE.txt", "NOTICE.txt"):
            (notices / ("WebView2-" + name)).write_bytes(pkg.read(name))

    shutil.copyfile(ROOT / "node_modules/three/LICENSE", notices / "Three-LICENSE.txt")
    readme = (HERE / "README.txt").read_text(encoding="utf-8-sig")
    (folder / "README.txt").write_bytes(readme.replace("\n", "\r\n").encode("utf-8-sig"))
    html = page.read_bytes()
    (folder / "Kurekawa.html").write_bytes(html)
    digest = hashlib.sha256(html).hexdigest()
    print("Kurekawa.html  SHA-256", digest, flush=True)
    (work / "Bundle.cs").write_text(
        'namespace Kurekawa { internal static class Bundle { internal const string PageHash = "'
        + digest + '"; } }\n', encoding="ascii")
    (work / "Kurekawa.ico").write_bytes(icon())
    for name in ("Program.cs", "DesktopHost.cs", "Bridge.js", "app.manifest"):
        shutil.copyfile(HERE / name, work / name)

    env = dict(os.environ, DOTNET_CLI_HOME=str(work), DOTNET_CLI_TELEMETRY_OPTOUT="1",
               DOTNET_NOLOGO="1", DOTNET_SKIP_FIRST_TIME_EXPERIENCE="1")
    csc = compiler(env)
    print("Roslyn", csc, flush=True)
    # 使用相对源文件名和固定程序集名，避免把工作目录写入文件。
    args = ["dotnet", str(csc), "/nologo", "/noconfig", "/nostdlib+", "/deterministic+",
            "/warnaserror+", "/target:winexe", "/platform:x64", "/optimize+", "/debug-", "/langversion:7.3",
            "/codepage:65001", "/out:Kurekawa.exe", "/win32icon:Kurekawa.ico",
            "/win32manifest:app.manifest", "/resource:Bridge.js,Bridge.js"]
    args.extend("/reference:refs/" + library.name for library in sorted(refs.glob("*.dll")))
    args.extend(["Bundle.cs", "DesktopHost.cs", "Program.cs"])
    subprocess.run(args, cwd=work, env=env, check=True)
    check_x64(work / "Kurekawa.exe", program=True)
    (work / "Kurekawa.exe").rename(folder / "Kurekawa.exe")


def pack(folder):
    target = folder.with_suffix(".zip")
    files = {f.relative_to(folder.parent).as_posix(): f for f in sorted(folder.rglob("*")) if f.is_file()}
    with zipfile.ZipFile(target, "x") as archive:
        for name, source in files.items():
            name.encode("ascii")
            # 每个条目的时间和属性固定，排除构建机权限、时区及时间差异。
            info = zipfile.ZipInfo(name, (2026, 12, 22, 0, 0, 0))
            info.create_system = 0
            info.external_attr = 0x20
            archive.writestr(info, source.read_bytes(), zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(target) as archive:
        if archive.namelist() != list(files) or any(
                archive.read(name) != path.read_bytes() for name, path in files.items()):
            raise RuntimeError("ZIP 回读与编译目录不一致")
    return target


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dependencies", type=Path, help="包含 net48.nupkg 与 webview2.nupkg 的目录")
    parser.add_argument("page", type=Path, help="要打包的自包含固定机位网页")
    parser.add_argument("output", type=Path, help="全新输出目录")
    opt = parser.parse_args()
    out = opt.output.absolute()
    if out.exists() or out.is_symlink():
        parser.error("输出目录已存在，请指定新目录")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent, prefix=".kurekawa-build-") as base:
        work = Path(base)
        folder = work / NAME
        folder.mkdir()
        compile_app(work, opt.dependencies, opt.page, folder)
        archive = pack(folder)
        out.mkdir()
        folder.rename(out / NAME)
        final = archive.rename(out / archive.name)
        print(final, final.stat().st_size, "SHA-256", hashlib.sha256(final.read_bytes()).hexdigest())


if __name__ == "__main__":
    main()
