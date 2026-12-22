#!/bin/bash
# 从当前单文件快照打包一份随身可用的 Mac 应用。只在全新的输出目录写成品。
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
fixed=false
if [[ ${1:-} == --keyaki ]]; then
    shift
    fixed=true
    title=榉树下
    executable=Keyaki
    html=Kurekawa.html
    source_file="$here/../dist/$html"
else
    title=暮川町
    executable=Kurekawa
    html=暮川町.html
    source_file="$here/../dist/tour.html"
fi
if [[ $# != 1 || ! -s "$source_file" ]]; then
    echo '用法：desktop/build.sh [--keyaki] <新建输出目录>。请先生成对应版本的离线单文件。' >&2
    exit 2
fi
mkdir "$1"
out=$(cd "$1" && pwd)
stage=$(mktemp -d "${TMPDIR:-/private/tmp}/kurekawa-build.XXXXXXXX")
trap '[[ "$stage" == */kurekawa-build.???????? ]] && rm -rf -- "$stage"' EXIT
folder="$out"
if "$fixed"; then
    folder="$out/暮川町-榉树下"
    mkdir "$folder"
fi
app="$folder/$title.app"
contents="$app/Contents"
resources="$contents/Resources"
mkdir -p "$stage/Dusk.iconset" "$resources" "$contents/MacOS"
export CLANG_MODULE_CACHE_PATH="$stage/cache"
swiftc=$(xcrun --find swiftc)
flags=(-sdk "$(xcrun --sdk macosx --show-sdk-path)" -swift-version 5 -module-cache-path "$stage/cache")
if "$fixed"; then flags+=(-D KEYAKI); fi
"$swiftc" "${flags[@]}" "$here/Icon.swift" -o "$stage/Icon"
"$stage/Icon" "$stage/Dusk.iconset"
iconutil -c icns -o "$resources/Dusk.icns" "$stage/Dusk.iconset"
cp "$source_file" "$resources/$html"
cp "$here/Info.plist" "$contents/Info.plist"
if "$fixed"; then
    plist="$contents/Info.plist"
    plutil -replace CFBundleDisplayName -string "$title" "$plist"
    plutil -replace CFBundleName -string "$title" "$plist"
    plutil -replace CFBundleExecutable -string "$executable" "$plist"
    plutil -replace CFBundleIdentifier -string studio.kurekawa.keyaki "$plist"
    plutil -replace CFBundleVersion -string 21 "$plist"
    plutil -replace CFBundleShortVersionString -string 21.0 "$plist"
    plutil -replace NSHumanReadableCopyright -string '暮川町 · 榉树下　画面与环境音由程序生成' "$plist"
    cp "$source_file" "$folder/$html"
    cp "$here/榉树下.txt" "$folder/使用说明.txt"
else
    cp "$here/使用说明.md" "$out/使用说明.md"
fi
plutil -lint "$contents/Info.plist"
"$swiftc" "${flags[@]}" -parse-as-library -O -target "$(uname -m)-apple-macos14.0" \
    "$here/Kurekawa.swift" "$here/Bridge.swift" "$here/Smoke.swift" -o "$contents/MacOS/$executable"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --strict --verbose=2 "$app"
cmp "$resources/$html" "$source_file"
if "$fixed"; then
    zip="$out/暮川町-榉树下-Mac分享包.zip"
    ditto -c -k --norsrc --keepParent "$folder" "$zip"
    ditto -x -k "$zip" "$out/核验"
    restored="$out/核验/${folder##*/}"
    diff -qr "$folder" "$restored"
    app="$restored/$title.app"
    codesign --verify --strict --verbose=2 "$app"
    test -x "$app/Contents/MacOS/$executable"
    cmp "$app/Contents/Resources/$html" "$restored/$html"
else
    zip="$out/暮川町-Mac.zip"
    ditto -c -k --norsrc --keepParent "$app" "$zip"
fi
shasum -a 256 "$app/Contents/Resources/$html" "$zip"
printf '观赏窗口　%s\n静音自检　%s --smoke\n' "$app" "$app/Contents/MacOS/$executable"
