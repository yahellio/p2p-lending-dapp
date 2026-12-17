"""Рисунок 4.1 — диаграмма последовательности принятия предложения (300 dpi)."""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, FancyBboxPatch, Polygon, Rectangle
from PIL import Image

plt.rcParams["font.family"] = "Times New Roman"
plt.rcParams["pdf.fonttype"] = 42
plt.rcParams["ps.fonttype"] = 42

OUT = Path(__file__).with_name("sequence_v2.png")
DPI = 300

W = 6.50
X = [0.36, 1.17, 1.98, 2.79, 3.60, 4.41, 5.22, 6.03]
BLACK = "#000000"
WHITE = "#ffffff"

FS_MSG = 7.2
FS_PHASE = 7.6
FS_FRAME = 6.9
FS_LOOP = 7.0
FS_PRE = 6.8
FS_NAME = 7.0
FS_SUB = 6.2
FS_ACTOR = 7.4
FS_ACTOR_SUB = 6.4

LW_BOX = 0.85
LW_FRAME = 0.65
LW_LIFE = 0.55
LW_ARROW = 0.75
LW_PHASE = 0.9

ADV = {1: 0.240, 2: 0.335, 3: 0.430}
LABEL_GAP = 0.045


def layout():
    t = 0.49
    pre_top = t + 0.08
    pre_bottom = pre_top + 0.22
    bar1 = pre_bottom + 0.18
    cur = bar1 + 0.09
    at = {}
    for key, lines in (
        ("1", 1),
        ("2", 2),
    ):
        cur += ADV[lines]
        at[key] = cur
    alt_top = at["2"] + 0.14
    cur = alt_top + 0.10
    for key, lines in (("3", 1), ("4", 1)):
        cur += ADV[lines]
        at[key] = cur
    alt_else = at["4"] + 0.22
    alt_bottom = alt_else + 0.225
    cur = alt_bottom + 0.24
    at["5"] = cur
    for key, lines in (("6", 2), ("7", 1), ("8", 1), ("9", 1), ("10", 1)):
        cur += ADV[lines]
        at[key] = cur
    bar2 = at["10"] + 0.18
    loop_top = bar2 + 0.16
    cur = loop_top + 0.10
    for key, lines in (("11", 1), ("12", 1), ("13", 2), ("14", 1), ("15", 1), ("16", 2)):
        cur += ADV[lines]
        at[key] = cur
    loop_bottom = at["16"] + 0.14
    bar3 = loop_bottom + 0.18
    cur = bar3 + 0.09
    for key, lines in (("17", 1), ("18", 1), ("19", 1), ("20", 1), ("21", 1)):
        cur += ADV[lines]
        at[key] = cur
    height = at["21"] + 0.78
    return {
        "H": height,
        "pre": (pre_top, pre_bottom),
        "bar1": bar1,
        "bar2": bar2,
        "bar3": bar3,
        "alt": (alt_top, alt_else, alt_bottom),
        "loop": (loop_top, loop_bottom),
        "at": at,
    }


L = layout()
H = L["H"]
AT = L["at"]
PRE_TOP, PRE_BOTTOM = L["pre"]
ALT_TOP, ALT_ELSE, ALT_BOTTOM = L["alt"]
LOOP_TOP, LOOP_BOTTOM = L["loop"]
BAR1, BAR2, BAR3 = L["bar1"], L["bar2"], L["bar3"]

fig = plt.figure(figsize=(W, H), dpi=DPI, facecolor=WHITE)
ax = fig.add_axes([0, 0, 1, 1])
ax.set_xlim(0, W)
ax.set_ylim(0, H)
ax.axis("off")
RENDERER = fig.canvas.get_renderer()


def y(t):
    return H - t


TEXT_ARTISTS = []
ARROW_SPECS = []
PARTICIPANT_RECTS = []


def measure(text, size, weight="normal", style="normal"):
    art = ax.text(0, 0, text, fontsize=size, fontweight=weight, fontstyle=style, alpha=0)
    width = art.get_window_extent(renderer=RENDERER).width / DPI
    art.remove()
    return width


def rich_width(parts, gap=0.035):
    return sum(measure(text, size, weight, style) for text, weight, style, size in parts) + gap * (len(parts) - 1)


def draw_rich(x, baseline_or_center, parts, ha="left", va="center", zorder=9, gap=0.035):
    total = rich_width(parts, gap)
    if ha == "center":
        x = x - total / 2
    elif ha == "right":
        x = x - total
    for text, weight, style, size in parts:
        ax.text(x, baseline_or_center, text, fontsize=size, fontweight=weight, fontstyle=style,
                ha="left", va=va, color=BLACK, zorder=zorder)
        x += measure(text, size, weight, style) + gap
    return total


def label(group, x, y_text, text, size=FS_MSG, ha="center", va="bottom", style="normal", zorder=10):
    art = ax.text(x, y_text, text, fontsize=size, fontweight="normal", fontstyle=style,
                  ha=ha, va=va, color=BLACK, linespacing=1.05, zorder=zorder,
                  bbox=dict(boxstyle="square,pad=0.12", facecolor=WHITE, edgecolor="none"))
    TEXT_ARTISTS.append((group, art))
    return art


def arrowhead(x_tip, y_tip, ux, uy, size=0.070, half=0.026, zorder=11):
    bx, by = x_tip - ux * size, y_tip - uy * size
    px, py = -uy, ux
    pts = [
        (x_tip, y_tip),
        (bx + px * half, by + py * half),
        (bx - px * half, by - py * half),
    ]
    ax.add_patch(Polygon(pts, closed=True, facecolor=BLACK, edgecolor=BLACK, linewidth=0.2, zorder=zorder))


def message(group, t_arrow, x_from, x_to, text, response=False, label_x=None, label_ha="center"):
    yy = y(t_arrow)
    direction = 1.0 if x_to > x_from else -1.0
    ux = direction
    uy = 0.0
    end = x_to - direction * 0.012
    if response:
        ax.plot([x_from, end - direction * 0.035], [yy, yy], color=BLACK, linewidth=LW_ARROW,
                linestyle=(0, (3.2, 2.1)), solid_capstyle="butt", zorder=5)
    else:
        ax.plot([x_from, end - direction * 0.035], [yy, yy], color=BLACK, linewidth=LW_ARROW,
                solid_capstyle="butt", zorder=5)
    arrowhead(end, yy, ux, uy)
    ARROW_SPECS.append((group, x_from, x_to, t_arrow, response))
    lx = label_x if label_x is not None else (x_from + x_to) / 2
    label(group, lx, yy + LABEL_GAP, text, ha=label_ha, va="bottom")


def self_message(group, t_arrow, x_src, text):
    yy = y(t_arrow)
    w, h = 0.26, 0.08
    ax.plot([x_src, x_src + w, x_src + w, x_src + 0.045], [yy, yy, yy + h, yy + h],
            color=BLACK, linewidth=LW_ARROW, solid_capstyle="butt", solid_joinstyle="miter", zorder=5)
    arrowhead(x_src + 0.012, yy + h, -1.0, 0.0)
    ARROW_SPECS.append((group, x_src, x_src + w, t_arrow, False))
    label(group, x_src + 0.34, yy + LABEL_GAP, text, size=FS_MSG, ha="left", va="bottom")


def phase_bar(t_bar, title, group):
    yy = y(t_bar)
    ax.plot([0.18, 6.32], [yy, yy], color=BLACK, linewidth=LW_PHASE, zorder=4, solid_capstyle="butt")
    art = ax.text(3.25, yy, title, ha="center", va="center", fontsize=FS_PHASE, fontweight="bold",
                  color=BLACK, zorder=10,
                  bbox=dict(boxstyle="square,pad=0.20", facecolor=WHITE, edgecolor="none"))
    TEXT_ARTISTS.append((group, art))


def frame(x0, x1, t_top, t_bottom):
    ax.add_patch(Rectangle((x0, y(t_bottom)), x1 - x0, t_bottom - t_top, facecolor="none",
                           edgecolor=BLACK, linewidth=LW_FRAME, zorder=1.2))


def white_patch(x0, y0, x1, y1, zorder=9):
    ax.add_patch(Rectangle((x0, y0), x1 - x0, y1 - y0, facecolor=WHITE, edgecolor="none", zorder=zorder))


def header_text(group, t_line, x_left, parts, size, gap=0.04, patch=True, ha="left", va="center"):
    total = rich_width(parts, gap)
    yy = y(t_line)
    draw_x = x_left
    if ha == "center":
        draw_x = x_left - total / 2
    elif ha == "right":
        draw_x = x_left - total
    if patch:
        white_patch(draw_x - 0.05, yy - 0.065, draw_x + total + 0.05, yy + 0.065, zorder=7)
    draw_rich(draw_x, yy, parts, ha="left", va=va, zorder=10, gap=gap)
    for art in ax.texts[-len(parts):]:
        TEXT_ARTISTS.append((group, art))


def stick_figure(x, top_y, height=0.30):
    r = 0.052
    head_cy = top_y - r - 0.006
    ax.add_patch(Circle((x, head_cy), r, facecolor=WHITE, edgecolor=BLACK, linewidth=0.8, zorder=6))
    neck = head_cy - r
    body_bottom = top_y - height * 0.72
    arms_y = neck - (neck - body_bottom) * 0.32
    ax.plot([x, x], [neck, body_bottom], color=BLACK, linewidth=0.8, zorder=6)
    ax.plot([x - 0.085, x + 0.085], [arms_y - 0.012, arms_y + 0.012], color=BLACK, linewidth=0.8, zorder=6)
    ax.plot([x, x - 0.08], [body_bottom, top_y - height], color=BLACK, linewidth=0.8, zorder=6)
    ax.plot([x, x + 0.08], [body_bottom, top_y - height], color=BLACK, linewidth=0.8, zorder=6)


def participant_box(x, cy, name_lines, sub_lines):
    w, h = 0.76, 0.44
    y0 = cy - h / 2
    box = FancyBboxPatch((x - w / 2, y0), w, h, boxstyle="round,pad=0,rounding_size=0.045",
                         facecolor=WHITE, edgecolor=BLACK, linewidth=LW_BOX, zorder=4)
    ax.add_patch(box)
    PARTICIPANT_RECTS.append((x - w / 2, y0, x + w / 2, y0 + h))
    lines = [(line, FS_NAME, "bold", 0.098) for line in name_lines] + \
            [(line, FS_SUB, "normal", 0.086) for line in sub_lines]
    total = sum(lh for _, _, _, lh in lines)
    cur = cy + total / 2
    for text, size, weight, lh in lines:
        cur -= lh
        art = ax.text(x, cur + lh / 2, text, ha="center", va="center", fontsize=size, fontweight=weight,
                      color=BLACK, zorder=8)
        TEXT_ARTISTS.append((f"box-{x}-{text}", art))


def actor(x, top_y, name_lines, height=0.26):
    stick_figure(x, top_y, height)
    for line, cy, size, weight in name_lines:
        art = ax.text(x, cy, line, ha="center", va="center", fontsize=size, fontweight=weight,
                      color=BLACK, zorder=8)
        TEXT_ARTISTS.append((f"actor-{x}-{line}", art))


# --- frames and phase bars -------------------------------------------------
frame(0.48, 2.71, ALT_TOP, ALT_BOTTOM)
frame(1.56, 6.43, LOOP_TOP, LOOP_BOTTOM)

phase_bar(BAR1, "1. Проверки клиента, approve залога и вызов acceptLoan", "bar1")
phase_bar(BAR2, "2. Индексация (viem) и уведомление кредитора — независимо от запросов клиента", "bar2")
phase_bar(BAR3, "3. Обновление данных заёмщика: GET /loans/{id} по таймеру 5 с, без уведомления", "bar3")

# --- lifelines -------------------------------------------------------------
LIFE_TOP = y(0.49)
LIFE_BOTTOM = 0.56
for x in X:
    ax.plot([x, x], [LIFE_TOP, LIFE_BOTTOM], color=BLACK, linewidth=LW_LIFE,
            linestyle=(0, (3.0, 2.4)), dash_capstyle="butt", zorder=2)

# --- participants ----------------------------------------------------------
participant_box(X[1], y(0.27), ["Клиент /", "кошелёк"], ["React, wagmi,", "MetaMask"])
participant_box(X[2], y(0.27), ["Токены ERC-20"], ["залог и заём"])
participant_box(X[3], y(0.27), ["P2PLending"], ["смарт-контракт"])
participant_box(X[4], y(0.27), ["Индексатор"], ["viem:", "eth_getLogs"])
participant_box(X[5], y(0.27), ["БД"], ["PostgreSQL"])
participant_box(X[6], y(0.27), ["Сервер / API"], ["NestJS: REST,", "Socket.IO"])
actor(X[0], H - 0.015, [("Заёмщик", H - 0.360, FS_ACTOR, "bold")])
actor(X[7], H - 0.015, [("Кредитор", H - 0.335, FS_ACTOR, "bold"),
                         ("(его клиент)", H - 0.440, FS_ACTOR_SUB, "normal")])

participant_box(X[1], 0.34, ["Клиент /", "кошелёк"], ["React, wagmi,", "MetaMask"])
participant_box(X[2], 0.34, ["Токены ERC-20"], ["залог и заём"])
participant_box(X[3], 0.34, ["P2PLending"], ["смарт-контракт"])
participant_box(X[4], 0.34, ["Индексатор"], ["viem:", "eth_getLogs"])
participant_box(X[5], 0.34, ["БД"], ["PostgreSQL"])
participant_box(X[6], 0.34, ["Сервер / API"], ["NestJS: REST,", "Socket.IO"])
stick_figure(X[0], 0.34, 0.26)
stick_figure(X[7], 0.33, 0.26)
for text, cy, size, weight in (("Заёмщик", 0.460, FS_ACTOR, "bold"),):
    art = ax.text(X[0], cy, text, ha="center", va="center", fontsize=size, fontweight=weight, color=BLACK, zorder=8)
    TEXT_ARTISTS.append((f"actor-bottom-{text}", art))
for text, cy, size, weight in (("Кредитор", 0.495, FS_ACTOR, "bold"), ("(его клиент)", 0.395, FS_ACTOR_SUB, "normal")):
    art = ax.text(X[7], cy, text, ha="center", va="center", fontsize=size, fontweight=weight, color=BLACK, zorder=8)
    TEXT_ARTISTS.append((f"actor-bottom-{text}", art))

# --- precondition note -----------------------------------------------------
ax.add_patch(Rectangle((0.18, y(PRE_BOTTOM)), 6.14, PRE_BOTTOM - PRE_TOP, facecolor=WHITE,
                       edgecolor=BLACK, linewidth=LW_FRAME, zorder=3))
pre_parts = [
    ("Предусловие:", "bold", "normal", FS_PRE),
    ("предложение в статусе OPEN, сумма займа уже в контракте; заёмщик авторизован; "
     "клиент кредитора подключён к Socket.IO.",
     "normal", "normal", FS_PRE),
]
pre_total = rich_width(pre_parts, 0.04)
if 0.27 + pre_total > 6.27:
    raise SystemExit(f"precondition note too wide: {0.27 + pre_total:.2f} in")
draw_rich(0.27, y((PRE_TOP + PRE_BOTTOM) / 2), pre_parts, ha="left", va="center", zorder=8, gap=0.04)
for art in ax.texts[-len(pre_parts):]:
    TEXT_ARTISTS.append(("precondition", art))

# --- messages --------------------------------------------------------------
message("1", AT["1"], X[0], X[1], "1. нажать «Принять заём» (loanId)", label_x=0.82)

self_message("2", AT["2"], X[1],
             "2. проверки: кошелёк подключён, право принять (не кредитор, адрес заёмщика),\n"
             "баланс залога (balanceOf) ≥ суммы; allowance (eth_call)")

header_text("alt", ALT_TOP, 0.56,
            [("alt", "bold", "normal", FS_FRAME), ("[allowance < collateralAmount]", "normal", "normal", FS_FRAME)],
            FS_FRAME, gap=0.05)

message("3", AT["3"], X[1], X[2], "3. approve(P2PLending, collateralAmount) — tx")
message("4", AT["4"], X[2], X[1], "4. receipt (approve подтверждён)", response=True)

# else divider and note, two lines: guard above the dashed divider, note below it
y_div = y(ALT_ELSE)
ax.plot([0.50, 2.69], [y_div, y_div], color=BLACK, linewidth=0.5, linestyle=(0, (2.6, 2.0)), zorder=6)
else_parts = [("else", "bold", "normal", 6.7), ("[allowance ≥ collateralAmount]", "normal", "normal", 6.7)]
else_total = rich_width(else_parts, 0.05)
note_line = "approve не требуется — сразу acceptLoan"
note_total = measure(note_line, 6.4, "normal", "italic")
white_patch(0.50, y_div - 0.105, 0.60 + max(else_total, note_total), y_div + 0.105, zorder=7)
draw_rich(0.58, y_div + 0.052, else_parts, ha="left", va="center", zorder=10, gap=0.05)
TEXT_ARTISTS.append(("else-guard", ax.texts[-1]))
TEXT_ARTISTS.append(("else-guard", ax.texts[-2]))
note_art = ax.text(0.58, y_div - 0.062, note_line, ha="left", va="center", fontsize=6.4,
                   fontstyle="italic", color=BLACK, zorder=10)
TEXT_ARTISTS.append(("else-note", note_art))

message("5", AT["5"], X[1], X[3], "5. acceptLoan(loanId) — tx")

self_message("6", AT["6"], X[3],
             "6. проверки: статус OPEN, не кредитор, адрес заёмщика;\n"
             "состояние: borrower, deadline = now + duration, status = ACTIVE")

message("7", AT["7"], X[3], X[2],
        "7. safeTransferFrom(collateralToken: заёмщик → контракт, collateralAmount)")
message("8", AT["8"], X[3], X[2],
        "8. safeTransfer(loanToken: контракт → заёмщик, principal)")
self_message("9", AT["9"], X[3], "9. emit LoanAccepted(loanId, lender, borrower, deadline)")
message("10", AT["10"], X[3], X[1], "10. receipt (успех) → toast; invalidateQueries()", response=True)

header_text("loop", LOOP_TOP, 1.64,
            [("loop", "bold", "normal", FS_LOOP), ("[каждые POLL_INTERVAL_MS]", "normal", "normal", FS_LOOP)],
            FS_LOOP, gap=0.05)

message("11", AT["11"], X[4], X[3],
        "11. eth_getLogs(from = lastBlock + 1 .. to = latest − CONFIRMATIONS)")
message("12", AT["12"], X[3], X[4], "12. LoanAccepted (событие)", response=True)
message("13", AT["13"], X[4], X[5],
        "13. транзакция БД: Loan = ACTIVE (borrower, deadline); LoanEvent = ACCEPTED;\n"
        "Notification = OFFER_ACCEPTED (кредитору); IndexerState.lastBlock = to")
message("14", AT["14"], X[5], X[4], "14. COMMIT; созданные уведомления", response=True)
message("15", AT["15"], X[4], X[6], "15. notifications.send(created) после коммита")
message("16", AT["16"], X[6], X[7],
        "16. WS 'notification' (комната кредитора user:<id>)\n→ toast; invalidateQueries()",
        label_x=6.38, label_ha="right")

message("17", AT["17"], X[1], X[6], "17. GET /loans/{id} (опрос каждые 5 с)")
message("18", AT["18"], X[6], X[5], "18. SELECT loan, events")
message("19", AT["19"], X[5], X[6], "19. статус ACTIVE, borrower, deadline", response=True)
message("20", AT["20"], X[6], X[1], "20. JSON: ACTIVE, borrower, deadline", response=True)
message("21", AT["21"], X[1], X[0], "21. обновлённая карточка займа", response=True, label_x=0.88)

# --- checks ----------------------------------------------------------------
fig.canvas.draw()
renderer = fig.canvas.get_renderer()

boxes = []
for group, art in TEXT_ARTISTS:
    bb = art.get_window_extent(renderer=renderer)
    inv = ax.transData.inverted()
    (x0, y0), (x1, y1) = inv.transform([[bb.x0, bb.y0], [bb.x1, bb.y1]])
    boxes.append((group, art.get_text(), x0, y0, x1, y1))

warnings = []
for group, text, x0, y0, x1, y1 in boxes:
    if x0 < 0.005 or x1 > W - 0.005 or y0 < 0.005 or y1 > H - 0.005:
        warnings.append(f"text outside figure: {text!r} -> {x0:.2f},{y0:.2f},{x1:.2f},{y1:.2f}")

for i in range(len(boxes)):
    gi, ti, ax0, ay0, ax1, ay1 = boxes[i]
    for bx0, by0, bx1, by1 in PARTICIPANT_RECTS:
        if gi.startswith("box-"):
            continue
        ox = min(ax1, bx1) - max(ax0, bx0)
        oy = min(ay1, by1) - max(ay0, by0)
        if ox > 0.012 and oy > 0.012:
            warnings.append(f"text overlaps participant box ({ox:.3f}x{oy:.3f}): {ti!r}")
    for j in range(i + 1, len(boxes)):
        gj, tj, bx0, by0, bx1, by1 = boxes[j]
        if gi == gj:
            continue
        ox = min(ax1, bx1) - max(ax0, bx0)
        oy = min(ay1, by1) - max(ay0, by0)
        if ox > 0.012 and oy > 0.012:
            warnings.append(f"text overlap ({ox:.3f}x{oy:.3f}): {ti!r} <> {tj!r}")

numbers = sorted(int(group) for group, *_ in ARROW_SPECS if group.isdigit())
if numbers != list(range(1, 22)):
    warnings.append(f"message numbering is not 1..21: {numbers}")

for wmsg in warnings:
    print("WARNING:", wmsg)
print(f"labels: {len(boxes)}, arrows: {len(ARROW_SPECS)}, size: {W:.2f}x{H:.2f} in, "
      f"png: {W * DPI:.0f}x{H * DPI:.0f} px")
print(f"at 16 cm width the figure is {H * 16 / W:.1f} cm tall")
if warnings:
    raise SystemExit(1)

fig.savefig(OUT, dpi=DPI, facecolor=WHITE)
Image.open(OUT).convert("RGB").save(OUT, dpi=(DPI, DPI))
print(f"saved {OUT}")
