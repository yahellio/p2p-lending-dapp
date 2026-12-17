"""Рисунок 3.1 — структурная схема архитектуры P2P Lending (300 dpi)."""

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Ellipse, FancyArrowPatch, Rectangle
from matplotlib.path import Path as MplPath
from PIL import Image

plt.rcParams["font.family"] = "Times New Roman"
plt.rcParams["pdf.fonttype"] = 42
plt.rcParams["ps.fonttype"] = 42

OUT = Path(__file__).with_name("architecture_v2.png")

W, H = 6.50, 5.64
BLACK = "#000000"
WHITE = "#ffffff"
FS_TITLE = 9.5
FS_NAME = 8.0
FS_DESC = 7.4
FS_EXT = 7.2
FS_LABEL = 7.5
LW_BOX = 0.85
LW_FRAME = 0.95
LW_ARROW = 0.75

fig = plt.figure(figsize=(W, H), dpi=300, facecolor=WHITE)
ax = fig.add_axes([0, 0, 1, 1])
ax.set_xlim(0, W)
ax.set_ylim(0, H)
ax.axis("off")

arrow_specs = []
icon_boxes = []


def level(x0, y0, x1, y1, title, title_x=None):
    ax.add_patch(Rectangle((x0, y0), x1 - x0, y1 - y0, facecolor=WHITE,
                           edgecolor=BLACK, linewidth=LW_FRAME, zorder=1))
    ax.text((x0 + x1) / 2 if title_x is None else title_x, y1 - 0.09, title,
            ha="center", va="center",
            fontsize=FS_TITLE, fontweight="bold", color=BLACK, zorder=6)


def component(x, y, w, h, name, desc=(), stereotype=None, icon=True,
              name_size=FS_NAME, desc_size=FS_DESC, text_dx=-0.06,
              text_dy=0.0):
    ax.add_patch(Rectangle((x, y), w, h, facecolor=WHITE, edgecolor=BLACK,
                           linewidth=LW_BOX, zorder=3))
    lines = []
    if stereotype:
        lines.append((stereotype, FS_EXT, "normal"))
    lines.append((name, name_size, "bold"))
    lines.extend((line, desc_size, "normal") for line in desc)

    heights = [size * 1.22 / 72 for _, size, _ in lines]
    block_h = sum(heights)
    cx = x + w / 2 + text_dx
    top = y + h / 2 + text_dy + block_h / 2
    cur = top
    for (text, size, weight), lh in zip(lines, heights):
        ax.text(cx, cur - lh / 2, text, ha="center", va="center", fontsize=size,
                fontweight=weight, color=BLACK, zorder=6)
        cur -= lh
    if icon:
        draw_component_icon(x + w, y + h)


def draw_component_icon(x1, y1, iw=0.17, ih=0.085, tab_w=0.038, tab_h=0.032,
                        margin=0.04):
    ix = x1 - margin - iw
    iy = y1 - margin - ih
    ax.add_patch(Rectangle((ix, iy), iw, ih, facecolor=WHITE, edgecolor=BLACK,
                           linewidth=0.55, zorder=5))
    ax.add_patch(Rectangle((ix - tab_w, iy + ih - tab_h - 0.015), tab_w, tab_h,
                           facecolor=WHITE, edgecolor=BLACK, linewidth=0.5,
                           zorder=5))
    ax.add_patch(Rectangle((ix - tab_w, iy + 0.015), tab_w, tab_h,
                           facecolor=WHITE, edgecolor=BLACK, linewidth=0.5,
                           zorder=5))
    icon_boxes.append((ix - tab_w, iy, ix + iw, iy + ih))


def database(x, y, w, h, name, desc=(), text_dy=0.0):
    ry = 0.085
    cx = x + w / 2
    ax.add_patch(Ellipse((cx, y + ry), w, 2 * ry, facecolor=WHITE,
                         edgecolor=BLACK, linewidth=LW_BOX, zorder=3))
    ax.add_patch(Rectangle((x, y + ry), w, h - 2 * ry, facecolor=WHITE,
                           edgecolor="none", zorder=4))
    ax.plot([x, x], [y + ry, y + h - ry], color=BLACK, linewidth=LW_BOX,
            zorder=5)
    ax.plot([x + w, x + w], [y + ry, y + h - ry], color=BLACK,
            linewidth=LW_BOX, zorder=5)
    ax.add_patch(Ellipse((cx, y + h - ry), w, 2 * ry, facecolor=WHITE,
                         edgecolor=BLACK, linewidth=LW_BOX, zorder=5))

    lines = [(name, FS_NAME, "bold")] + [(line, FS_EXT, "normal") for line in desc]
    heights = [size * 1.22 / 72 for _, size, _ in lines]
    block_h = sum(heights)
    top = y + h / 2 + 0.01 + text_dy + block_h / 2
    cur = top
    for (text, size, weight), lh in zip(lines, heights):
        ax.text(cx, cur - lh / 2, text, ha="center", va="center", fontsize=size,
                fontweight=weight, color=BLACK, zorder=6)
        cur -= lh


def arrow(pts, label=None, lx=None, ly=None, ha="center", va="center",
          label_size=FS_LABEL, zorder=7):
    if len(pts) == 2:
        patch = FancyArrowPatch(pts[0], pts[1], arrowstyle="<|-|>",
                                mutation_scale=8.0, linewidth=LW_ARROW,
                                color=BLACK, shrinkA=0.6, shrinkB=0.6,
                                zorder=zorder, joinstyle="miter")
    elif len(pts) == 4:
        path = MplPath(pts, [MplPath.MOVETO, MplPath.CURVE4, MplPath.CURVE4,
                             MplPath.CURVE4])
        patch = FancyArrowPatch(path=path, arrowstyle="<|-|>",
                                mutation_scale=8.0, linewidth=LW_ARROW,
                                color=BLACK, shrinkA=0.6, shrinkB=0.6,
                                zorder=zorder)
    else:
        raise ValueError("arrow supports straight or cubic Bezier paths")
    ax.add_patch(patch)
    arrow_specs.append((type(patch.get_arrowstyle()).__name__, pts))
    if label:
        if lx is None or ly is None:
            lx = (pts[0][0] + pts[-1][0]) / 2
            ly = (pts[0][1] + pts[-1][1]) / 2
        ax.text(lx, ly, label, ha=ha, va=va, fontsize=label_size,
                color=BLACK, zorder=10, linespacing=1.05,
                bbox=dict(boxstyle="square,pad=0.22", facecolor=WHITE,
                          edgecolor="none"))
def bezier_point(pts, t):
    p0, p1, p2, p3 = pts
    mt = 1.0 - t
    x = mt ** 3 * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t ** 3 * p3[0]
    y = mt ** 3 * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t ** 3 * p3[1]
    return x, y


def bridge(pts, t0, t1, lw=2.8):
    ts = [t0 + (t1 - t0) * i / 24 for i in range(25)]
    xy = [bezier_point(pts, t) for t in ts]
    ax.plot([p[0] for p in xy], [p[1] for p in xy], color=WHITE, linewidth=lw,
            zorder=8, solid_capstyle="round")


level(0.42, 4.84, 6.46, 5.58, "Клиентский уровень (Frontend / React SPA)")
level(0.30, 1.26, 5.24, 4.64, "Серверный уровень (Backend / Node.js & NestJS)")
level(0.08, 0.04, 6.46, 1.06, "Уровень данных и внешних сервисов",
      title_x=3.50)

component(0.62, 4.92, 2.23, 0.45, "Веб-интерфейс (React SPA)",
          ["React, TypeScript, Tailwind,", "TanStack Query, socket.io-client"])
component(4.60, 4.92, 1.60, 0.45, "Кошелёк пользователя", ["(MetaMask, wagmi)"],
          text_dx=-0.10)

component(0.58, 4.00, 2.68, 0.42, "Конвейер обработки (Middleware)",
          ["JWT-аутентификация · Zod-валидация"])
component(0.58, 3.36, 2.68, 0.44, "REST-контроллеры",
          ["auth, users, loans, requests,", "tokens, notifications"])
component(0.58, 2.70, 2.37, 0.48, "Сервисы бизнес-логики",
          ["auth, users, requests,", "loans, tokens"])
component(3.60, 2.70, 1.58, 0.48, "Модуль уведомлений",
          ["(Socket.IO Gateway,", "планировщик сроков)"], text_dx=-0.09)
component(0.95, 2.02, 1.35, 0.46, "Доступ к данным", ["(Prisma ORM)"],
          text_dx=-0.08)
component(3.55, 2.02, 1.45, 0.46, "Индексатор событий",
          ["(viem: eth_getLogs, eth_call)"], text_dx=-0.09)
component(3.75, 1.36, 1.43, 0.42, "Клиент блокчейна",
          ["(chain / viem: RPC, ABI)"], text_dx=-0.09)

component(0.22, 0.10, 1.30, 0.74, "CoinGecko API",
          ["(курсы токенов в USD)"], stereotype="«External Service»")
database(1.68, 0.07, 1.50, 0.77, "СУБД PostgreSQL",
         ["«База данных»", "(аккаунты, займы,", "заявки, уведомления)"],
         text_dy=-0.07)
component(4.05, 0.10, 2.27, 0.74, "Блокчейн-узел Ethereum",
          ["(Anvil / Sepolia): контракт P2PLending,",
           "токены ERC-20 (tUSDC, tWETH, tWBTC)"],
          stereotype="«External Service»")

arrow([(1.02, 4.92), (1.02, 4.42)], "HTTPS (REST API, JWT)", 1.14, 4.74, ha="left")
arrow([(2.68, 4.92), (4.42, 4.86), (4.75, 4.76), (4.75, 3.18)],
      "WSS (Socket.IO, уведомления)", 4.63, 3.95, ha="right")
arrow([(2.85, 5.145), (4.60, 5.145)], "EIP-1193 (подпись, вызовы)", 3.725, 5.26)

arrow([(5.40, 4.92), (5.40, 0.84)], "подпись / транзакции\n(JSON-RPC)",
      5.52, 3.25, ha="left")

arrow([(1.92, 4.00), (1.92, 3.80)], "запросы / ответы", 2.04, 3.90, ha="left")
arrow([(1.92, 3.36), (1.92, 3.18)], "вызовы / результаты", 2.04, 3.27, ha="left")
arrow([(3.26, 3.62), (4.35, 3.18)], "REST-уведомления", 4.02, 3.42)
arrow([(1.30, 2.70), (1.30, 2.48)], "транзакции / данные", 1.42, 2.59, ha="left")
arrow([(3.60, 2.90), (2.30, 2.48)], "уведомления, сроки займов", 3.35, 2.61)
arrow([(2.30, 2.25), (3.55, 2.25)], "займы, события", 2.95, 2.38)
arrow([(4.15, 2.70), (4.15, 2.48)], "уведомления", 4.27, 2.59, ha="left")
arrow([(4.15, 2.02), (4.15, 1.78)], "события, eth_call", 4.27, 1.90, ha="left")

s_b = [(0.80, 2.70), (0.80, 1.95), (1.10, 1.55), (3.75, 1.55)]
bridge(s_b, 0.63, 0.73)
arrow(s_b, "JSON-RPC (ERC-20)", 2.95, 1.70)

arrow([(1.70, 2.02), (2.25, 0.84)], "SQL (TCP/IP)", 1.94, 1.16, ha="left")
arrow([(0.58, 2.94), (0.36, 2.60), (0.48, 1.30), (0.87, 0.84)],
      "HTTPS (курсы USD)", 0.95, 1.16, ha="left")
arrow([(4.55, 1.36), (4.80, 0.84)], "JSON-RPC (eth_getLogs, eth_call)",
      4.50, 1.16)

fig.canvas.draw()
renderer = fig.canvas.get_renderer()

bad = [(style, pts) for style, pts in arrow_specs if style != "CurveFilledAB"]
print(f"arrows: {len(arrow_specs)}, bidirectional: {len(arrow_specs) - len(bad)}")
assert not bad, f"found one-way arrows: {bad}"

for artist in ax.texts:
    bb = artist.get_window_extent(renderer=renderer)
    inv = ax.transData.inverted()
    (x0, y0), (x1, y1) = inv.transform([[bb.x0, bb.y0], [bb.x1, bb.y1]])
    if x0 < -0.01 or x1 > W + 0.01 or y0 < -0.01 or y1 > H + 0.01:
        print(f"WARNING text outside figure: {artist.get_text()!r} -> {x0:.2f},{y0:.2f},{x1:.2f},{y1:.2f}")

for artist in ax.texts:
    bb = artist.get_window_extent(renderer=renderer)
    inv = ax.transData.inverted()
    (tx0, ty0), (tx1, ty1) = inv.transform([[bb.x0, bb.y0], [bb.x1, bb.y1]])
    for ix0, iy0, ix1, iy1 in icon_boxes:
        if tx1 > ix0 + 0.005 and tx0 < ix1 - 0.005 and ty1 > iy0 + 0.005 and ty0 < iy1 - 0.005:
            print(f"WARNING text overlaps icon: {artist.get_text()!r}")

fig.savefig(OUT, dpi=300, facecolor=WHITE)
Image.open(OUT).convert("RGB").save(OUT, dpi=(300, 300))
print(f"saved {OUT} ({fig.get_size_inches()[0] * 300:.0f}x{fig.get_size_inches()[1] * 300:.0f} px)")
