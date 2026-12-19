#!/usr/bin/env bash
# 开发环境为 Electron.app 注册 kiro://，确保 macOS 允许临时设置登录回调处理程序。
# 仅在缺少声明时更新 Info.plist 并重新签名，发布包由 electron-builder 声明。
set -u

# 仅 macOS 需要（Windows 写注册表、Linux 写 .desktop，运行时注册即可，无需预声明）
[ "$(uname)" = "Darwin" ] || exit 0

APP="node_modules/electron/dist/Electron.app"
PLIST="$APP/Contents/Info.plist"
PB="/usr/libexec/PlistBuddy"
LSREGISTER="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"

[ -f "$PLIST" ] || {
  echo "[dev-scheme] 未找到开发用 Electron.app，跳过（请先 npm install）"
  exit 0
}

# 跳过已注册 kiro:// 的应用，避免重复签名。
if "$PB" -c "Print :CFBundleURLTypes" "$PLIST" 2>/dev/null | grep -q "kiro"; then
  exit 0
fi

echo "[dev-scheme] 为开发用 Electron.app 声明 kiro:// 协议…"

"$PB" -c "Add :CFBundleURLTypes array" "$PLIST" 2>/dev/null || true
"$PB" -c "Add :CFBundleURLTypes:0 dict" "$PLIST" 2>/dev/null || true
"$PB" -c "Add :CFBundleURLTypes:0:CFBundleURLName string dev.kiro.account.lite.kiro" "$PLIST" 2>/dev/null || true
"$PB" -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" "$PLIST" 2>/dev/null || true
"$PB" -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string kiro" "$PLIST" 2>/dev/null || true

# 改动 Info.plist 会让 Electron.app 的 ad-hoc 签名失效，Apple Silicon 上会导致进程被内核
# 拒绝启动，必须用 ad-hoc 身份重新签名（- 表示 ad-hoc，和 Electron 预签的方式一致）。
codesign --force --deep --sign - "$APP" >/dev/null 2>&1 || true

# 让 LaunchServices 重新读取该 bundle 的协议声明
"$LSREGISTER" -f "$APP" >/dev/null 2>&1 || true

echo "[dev-scheme] 完成：dev 模式下 kiro:// 回调将回到本应用"
exit 0
