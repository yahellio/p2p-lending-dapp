"""Рисунок 3.4 — схема алгоритма индексации событий (300 dpi, ч/б, Times New Roman)."""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, FancyBboxPatch, Polygon, Rectangle
from PIL import Image, ImageFont

OUT = Path(__file__).with_name("indexer_v2.png")

plt.rcParams["font.family"] = "Times New Roman"
plt.rcParams["pdf.fonttype"] = 42

W, H = 6.5, 8.0
BLACK = "#000000"
WHITE = "#ffffff"

FS_BODY = 8.2
FS_MICRO = 7.2
FS_HEAD = 9.4
FS_NUM = 7.0

LW_SHAPE = 0.85
LW_FRAME = 0.65
LW_LINE = 0.78

FIG = plt.figure(figsize=(W, H), dpi=300, facecolor=WHITE)
AX = FIG.add_axes([0, 0, 1, 1])
AX.set_xlim(0, W)
AX.set_ylim(0, H)
AX.axis("off")

FONT_FILES = {
    "normal": "C:/Windows/Fonts/times.ttf",
    "italic": "C:/Windows/Fonts/timesi.ttf",
    "bold": "C:/Windows/Fonts/timesbd.ttf",
}
_FONT_CACHE = {}


def text_width(text, size, style="normal"):
    style = {"n": "normal", "i": "italic", "b": "bold"}.get(style, style)
    key = (style, 100)
    if key not in _FONT_CACHE:
        _FONT_CACHE[key] = ImageFont.truetype(FONT_FILES[style], 100)
    font = _FONT_CACHE[key]
    return font.getlength(text) * size / 100.0 / 72.0


def T(y):
    return H - y


def warn_overflow(label, text, size, style, width):
    w = text_width(text, size, style)
    if w > width:
        print(f"OVERFLOW {label}: '{text}' needs {w:.2f} in > {width:.2f} in")


def draw_lines(cx, cy, lines, line_factor=1.32):
    heights = [size * line_factor / 72.0 for _, size, _ in lines]
    total = sum(heights)
    cur = cy - total / 2.0
    for (text, size, style), lh in zip(lines, heights):
        y = cur + lh / 2.0
        AX.text(
            cx,
            T(y),
            text,
            ha="center",
            va="center",
            fontsize=size,
            color=BLACK,
            fontstyle="italic" if style == "i" else "normal",
            fontweight="bold" if style == "b" else "normal",
            zorder=7,
        )
        cur += lh


def draw_number(x0, top, num):
    if num is None:
        return
    AX.text(
        x0 - 0.035,
        T(top - 0.025),
        str(num),
        ha="right",
        va="bottom",
        fontsize=FS_NUM,
        color=BLACK,
        zorder=8,
    )


def process(cx, top, w, lines, num=None, pad=0.075, max_w=None):
    h = 2 * pad + sum(size * 1.32 / 72.0 for _, size, _ in lines)
    bot = top + h
    AX.add_patch(
        Rectangle((cx - w / 2, T(bot)), w, h, facecolor=WHITE, edgecolor=BLACK, linewidth=LW_SHAPE, zorder=4)
    )
    draw_lines(cx, (top + bot) / 2, lines)
    if max_w is not None:
        for text, size, style in lines:
            warn_overflow(f"block {num}", text, size, style, max_w)
    draw_number(cx - w / 2, top, num)
    return {"x0": cx - w / 2, "x1": cx + w / 2, "top": top, "bot": bot, "cx": cx, "cy": (top + bot) / 2}


def terminator(cx, top, w, text, num=None, fs=FS_BODY, h=0.30):
    bot = top + h
    r = h / 2
    AX.add_patch(
        FancyBboxPatch(
            (cx - w / 2 + r, T(bot) + r),
            w - 2 * r,
            h - 2 * r,
            boxstyle=f"round,pad={r},rounding_size={r}",
            facecolor=WHITE,
            edgecolor=BLACK,
            linewidth=LW_SHAPE,
            zorder=4,
        )
    )
    AX.text(cx, T((top + bot) / 2), text, ha="center", va="center", fontsize=fs, color=BLACK, zorder=7)
    draw_number(cx - w / 2, top, num)
    return {"x0": cx - w / 2, "x1": cx + w / 2, "top": top, "bot": bot, "cx": cx, "cy": (top + bot) / 2}


def decision(cx, top, w, h, lines, num=None):
    bot = top + h
    cy = (top + bot) / 2
    poly = Polygon(
        [(cx, T(top)), (cx + w / 2, T(cy)), (cx, T(bot)), (cx - w / 2, T(cy))],
        closed=True,
        facecolor=WHITE,
        edgecolor=BLACK,
        linewidth=LW_SHAPE,
        zorder=4,
    )
    AX.add_patch(poly)
    draw_lines(cx, cy, lines)
    for text, size, style in lines:
        warn_overflow(f"decision {num}", text, size, style, w * 0.58)
    draw_number(cx - w / 2, top, num)
    return {"x0": cx - w / 2, "x1": cx + w / 2, "top": top, "bot": bot, "cx": cx, "cy": cy, "left": (cx - w / 2, cy), "right": (cx + w / 2, cy), "top_pt": (cx, top), "bot_pt": (cx, bot)}


def connector(cx, cy, letter, r=0.105):
    AX.add_patch(Circle((cx, T(cy)), r, facecolor=WHITE, edgecolor=BLACK, linewidth=LW_SHAPE, zorder=5))
    AX.text(cx, T(cy), letter, ha="center", va="center", fontsize=8.2, color=BLACK, zorder=7)
    return {"cx": cx, "cy": cy, "r": r}


def frame(x0, y0, x1, y1, label="", label_right=""):
    AX.add_patch(
        Rectangle((x0, T(y1)), x1 - x0, y1 - y0, facecolor="none", edgecolor=BLACK, linewidth=LW_FRAME, zorder=3)
    )
    if label:
        AX.text(x0 + 0.08, T(y0 + 0.095), label, ha="left", va="center", fontsize=FS_MICRO, fontstyle="italic", color=BLACK, zorder=7)
    if label_right:
        AX.text(x1 - 0.08, T(y0 + 0.095), label_right, ha="right", va="center", fontsize=FS_MICRO, fontstyle="italic", color=BLACK, zorder=7)


def head(x, y, text):
    AX.text(x, T(y), text, ha="center", va="center", fontsize=FS_HEAD, fontweight="bold", color=BLACK, zorder=7)


def label(x, y, text, ha="left", va="center", size=FS_MICRO, style="normal"):
    AX.text(
        x,
        T(y),
        text,
        ha=ha,
        va=va,
        fontsize=size,
        color=BLACK,
        fontstyle="italic" if style == "i" else "normal",
        zorder=8,
    )


def arrow(points, dashed=False, head_len=0.075, head_w=0.05, lw=LW_LINE):
    pts = [(x, T(y)) for x, y in points]
    if len(pts) == 1:
        return
    (x0, y0), (x1, y1) = pts[-2], pts[-1]
    dx, dy = x1 - x0, y1 - y0
    dist = (dx * dx + dy * dy) ** 0.5
    if dist == 0:
        return
    ux, uy = dx / dist, dy / dist
    bx, by = x1 - ux * head_len, y1 - uy * head_len
    px, py = -uy, ux
    path = pts[:-1] + [(bx, by)]
    xs = [p[0] for p in path]
    ys = [p[1] for p in path]
    AX.plot(xs, ys, color=BLACK, linewidth=lw, solid_capstyle="butt", solid_joinstyle="miter", zorder=2,
            linestyle=(0, (3.0, 2.2)) if dashed else "solid")
    tri = [(x1, y1), (bx + px * head_w / 2, by + py * head_w / 2), (bx - px * head_w / 2, by - py * head_w / 2)]
    AX.add_patch(Polygon(tri, closed=True, facecolor=BLACK, edgecolor=BLACK, linewidth=0.3, zorder=3))


def line(points, dashed=False, lw=LW_LINE):
    pts = [(x, T(y)) for x, y in points]
    AX.plot([p[0] for p in pts], [p[1] for p in pts], color=BLACK, linewidth=lw, solid_capstyle="butt",
            solid_joinstyle="miter", zorder=2, linestyle=(0, (3.0, 2.2)) if dashed else "solid")


# ------------------------------------------------------------------ headers
head(1.45, 0.22, "Часть 1. Запуск и цикл опроса")
head(4.77, 0.22, "Часть 2. Обработка порции, ошибки и завершение")

# ------------------------------------------------------------------ LEFT
CX_L = 1.45
W_L = 2.16
cur = 0.40
n1 = terminator(CX_L, cur, 1.30, "Начало", 1)
cur = n1["bot"] + 0.13
n2 = process(CX_L, cur, W_L, [("onApplicationBootstrap: запуск poll()", FS_BODY, "n")], 2, max_w=W_L - 0.12)
cur = n2["bot"] + 0.14
frame_left_top = cur
cur += 0.24
n3 = process(CX_L, cur, W_L, [("Первый запуск (tokensSynced = false):", FS_BODY, "n"),
                              ("tokens.syncListed(); tokensSynced = true", FS_BODY, "n")], 3, max_w=W_L - 0.12)
cur = n3["bot"] + 0.14
n4 = process(CX_L, cur, W_L, [("latest = getBlockNumber();", FS_BODY, "n"),
                              ("target = latest − CONFIRMATIONS;", FS_BODY, "n"),
                              ("from = lastIndexedBlock() + 1", FS_BODY, "n"),
                              ("IndexerState.lastBlock, иначе START_BLOCK − 1", 6.9, "i")], 4, max_w=W_L - 0.12)
cur = n4["bot"] + 0.14
n5 = decision(CX_L, cur, 2.05, 0.78, [("from ≤ target?", FS_BODY, "n"), ("(есть новые блоки)", 7.3, "n")], 5)
cur = n5["bot"] + 0.14
n6 = process(CX_L, cur, W_L, [("to = min(from + LOG_BLOCK_RANGE − 1,", 7.8, "n"),
                              ("target)", 7.8, "n")], 6, max_w=W_L - 0.12)
cur = n6["bot"] + 0.11
c_b_out = connector(CX_L, cur + 0.105, "Б")
cur = c_b_out["cy"] + 0.105 + 0.22
c_b_in = connector(CX_L, cur + 0.105, "Б")
cur = c_b_in["cy"] + 0.105 + 0.10
n7 = process(CX_L, cur, W_L, [("from += LOG_BLOCK_RANGE", FS_BODY, "n")], 7, max_w=W_L - 0.12)
frame_left_bot = n7["bot"] + 0.14
frame(0.14, frame_left_top, 2.72, frame_left_bot, "try { sync() }")

# ------------------------------------------------------------------ RIGHT
CX_R = 4.77
W_R = 2.86
c_b_in_r = connector(CX_R, 0.58, "Б")
frame_right_top = 0.85
cur = frame_right_top + 0.28
n8 = process(CX_R, cur, W_R, [("logs = getContractLogs(from, to)", FS_BODY, "n"),
                              ("eth_getLogs (viem)", FS_BODY, "n")], 8, max_w=W_R - 0.12)
cur = n8["bot"] + 0.14
n9 = process(CX_R, cur, W_R, [("Подготовка данных порции:", FS_BODY, "n"),
                              ("offers → tokens.ensureKnown (ERC-20)", FS_BODY, "n"),
                              ("calculateRepayment(...) — суммы к погашению", 7.7, "n"),
                              ("getBlockTimestamp(...) — время блоков", 7.7, "n")], 9, max_w=W_R - 0.12)
cur = n9["bot"] + 0.14
tx_top = cur
cur += 0.28
n10 = process(CX_R, cur, W_R - 0.36, [("Для каждого log: apply(tx, log, timestamp, repayments)", 7.5, "n"),
                                      ("Loan, LoanEvent, Notification drafts", FS_BODY, "n")], 10, max_w=W_R - 0.48)
cur = n10["bot"] + 0.12
n11 = process(CX_R, cur, W_R - 0.36, [("upsert IndexerState: lastBlock = to", FS_BODY, "n")], 11, max_w=W_R - 0.48)
cur = n11["bot"] + 0.12
n12 = process(CX_R, cur, W_R - 0.36, [("notifications.create(tx, drafts) —", FS_BODY, "n"),
                                      ("запись уведомлений для адресатов с аккаунтом", 7.3, "n")], 12, max_w=W_R - 0.48)
tx_bot = n12["bot"] + 0.12
frame(CX_R - W_R / 2 - 0.02, tx_top, CX_R + W_R / 2 + 0.02, tx_bot, "Транзакция БД", "prisma.$transaction")
cur = tx_bot + 0.14
n13 = process(CX_R, cur, W_R, [("Фиксация транзакции (COMMIT)", FS_BODY, "n")], 13, max_w=W_R - 0.12)
cur = n13["bot"] + 0.14
n14 = process(CX_R, cur, W_R, [("notifications.send(created) —", FS_BODY, "n"),
                               ("отправка через WebSocket после коммита", FS_BODY, "n")], 14, max_w=W_R - 0.12)
frame_right_bot = n14["bot"] + 0.14
frame(3.18, frame_right_top, 6.36, frame_right_bot, "indexRange(from, to)")

# ------------------------------------------------------------------ BOTTOM
catch_top = 6.05
catch = process(1.395, catch_top, 2.35, [("catch в poll() (любой шаг sync()):", FS_BODY, "n"),
                                         ("logger.error(«Indexing failed, will retry: …»)", 7.3, "n"),
                                         ("транзакция БД откатывается;", 6.9, "i"),
                                         ("lastBlock не меняется", 6.9, "i")], 15, max_w=2.35 - 0.12)
stop_cy = 6.39
stop = decision(3.90, stop_cy - 0.31, 1.50, 0.62, [("stopped?", FS_BODY, "n"), ("(флаг остановки)", 7.1, "n")], 16)
wait = process(5.575, 6.11, 1.55, [("Ожидание интервала", 7.5, "n"),
                                   ("POLL_INTERVAL_MS", 7.5, "n"),
                                   ("setTimeout(poll, …)", 7.5, "n")], 17, max_w=1.55 - 0.12)
end = terminator(3.90, 6.90, 1.15, "Конец", 19)
shutdown = process(1.395, 7.24, 2.35, [("Остановка сервера (SIGTERM):", 7.6, "n"),
                                       ("onApplicationShutdown():", 7.6, "n"),
                                       ("stopped = true; clearTimeout(timer)", 7.6, "n")], 18, max_w=2.35 - 0.12)

c_a_in = connector(3.90, 5.85, "А")
c_b_out_r = connector(4.77, frame_right_bot + 0.235, "Б")
c_v_in = connector(5.575, wait["top"] - 0.26, "В")
c_g = connector(5.575, 6.86, "Г")

# ------------------------------------------------------------------ ARROWS: left spine
arrow([(CX_L, n1["bot"]), (CX_L, n2["top"])])
arrow([(CX_L, n2["bot"]), (CX_L, n3["top"])])
arrow([(CX_L, n3["bot"]), (CX_L, n4["top"])])
arrow([(CX_L, n4["bot"]), (CX_L, n5["top"])])
arrow([(CX_L, n5["bot_pt"][1]), (CX_L, n6["top"])])
label(1.53, (n5["bot"] + n6["top"]) / 2 + 0.01, "Да", size=7.2)
arrow([(CX_L, n6["bot"]), (CX_L, c_b_out["cy"] - c_b_out["r"])])
arrow([(CX_L, c_b_in["cy"] + c_b_in["r"]), (CX_L, n7["top"])])
label(1.62, c_b_out["cy"] - 0.005, "к части 2", size=7.0, style="i")
label(1.62, c_b_in["cy"] - 0.005, "из части 2", size=7.0, style="i")

line([(n7["x0"], n7["cy"]), (0.28, n7["cy"]), (0.28, n5["cy"])])
arrow([(0.28, n5["cy"]), (n5["left"][0], n5["cy"])])

c_v_out = connector(2.90, n5["cy"], "В")
arrow([(n5["right"][0], n5["cy"]), (c_v_out["cx"] - c_v_out["r"], n5["cy"])])
label(2.40, n5["cy"] - 0.10, "Нет", size=7.2)
arrow([(CX_L, frame_left_bot), (1.20, frame_left_bot), (1.20, catch["top"])])
label(1.28, catch["top"] - 0.20, "исключение", size=7.0, style="i")

# ------------------------------------------------------------------ ARROWS: right
arrow([(CX_R, c_b_in_r["cy"] + c_b_in_r["r"]), (CX_R, frame_right_top)])
arrow([(CX_R, frame_right_top), (CX_R, n8["top"])])
arrow([(CX_R, n8["bot"]), (CX_R, n9["top"])])
arrow([(CX_R, n9["bot"]), (CX_R, n10["top"])])
arrow([(CX_R, n10["bot"]), (CX_R, n11["top"])])
arrow([(CX_R, n11["bot"]), (CX_R, n12["top"])])
arrow([(CX_R, n12["bot"]), (CX_R, n13["top"])])
arrow([(CX_R, n13["bot"]), (CX_R, n14["top"])])
arrow([(CX_R, n14["bot"]), (CX_R, c_b_out_r["cy"] - c_b_out_r["r"])])
label(4.92, c_b_in_r["cy"] - 0.005, "из части 1", size=7.0, style="i")
label(4.92, c_b_out_r["cy"] - 0.005, "в часть 1", size=7.0, style="i")

# right frame exception -> catch
line([(3.18, 4.95), (3.00, 4.95), (3.00, 5.75), (2.20, 5.75)])
arrow([(2.20, 5.75), (2.20, catch["top"])])
label(3.07, 5.68, "исключение", size=7.0, style="i")

# A branch -> stopped
arrow([(c_a_in["cx"], c_a_in["cy"] + c_a_in["r"]), (c_a_in["cx"], stop["top"])])

# V branch -> wait
arrow([(c_v_in["cx"], c_v_in["cy"] + c_v_in["r"]), (c_v_in["cx"], wait["top"])])

# catch -> stopped
arrow([(catch["x1"], catch["cy"]), (stop["left"][0], stop["cy"])])
arrow([(stop["bot_pt"][0], stop["bot_pt"][1]), (end["cx"], end["top"])])
label(3.98, (stop["bot"] + end["top"]) / 2 + 0.01, "Да", size=7.2)

# stopped -> wait
arrow([(stop["right"][0], stop["cy"]), (wait["x0"], wait["cy"])])
label(4.46, stop["cy"] - 0.10, "Нет", size=7.2)

# wait -> G
arrow([(c_g["cx"], wait["bot"]), (c_g["cx"], c_g["cy"] - c_g["r"])])
label(5.72, c_g["cy"] - 0.005, "к poll()", size=7.0, style="i")

# shutdown -> end
arrow([(shutdown["x1"], 7.56), (2.88, 7.56), (2.88, end["cy"]), (end["x0"], end["cy"])])

# G entry at poll()
c_g_in = connector(2.78, n2["cy"], "Г")
arrow([(c_g_in["cx"] - c_g_in["r"], c_g_in["cy"]), (n2["x1"], n2["cy"])])

FIG.savefig(OUT, dpi=300, facecolor=WHITE)
Image.open(OUT).convert("RGB").save(OUT, dpi=(300, 300))
print("saved", OUT, OUT.stat().st_size)
