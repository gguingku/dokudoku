#!/usr/bin/env python3
"""시험판을 정식 버전으로 바꾼다. 파일만 고치며, 올리거나 공개하지 않는다.

사용법:
  python3 tools/make_release.py 1.0.0

광고 ID는 아래 ADS에 적힌 도쿠도쿠의 실제 ID를 쓴다. 바꿔야 할 때만 --app, --banner, --interstitial, --rewarded로 준다.
하는 일: 광고 ID 넣기, 전면·보상형 광고 켜기, 버전 이름 바꾸기, 버전 코드 1 올리기.
"""
import argparse
import re
import sys
from pathlib import Path

TEST_PUB = "ca-app-pub-3940256099942544"  # 구글 공식 테스트 광고 계정
OWN_PUB = "ca-app-pub-8502797104710623"  # https://gguingku.github.io/app-ads.txt 에 공개된 계정
ADS = {  # 2026-12-27 제이스 님이 보내 준 도쿠도쿠 광고 ID
    "app": f"{OWN_PUB}~3553537391",
    "banner": f"{OWN_PUB}/8522435228",
    "interstitial": f"{OWN_PUB}/2802728357",
    "rewarded": f"{OWN_PUB}/1573883495",
}
ap = argparse.ArgumentParser()
ap.add_argument("version")
for k, v in ADS.items():
    ap.add_argument(f"--{k}", default=v)
ap.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent)
a = ap.parse_args()

if not re.fullmatch(r"\d+\.\d+\.\d+", a.version):
    sys.exit("버전은 1.0.0 처럼 적어 주세요.")
ids = {k: getattr(a, k).strip() for k in ("app", "banner", "interstitial", "rewarded")}
for k, v in ids.items():
    if not re.fullmatch(r"ca-app-pub-\d{16}" + ("~" if k == "app" else "/") + r"\d{10}", v):
        sys.exit(f"{k} 광고 ID 모양이 맞지 않아요: {v}")
if len({re.split("[~/]", v)[0] for v in ids.values()}) != 1:
    sys.exit("광고 ID 네 개의 계정 번호가 서로 달라요.")
if ids["app"].startswith(TEST_PUB):
    sys.exit("구글 테스트 광고 ID예요. 실제 ID를 넣어 주세요.")
if not ids["app"].startswith(OWN_PUB):
    sys.exit("제이스 님 AdMob 계정(gguingku.github.io/app-ads.txt에 적힌 번호)의 ID가 아니에요.")
if len(set(ids.values())) != 4:
    sys.exit("같은 광고 ID가 두 번 들어갔어요.")

edits = {}


def sub(path, pattern, repl):
    text = edits.get(path) or (a.root / path).read_text(encoding="utf-8")
    new, n = re.subn(pattern, repl, text, flags=re.M)
    if n != 1:
        sys.exit(f"{path}: 바꿀 곳을 하나로 찾지 못했어요 ({n}곳)")
    edits[path] = new


for k, v in ids.items():
    sub("android/gradle.properties", rf"^doku\.ads\.{k}=.*$", f"doku.ads.{k}={v}")
sub("android/app/build.gradle", r"versionName '[^']+'", f"versionName '{a.version}'")
sub("android/app/build.gradle", r"versionCode (\d+)", lambda m: f"versionCode {int(m[1]) + 1}")
sub("www/js/app.js", r"APP_VERSION = '[^']+'", f"APP_VERSION = 'v{a.version}'")
sub("www/js/app.js", r"CLOSED_TEST_BANNER_ONLY = \w+", "CLOSED_TEST_BANNER_ONLY = false")
sub("www/index.html", r'(id="appVersionTag">)[^<]+', rf"\g<1>v{a.version}")

# 모두 찾은 뒤에만 쓴다: 중간에 멈춰 반만 바뀌는 일이 없게
for path, text in edits.items():
    (a.root / path).write_text(text, encoding="utf-8")
print(f"v{a.version} 준비 끝: {', '.join(edits)}")
