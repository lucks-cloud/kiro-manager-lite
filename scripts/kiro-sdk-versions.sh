#!/usr/bin/env bash
# 从 Kiro IDE 的 DMG 提取 AWS SDK 版本，供请求头版本选择器使用。
# 版本列表参考 https://kiro.dev/downloads/ide/ 的更新日志，常用版本可加入 VERSIONS。
# scripts/kiro-sdk-versions.sh                 增量处理缺失或失败的版本
# scripts/kiro-sdk-versions.sh 1.7.54 1.7.43   仅处理指定版本
# FORCE=1 重新提取已成功的版本。MERGE=0 仅输出本次结果。
# DMG_DIR 默认为 ~/Downloads/kiro-dmgs，可复用 ~/Downloads 中的同名文件。
# KEEP_DMG=0 仅清理本次下载的 DMG，默认保留。
# OUT 默认为 src/shared/data/kiro-sdk-versions.json。curl 支持 https_proxy / all_proxy。
set -u

VERSIONS=(
  1.7.54 1.7.43 1.7.25 1.7.2
  1.6.42 1.6.32 1.6.8 1.6.2
  1.5.49 1.5.44 1.5.37 1.5.11
  1.4.236 1.4.215 1.4.178 1.4.154
  1.4.121 1.4.62 1.4.51 1.4.26 1.4.10 1.4.5 1.4.0
  1.3.11 1.3.0
  1.2.56 1.2.37
  1.1.70
  1.0.437
  0.12.200 0.12.184
  0.11.133 0.11.132 0.11.131 0.11.130 0.11.107 0.11.63 0.11.34
  0.10.78 0.10.32
  0.9.47
  0.8.206
)
[ $# -gt 0 ] && VERSIONS=("$@")

BASE=https://prod.download.desktop.kiro.dev/releases/stable/darwin-arm64/signed
DMG_DIR=${DMG_DIR:-$HOME/Downloads/kiro-dmgs}
SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
OUT=${OUT:-$SCRIPT_DIR/../src/shared/data/kiro-sdk-versions.json}
mkdir -p "$(dirname "$OUT")"
KEEP_DMG=${KEEP_DMG:-1}
MERGE=${MERGE:-1}
FORCE=${FORCE:-0}

# 输出文件里已成功提取的 IDE 版本，增量模式下跳过
DONE_VERSIONS=" "
if [ "$MERGE" != 0 ] && [ "$FORCE" != 1 ] && [ -s "$OUT" ]; then
  DONE_VERSIONS=" $(perl -MJSON::PP -e '
    local $/; my $d = decode_json(<STDIN>);
    print join(" ", map { $_->{ide} } grep { ($_->{status} // "") eq "ok" } @{ $d->{versions} || [] });
  ' <"$OUT") "
fi

mkdir -p "$DMG_DIR"
MNT=$(mktemp -d /tmp/kiro-dmg.XXXXXX)
ENTRIES=$(mktemp /tmp/kiro-entries.XXXXXX)

cleanup() {
  hdiutil detach "$MNT" -force >/dev/null 2>&1
  rmdir "$MNT" 2>/dev/null
  rm -f "$ENTRIES"
}
trap cleanup EXIT INT TERM

# 在扩展目录里找所有提到 Kiro / CodeWhisperer 客户端包的 js 与 package.json，提取包名与版本。
# 输出两行：第一行是 codewhisperer-streaming-client 的最高版本（没有则为空），第二行是 {包名:[版本...]} JSON
read -r -d '' PERL_EXTRACT <<'PERL'
use File::Find;
my $root = shift;
my $pkg = qr{\@(?:aws|amzn)/[\w.-]*(?:codewhisperer|kiro)[\w.-]*};
my %seen;
find({ no_chdir => 1, wanted => sub {
  return unless -f $_ && /(\.c?js|package\.json)$/;
  open my $fh, '<', $_ or return; local $/; my $s = <$fh>; close $fh;
  return unless $s =~ /codewhisperer|kiro-runtime/;
  # 未压缩的对象字面量与 package.json：name → description → version 依次出现
  while ($s =~ /"?name"?\s*:\s*"($pkg)"\s*,\s*"?description"?\s*:\s*"[^"]*"\s*,\s*"?version"?\s*:\s*"(\d[^"]*)"/g) { $seen{$1}{$2} = 1 }
  # 压缩后被提成变量：a="包名",b="描述",c="版本"
  while ($s =~ /[\w\$]+="($pkg)",[\w\$]+="[^"]*",[\w\$]+="(\d[^"]*)"/g) { $seen{$1}{$2} = 1 }
}}, $root);
sub vcmp { my @a = split /[.-]/, $_[0]; my @b = split /[.-]/, $_[1];
  for my $i (0..2) { my $d = ($a[$i] // 0) <=> ($b[$i] // 0); return $d if $d } 0 }
my $cw = '@aws/codewhisperer-streaming-client';
my @cwv = sort { vcmp($a, $b) } keys %{ $seen{$cw} || {} };
print(($cwv[-1] // ''), "\n");
print '{', join(',', map { my $p = $_;
  "\"$p\":[" . join(',', map { "\"$_\"" } sort { vcmp($a, $b) } keys %{ $seen{$p} }) . ']'
} sort keys %seen), "}\n";
PERL

# 记录一条结果：ide、包内版本号、SDK 版本、包列表 JSON、状态
add_entry() {
  local sdk=null
  [ -n "$3" ] && sdk="\"$3\""
  printf '{"ide":"%s","bundleVersion":"%s","awsSdkVersion":%s,"packages":%s,"status":"%s"}\n' \
    "$1" "$2" "$sdk" "${4:-{\}}" "$5" >>"$ENTRIES"
}

echo "共 ${#VERSIONS[@]} 个版本，每个 dmg 约 300~500 MB，dmg 目录：$DMG_DIR"

for ver in "${VERSIONS[@]}"; do
  name="kiro-ide-$ver-stable-darwin-arm64.dmg"
  echo
  echo "==== $ver"

  if [[ "$DONE_VERSIONS" == *" $ver "* ]]; then
    echo "对照表里已有，跳过（FORCE=1 可重新处理）"
    continue
  fi

  # 1. 找本地已有的 dmg，没有再下载
  downloaded=0
  if [ -s "$DMG_DIR/$name" ]; then
    dmg="$DMG_DIR/$name"
  elif [ -s "$HOME/Downloads/$name" ]; then
    dmg="$HOME/Downloads/$name"
  else
    dmg="$DMG_DIR/$name"
    echo "下载 $BASE/$ver/$name"
    if curl -fL --retry 3 --retry-delay 3 -C - --progress-bar -o "$dmg.part" "$BASE/$ver/$name"; then
      mv "$dmg.part" "$dmg"
      downloaded=1
    else
      echo "下载失败，跳过"
      add_entry "$ver" "" "" "" download_failed
      continue
    fi
  fi
  echo "使用 $dmg"

  # 2. 只读挂载，不弹 Finder 窗口
  if ! hdiutil attach -readonly -nobrowse -noautoopen -noverify -mountpoint "$MNT" "$dmg" >/dev/null 2>&1; then
    echo "挂载失败（文件可能不完整，可删除后重试）"
    add_entry "$ver" "" "" "" mount_failed
    continue
  fi

  app=$(find "$MNT" -maxdepth 1 -name '*.app' | head -1)
  if [ -z "$app" ]; then
    echo "dmg 里没有找到 .app"
    add_entry "$ver" "" "" "" app_not_found
  else
    bundle=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app/Contents/Info.plist" 2>/dev/null)
    ext="$app/Contents/Resources/app/extensions/kiro.kiro-agent"
    [ -d "$ext" ] || ext="$app/Contents/Resources/app"

    # 3. 提取版本
    result=$(perl -e "$PERL_EXTRACT" "$ext")
    sdk=$(printf '%s\n' "$result" | sed -n 1p)
    pkgs=$(printf '%s\n' "$result" | sed -n 2p)
    status=ok
    [ -z "$sdk" ] && status=not_found
    echo "IDE $bundle → aws-sdk-js/${sdk:-?}  $pkgs"
    add_entry "$ver" "$bundle" "$sdk" "$pkgs" "$status"
  fi

  hdiutil detach "$MNT" -force >/dev/null 2>&1
  # 仅删除本次下载的 DMG。
  [ "$KEEP_DMG" = 0 ] && [ "$downloaded" = 1 ] && rm -f "$dmg"
done

# 4. 汇总成格式化 JSON（JSON::PP 是 macOS 自带 perl 的核心模块）
# 不开 utf8：note 里的中文按原始字节透传，避免二次编码成乱码
# 合并模式：旧文件里的条目保留，本次处理的同名 IDE 版本以新结果为准；按 IDE 版本从新到旧排序
EXISTING=/dev/null
[ "$MERGE" != 0 ] && [ -s "$OUT" ] && EXISTING="$OUT"
TMP_OUT=$(mktemp /tmp/kiro-sdk-out.XXXXXX)
perl -MJSON::PP -e '
  my ($existing) = @ARGV;
  my %by_ide;
  if ($existing ne "/dev/null") {
    open my $fh, "<", $existing or die "读取 $existing 失败: $!";
    local $/; my $old = JSON::PP->new->decode(<$fh>); close $fh;
    $by_ide{$_->{ide}} = $_ for @{ $old->{versions} || [] };
  }
  while (<STDIN>) { chomp; next unless length; my $r = JSON::PP->new->decode($_); $by_ide{$r->{ide}} = $r }
  sub vcmp { my @a = split /[.-]/, $_[0]; my @b = split /[.-]/, $_[1];
    for my $i (0..2) { my $d = ($a[$i] // 0) <=> ($b[$i] // 0); return $d if $d } 0 }
  my @rows = map { $by_ide{$_} } sort { vcmp($b, $a) } keys %by_ide;
  my $doc = {
    generatedAt => scalar(gmtime) . " UTC",
    note => q{awsSdkVersion 取 @aws/codewhisperer-streaming-client 的最高版本；同一 IDE 打包了多份时 packages 里会全部列出},
    versions => \@rows,
  };
  print JSON::PP->new->pretty->canonical->encode($doc);
' "$EXISTING" <"$ENTRIES" >"$TMP_OUT" && mv "$TMP_OUT" "$OUT"

echo
echo "完成，对照表已写入 $OUT"
printf '%-10s %-12s %s\n' IDE AWS_SDK 状态
perl -MJSON::PP -e '
  local $/; my $d = decode_json(<STDIN>);
  printf "%-10s %-12s %s\n", $_->{ide}, $_->{awsSdkVersion} // "-", $_->{status} for @{ $d->{versions} };
' <"$OUT"
