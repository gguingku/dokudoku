"""도쿠도쿠(DokuDoku) v0.6.22 AAA급 A안 슬림 테두리 원목 트레이 6종 일괄 정제 스크립트 (순수 Pillow).

원본 트레이(756x1344)를 안전하게 백업한 뒤,
1) 내부 중앙의 사각 흐림 패치·상단 잔여 자국을 자연스러운 원목 결로 매끈하게 복원하고
2) 양옆 테이블 여백(~1.5%)과 얇고 입체적인 나무 테두리(~2.5%)를 유지하면서
3) 상단 3개 원형 구슬 홈(○ ○ ○)을 1:1 원본 비율 그대로 정위치에 합성하고
4) 보드 폭 ~92.5%(정사각형) + 하단 3버튼 여유 바닥이 모두 깔끔히 들어가도록 세로 길이를 확장합니다.
"""

from pathlib import Path
import shutil
from PIL import Image, ImageDraw, ImageFilter, ImageStat, ImageOps

ASSETS_DIR = Path(r"G:\내 드라이브\Antigravity\DokuDoku\www\assets")
BACKUP_DIR = Path(r"G:\내 드라이브\Antigravity\DokuDoku\raw_assets\trays_v1_backup")

TRAYS = ["birch", "walnut", "cherry", "hinoki", "bamboo", "mahogany"]

W, H = 756, 1344
NX, NY = 11, 178
NW, NH = W - 22, 1010
RIM_W = 19
RIM_TOP = 24
RIM_BOT = 24


def make_rounded_mask(w: int, h: int, rad: int, feather: int = 2) -> Image.Image:
    """트레이 바깥 둥근 모서리 마스크를 생성합니다."""
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=rad, fill=255)
    if feather > 0:
        m = m.filter(ImageFilter.GaussianBlur(feather))
    return m


def build_clean_inner_grain(birch_crop: Image.Image, cur: Image.Image, out_w: int, out_h: int) -> Image.Image:
    """원본 좌/우 순수 세로 나뭇결 색톤 + 자작 원목 미세 결을 결합해 패치 없는 매끈한 내부 바탕을 만듭니다."""
    # 패치가 닿지 않은 좌우 순수 원목 테두리 안쪽 영역(x=130..162, x=594..626, y=420..920) 평균 RGB 추출
    col_l = ImageStat.Stat(cur.crop((132, 420, 160, 920))).mean
    col_r = ImageStat.Stat(cur.crop((596, 420, 624, 920))).mean

    # 좌->우 1px 높이 수평 그라데이션 바 생성 후 out_w x out_h 로 확장
    grad_row = Image.new("RGB", (out_w, 1))
    px = grad_row.load()
    for x in range(out_w):
        t = x / max(1, out_w - 1)
        r = int(round(col_l[0] * (1.0 - t) + col_r[0] * t))
        g = int(round(col_l[1] * (1.0 - t) + col_r[1] * t))
        b = int(round(col_l[2] * (1.0 - t) + col_r[2] * t))
        px[x, 0] = (max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b)))
    base = grad_row.resize((out_w, out_h), Image.Resampling.BILINEAR)

    # 자작 원목(birch) 순수 나뭇결 고주파(L 채널 편차) 추출해 상하·좌우 4방향 미러 타일링으로 이음새 0% 생성
    birch_l = birch_crop.convert("L")
    birch_blur = birch_l.filter(ImageFilter.GaussianBlur(10))
    bw, bh = birch_l.size
    mir_w, mir_h = bw * 2, bh * 2
    grain_tile = Image.new("L", (mir_w, mir_h))
    gp = grain_tile.load()
    lp = birch_l.load()
    bp = birch_blur.load()
    for y in range(bh):
        for x in range(bw):
            diff = int((lp[x, y] - bp[x, y]) * 0.85) + 128
            diff = max(0, min(255, diff))
            gp[x, y] = diff
            gp[mir_w - 1 - x, y] = diff
            gp[x, mir_h - 1 - y] = diff
            gp[mir_w - 1 - x, mir_h - 1 - y] = diff

    tiled = Image.new("L", (out_w, out_h))
    for ty in range(0, out_h, mir_h):
        for tx in range(0, out_w, mir_w):
            tiled.paste(grain_tile, (tx, ty))

    # overlay 스타일 가감 (128 기준 편차 + 위->아래 미세 광량)
    out = Image.new("RGB", (out_w, out_h))
    bpx = base.load()
    tpx = tiled.load()
    opx = out.load()
    for y in range(out_h):
        vy = 1.02 - 0.05 * (y / max(1, out_h - 1))
        for x in range(out_w):
            d = tpx[x, y] - 128
            br, bg, bb = bpx[x, y]
            opx[x, y] = (
                max(0, min(255, int(br * vy + d))),
                max(0, min(255, int(bg * vy + d))),
                max(0, min(255, int(bb * vy + d))),
            )
    return out


def process_tray(name: str, birch_crop: Image.Image) -> None:
    """트레이 1종을 A안 슬림 테두리 규격으로 정밀 재조립하고 공방 썸네일도 함께 갱신합니다."""
    cur = Image.open(BACKUP_DIR / f"tray_{name}.jpg").convert("RGB")

    # 1) 바깥 테이블/린넨 배경 먼저 생성
    canvas = Image.new("RGB", (W, H))
    left_edge = cur.crop((0, 0, 62, H)).resize((W // 2, H), Image.Resampling.BICUBIC)
    right_edge = cur.crop((W - 62, 0, W, H)).resize((W - W // 2, H), Image.Resampling.BICUBIC)
    canvas.paste(left_edge, (0, 0))
    canvas.paste(right_edge, (W // 2, 0))
    canvas.paste(cur.crop((0, 0, W, 210)), (0, 0))
    canvas.paste(cur.crop((0, H - 200, W, H)), (0, H - 200))

    # 2) 외곽 드롭 섀도우
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle([NX + 4, NY + 8, NX + NW + 10, NY + NH + 14], radius=32, fill=(36, 22, 10, 88))
    shadow = shadow.filter(ImageFilter.GaussianBlur(10))
    canvas_rgba = Image.alpha_composite(canvas.convert("RGBA"), shadow)

    # 3) 슬림 트레이 외곽 프레임 9-slice 조립
    tray_layer = Image.new("RGBA", (NW, NH), (0, 0, 0, 0))
    ox, ow, oy, oh = 76, 604, 266, 816
    s_rim = 46

    inner_floor = build_clean_inner_grain(birch_crop, cur, NW - RIM_W * 2 + 12, NH - RIM_TOP - RIM_BOT + 12)
    tray_layer.paste(inner_floor.convert("RGBA"), (RIM_W - 6, RIM_TOP - 6))

    rim_l = cur.crop((ox, 420, ox + s_rim, 950)).resize((RIM_W, NH - RIM_TOP - RIM_BOT), Image.Resampling.LANCZOS)
    rim_r = cur.crop((ox + ow - s_rim, 420, ox + ow, 950)).resize((RIM_W, NH - RIM_TOP - RIM_BOT), Image.Resampling.LANCZOS)
    tray_layer.paste(rim_l.convert("RGBA"), (0, RIM_TOP))
    tray_layer.paste(rim_r.convert("RGBA"), (NW - RIM_W, RIM_TOP))

    c_tl = cur.crop((ox, oy, ox + s_rim, oy + 46)).resize((RIM_W + 12, RIM_TOP + 12), Image.Resampling.LANCZOS)
    c_tr = cur.crop((ox + ow - s_rim, oy, ox + ow, oy + 46)).resize((RIM_W + 12, RIM_TOP + 12), Image.Resampling.LANCZOS)
    t_mid = cur.crop((ox + s_rim, oy, ox + ow - s_rim, oy + 46)).resize((NW - (RIM_W + 12) * 2, RIM_TOP + 12), Image.Resampling.LANCZOS)

    c_bl = cur.crop((ox, oy + oh - 46, ox + s_rim, oy + oh)).resize((RIM_W + 12, RIM_BOT + 12), Image.Resampling.LANCZOS)
    c_br = cur.crop((ox + ow - s_rim, oy + oh - 46, ox + ow, oy + oh)).resize((RIM_W + 12, RIM_BOT + 12), Image.Resampling.LANCZOS)
    b_mid = cur.crop((ox + s_rim, oy + oh - 46, ox + ow - s_rim, oy + oh)).resize((NW - (RIM_W + 12) * 2, RIM_BOT + 12), Image.Resampling.LANCZOS)

    tray_layer.paste(c_tl.convert("RGBA"), (0, 0))
    tray_layer.paste(c_tr.convert("RGBA"), (NW - (RIM_W + 12), 0))
    tray_layer.paste(t_mid.convert("RGBA"), (RIM_W + 12, 0))
    tray_layer.paste(c_bl.convert("RGBA"), (0, NH - (RIM_BOT + 12)))
    tray_layer.paste(c_br.convert("RGBA"), (NW - (RIM_W + 12), NH - (RIM_BOT + 12)))
    tray_layer.paste(b_mid.convert("RGBA"), (RIM_W + 12, NH - (RIM_BOT + 12)))

    # 3-c2) 트레이 안쪽 턱 그림자(입체 깊이감 보정) 추가해 테두리와 바닥이 100% 자연스럽게 이어짐
    inner_bevel = Image.new("RGBA", (NW, NH), (0, 0, 0, 0))
    ibd = ImageDraw.Draw(inner_bevel)
    ibd.rounded_rectangle(
        [RIM_W, RIM_TOP, NW - RIM_W - 1, NH - RIM_BOT - 1],
        radius=16,
        outline=(44, 26, 12, 65),
        width=4,
    )
    inner_bevel = inner_bevel.filter(ImageFilter.GaussianBlur(2.5))
    tray_layer = Image.alpha_composite(tray_layer, inner_bevel)

    tray_mask = make_rounded_mask(NW, NH, rad=30, feather=1)
    canvas_rgba.paste(tray_layer, (NX, NY), tray_mask)

    # 4) 상단 3개 원형 구슬 홈(1:1 원본 비율) 정위치(y=226..294 -> 중심 y=260 = H*0.1934) 합성
    sock_crop = cur.crop((284, 320, 472, 388)).convert("RGBA")
    sm = Image.new("L", sock_crop.size, 0)
    smd = ImageDraw.Draw(sm)
    smd.rounded_rectangle([6, 6, sock_crop.width - 7, sock_crop.height - 7], radius=24, fill=255)
    sm = sm.filter(ImageFilter.GaussianBlur(6))
    sock_rgba = sock_crop.copy()
    sock_rgba.putalpha(sm)
    canvas_rgba.paste(sock_rgba, (W // 2 - sock_crop.width // 2, 226), sock_rgba)

    out_rgb = canvas_rgba.convert("RGB")
    out_rgb.save(ASSETS_DIR / f"tray_{name}.jpg", "JPEG", quality=93, optimize=True)

    thumb = out_rgb.crop((68, 168, W - 68, 168 + (W - 136))).resize((300, 300), Image.Resampling.LANCZOS)
    thumb.save(ASSETS_DIR / f"thumb_{name}.jpg", "JPEG", quality=90, optimize=True)
    print(f"OK: tray_{name}.jpg & thumb_{name}.jpg")


def main() -> None:
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    for name in TRAYS:
        src = ASSETS_DIR / f"tray_{name}.jpg"
        bkp = BACKUP_DIR / f"tray_{name}.jpg"
        if not bkp.exists():
            shutil.copy2(src, bkp)
    birch_orig = Image.open(BACKUP_DIR / "tray_birch.jpg").convert("RGB")
    birch_crop = birch_orig.crop((145, 415, 610, 925))
    for name in TRAYS:
        process_tray(name, birch_crop)


if __name__ == "__main__":
    main()
