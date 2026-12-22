"""在项目根目录运行 python3 windows/share.py dist/windows dist/share。"""
from pathlib import Path
from sys import argv
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED

if len(argv) != 3:
    raise SystemExit(__doc__)
source, target = map(Path, argv[1:])
guide = Path(__file__).with_name('Windows使用说明.txt')
data = guide.read_text(encoding='utf-8').replace('\n', '\r\n').encode('utf-8-sig')
lively = 'Kurekawa-Lively.zip'
files = {'先读我.txt': data, lively: (source / lively).read_bytes()}
with ZipFile(source / lively) as z:
    assert z.testzip() is None
    assert set(z.namelist()) == {'LivelyInfo.json', 'LivelyProperties.json', 'thumbnail.jpg', 'index.html', 'README.txt'}
with ZipFile(source / 'Kurekawa-Windows-x64.zip') as z:
    assert len(z.namelist()) == 9
    for name in z.namelist():
        assert name.startswith('Kurekawa-Windows-x64/') and '..' not in name and '\\' not in name
        files[name] = z.read(name)
assert files['Kurekawa-Windows-x64/Kurekawa.html'] == (Path(__file__).resolve().parents[1] / 'dist/Kurekawa.html').read_bytes()
assert files['Kurekawa-Windows-x64/Kurekawa.exe'][:2] == b'MZ'

target.mkdir()
(target / guide.name).write_bytes(guide.read_bytes())
out = target / '暮川町-榉树下-Windows分享包.zip'
with ZipFile(out, 'x') as z:
    for name, content in files.items():
        entry = ZipInfo(name, (2026, 12, 22, 0, 0, 0))
        entry.create_system = 0
        entry.external_attr = 32
        z.writestr(entry, content, compress_type=ZIP_STORED if name == lively else ZIP_DEFLATED)
with ZipFile(out) as z:
    assert z.namelist() == list(files)
    assert all(z.read(name) == content for name, content in files.items())
print(out.name, len(files), out.stat().st_size)
