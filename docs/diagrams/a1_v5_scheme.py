"""Генератор схемы программы А1 (23 блока, 3 колонки, блоки-действия)."""

import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

SHEET_W = 841.0
SHEET_H = 594.0

FRAME_L = 20.0
FRAME_T = 34.0
FRAME_R = 816.0
FRAME_B = 589.0

TB_X = 631.0
TB_Y = 534.0
TB_W = 185.0
TB_H = 55.0

FULL_PT = 16.0
SIDE_PT = 13.5
ERR_PT = 13.0
NUM_PT = 18.0
BRANCH_PT = 14.0
ANNOT_PT = 10.5

LINE = 0.26
HEAD_LEN = 3.2
HEAD_HALF = 1.05
IO_S = 8.0
IO_S_SMALL = 6.0
DEC_H = 26.0
TERM_H = 22.0
LOOP_H = 24.0
CONN_D = 20.0

FONT_REG = "C:/Windows/Fonts/times.ttf"
FONT_ITAL = "C:/Windows/Fonts/timesi.ttf"


def mm(v, dpi):
    return v * dpi / 25.4


def wrap_text(text, font, max_w, dpi):
    limit = mm(max_w, dpi)
    lines = []
    for para in text.split("\n"):
        words = para.split()
        cur = ""
        for word in words:
            trial = word if not cur else cur + " " + word
            if font.getlength(trial) <= limit or not cur:
                cur = trial
            else:
                lines.append(cur)
                cur = word
        if cur:
            lines.append(cur)
    return lines


class Flow:
    def __init__(self, dpi=300):
        self.dpi = dpi
        self.scale = dpi / 25.4
        self.img = Image.new("L", (int(round(SHEET_W * self.scale)), int(round(SHEET_H * self.scale))), 255)
        self.d = ImageDraw.Draw(self.img)
        self.fonts = {}
        self.boxes = []
        self.arrows = []
        self.lines = []
        self.labels = []
        self.nums = []
        self.warnings = []

    def font(self, pt, italic=False):
        key = (round(pt, 2), italic)
        if key not in self.fonts:
            path = FONT_ITAL if italic else FONT_REG
            self.fonts[key] = ImageFont.truetype(path, int(round(pt * self.dpi / 72.0)))
        return self.fonts[key]

    def px(self, v):
        return v * self.scale

    def line(self, pts, width=LINE):
        self.lines.append(([(float(x), float(y)) for x, y in pts], width))

    def arrow(self, pts, width=LINE, head=True):
        self.arrows.append(([(float(x), float(y)) for x, y in pts], width, head))

    def label(self, text, x, y, anchor="mm", pt=BRANCH_PT, italic=False):
        self.labels.append((text, x, y, anchor, pt, italic))

    def note(self, text, x, y, anchor="lm", pt=ANNOT_PT):
        self.labels.append((text, x, y, anchor, pt, True))

    # ------------------------------------------------------------------ boxes
    def block(self, kind, x, top, w, text, num=None, font_pt=FULL_PT, wrap_w=None,
              min_h=21.0, center=None, io_s=None, h=None, italic=False, wrap=None):
        if kind == "connector":
            d = CONN_D
            b = dict(kind=kind, x=x, top=top, w=d, h=d, cx=x + d / 2, cy=top + d / 2,
                     bottom=top + d, right=x + d, text=text, num=None, font_pt=17.0,
                     italic=False, lines=[text], io_s=None)
            self.boxes.append(b)
            return b

        if kind == "decision":
            h = DEC_H
            wrap_w = w * 0.72 if wrap_w is None else wrap_w
            font_pt = font_pt
            lf = font_pt * 1.2 * 25.4 / 72
            f = self.font(font_pt, italic)
            lines = wrap_text(text, f, wrap_w, self.dpi)
            min_h = max(DEC_H, math.ceil(len(lines) * lf + 8.0))
            h = min_h
        elif kind == "terminator":
            h = TERM_H if h is None else h
            wrap_w = w - 30 if wrap_w is None else wrap_w
            f = self.font(font_pt, italic)
            lines = wrap_text(text, f, wrap_w, self.dpi)
        elif kind in ("loop", "loop_end"):
            h = LOOP_H if h is None else h
            wrap_w = w - 20 if wrap_w is None else wrap_w
            f = self.font(font_pt, italic)
            lines = wrap_text(text, f, wrap_w, self.dpi)
        else:
            io = kind == "io"
            if io_s is None:
                io_s = IO_S if w >= 100 else IO_S_SMALL
            if wrap_w is None:
                wrap_w = w - (io_s + 10.0 if io else 12.0)
            f = self.font(font_pt, italic)
            lines = wrap_text(text, f, wrap_w, self.dpi)
            if h is None:
                lf = font_pt * 1.2 * 25.4 / 72
                h = max(min_h, math.ceil(len(lines) * lf + 7.8))

        b = dict(kind=kind, x=x, top=top, w=w, h=h, cx=x + w / 2, cy=top + h / 2,
                 bottom=top + h, right=x + w, text=text, num=num, font_pt=font_pt,
                 italic=italic, lines=lines, io_s=io_s, wrap_w=wrap_w)
        if center is not None:
            b["top"] = center - h / 2
            b["cy"] = center
            b["bottom"] = center + h / 2
        self.boxes.append(b)

        for ln in lines:
            if f.getlength(ln) > mm(wrap_w, self.dpi) + 1:
                self.warnings.append(f"overflow in #{num}: '{ln}'")

        if num is not None:
            if kind in ("process", "io"):
                if w >= 100:
                    off = 13.0 if not io else 13.0
                    bw, bh = 10.0, 7.2
                else:
                    off = 10.0 if not io else 11.0
                    bw, bh = 9.0, 6.8
                self.nums.append((b["x"] + off, b["top"], str(num), bw, bh))
            elif kind == "decision":
                self.nums.append((b["x"] + 0.12 * w, b["top"] + 0.24 * h, str(num), 10.0, 8.0))
            else:
                self.nums.append((b["x"] + 15.0, b["top"], str(num), 10.0, 7.2))
        return b

    def process(self, x, top, w, text, num=None, **kw):
        return self.block("process", x, top, w, text, num, **kw)

    def io(self, x, top, w, text, num=None, **kw):
        return self.block("io", x, top, w, text, num, **kw)

    def decision(self, x, top, w, text, num=None, **kw):
        return self.block("decision", x, top, w, text, num, **kw)

    def terminator(self, x, top, w, text, num=None, **kw):
        return self.block("terminator", x, top, w, text, num, **kw)

    def loop(self, x, top, w, text, num=None, **kw):
        return self.block("loop", x, top, w, text, num, **kw)

    def loop_end(self, x, top, w, text, num=None, **kw):
        return self.block("loop_end", x, top, w, text, num, **kw)

    def connector(self, cx, top, label):
        return self.block("connector", cx - CONN_D / 2, top, CONN_D, label, None)

    # --------------------------------------------------------------- geometry
    @staticmethod
    def left_mid(b):
        if b["kind"] == "io":
            return b["x"] + b["io_s"] / 2, b["cy"]
        if b["kind"] == "decision":
            return b["x"], b["cy"]
        if b["kind"] == "terminator":
            return b["x"], b["cy"]
        return b["x"], b["cy"]

    @staticmethod
    def right_mid(b):
        if b["kind"] == "io":
            return b["right"] - b["io_s"] / 2, b["cy"]
        return b["right"], b["cy"]

    # --------------------------------------------------------------- drawing
    def draw_poly(self, pts, width=LINE):
        s = self.scale
        p = [(x * s, y * s) for x, y in pts]
        self.d.polygon(p, fill=255)
        n = len(p)
        for i in range(n):
            self.d.line([p[i], p[(i + 1) % n]], fill=0, width=max(1, int(round(width * s))))

    def draw_box(self, b):
        s = self.scale
        x, y, w, h = b["x"], b["top"], b["w"], b["h"]
        lw = max(1, int(round(LINE * s)))
        p0 = (x * s, y * s)
        p1 = ((x + w) * s, (y + h) * s)
        k = b["kind"]
        if k == "process":
            self.d.rectangle([p0, p1], fill=255, outline=0, width=lw)
        elif k == "io":
            io_s = b["io_s"]
            pts = [(x + io_s, y), (x + w, y), (x + w - io_s, y + h), (x, y + h)]
            self.draw_poly(pts, LINE)
        elif k == "decision":
            pts = [(x, y + h / 2), (x + w / 2, y), (x + w, y + h / 2), (x + w / 2, y + h)]
            self.draw_poly(pts, LINE)
        elif k == "terminator":
            rad = (h / 2) * s
            self.d.rounded_rectangle([p0, p1], radius=rad, fill=255, outline=0, width=lw)
        elif k == "loop":
            c = 5.0
            pts = [(x, y + c), (x + c, y), (x + w - c, y), (x + w, y + c), (x + w, y + h), (x, y + h)]
            self.draw_poly(pts, LINE)
        elif k == "loop_end":
            c = 5.0
            pts = [(x, y), (x + w, y), (x + w, y + h - c), (x + w - c, y + h), (x + c, y + h), (x, y + h - c)]
            self.draw_poly(pts, LINE)
        elif k == "connector":
            self.d.ellipse([p0, p1], fill=255, outline=0, width=max(1, int(round(0.3 * s))))

    def draw_box_text(self, b):
        s = self.scale
        f = self.font(b["font_pt"], b["italic"])
        lines = b["lines"]
        if b["kind"] == "connector":
            self.d.text((b["cx"] * s, b["cy"] * s), b["text"], font=f, fill=0, anchor="mm")
            return
        lf = b["font_pt"] * 1.2 * 25.4 / 72
        total = len(lines) * lf
        y = b["cy"] - total / 2 + lf / 2
        for ln in lines:
            self.d.text((b["cx"] * s, y * s), ln, font=f, fill=0, anchor="mm")
            y += lf

    def draw_line(self, pts, width=LINE):
        s = self.scale
        p = [(x * s, y * s) for x, y in pts]
        w = max(1, int(round(width * s)))
        for i in range(len(p) - 1):
            self.d.line([p[i], p[i + 1]], fill=0, width=w)

    def draw_arrow(self, pts, width=LINE, head=True):
        s = self.scale
        p = [(x * s, y * s) for x, y in pts]
        w = max(1, int(round(width * s)))
        if head and len(p) >= 2:
            tip = p[-1]
            prev = p[-2]
            dx = tip[0] - prev[0]
            dy = tip[1] - prev[1]
            L = math.hypot(dx, dy)
            if L < 1e-6:
                return
            ux, uy = dx / L, dy / L
            hl = HEAD_LEN * s
            hw = HEAD_HALF * s
            if L < hl:
                hl = L * 0.75
            base = (tip[0] - ux * hl, tip[1] - uy * hl)
            px_, py_ = -uy, ux
            tri = [tip, (base[0] + px_ * hw, base[1] + py_ * hw), (base[0] - px_ * hw, base[1] - py_ * hw)]
            self.d.polygon(tri, fill=0)
            # draw all but last segment, then last shortened
            for i in range(len(p) - 2):
                self.d.line([p[i], p[i + 1]], fill=0, width=w)
            self.d.line([p[-2], base], fill=0, width=w)
        else:
            for i in range(len(p) - 1):
                self.d.line([p[i], p[i + 1]], fill=0, width=w)

    def draw_frame(self):
        s = self.scale
        lw = max(1, int(round(0.75 * s)))
        self.d.rectangle([(FRAME_L * s, FRAME_T * s), (FRAME_R * s, FRAME_B * s)], outline=0, width=lw)

    def tline(self, x1, y1, x2, y2, width):
        s = self.scale
        self.d.line([(x1 * s, y1 * s), (x2 * s, y2 * s)], fill=0, width=max(1, int(round(width * s))))

    def ttext(self, text, x, y, pt, anchor="mm"):
        s = self.scale
        self.d.text((x * s, y * s), text, font=self.font(pt, True), fill=0, anchor=anchor)

    def draw_title_block(self):
        x0, y0 = TB_X, TB_Y
        thick = 0.65
        thin = 0.30
        outer = 0.75
        # outer
        self.tline(x0, y0, x0 + TB_W, y0, outer)
        self.tline(x0, y0 + TB_H, x0 + TB_W, y0 + TB_H, outer)
        self.tline(x0, y0, x0, y0 + TB_H, outer)
        self.tline(x0 + TB_W, y0, x0 + TB_W, y0 + TB_H, outer)
        # verticals
        for x, ya, yb, w in [
            (7, 0, 25, thick), (17, 0, 55, thick), (40, 0, 55, thick), (55, 0, 55, thick),
            (65, 0, 55, thick), (135, 15, 55, thick), (140, 20, 35, thin), (145, 20, 35, thin),
            (150, 15, 35, thick), (166.72, 15, 35, thick), (155, 35, 40, thick),
        ]:
            self.tline(x0 + x, y0 + ya, x0 + x, y0 + yb, w)
        # horizontals
        self.tline(x0, y0 + 15, x0 + TB_W, y0 + 15, thick)
        self.tline(x0, y0 + 40, x0 + TB_W, y0 + 40, thick)
        for y, xa, xb, w in [
            (5, 0, 65, thin), (10, 0, 65, thin), (20, 0, 65, thick), (20, 135, 185, thick),
            (25, 0, 65, thick), (30, 0, 65, thin), (35, 0, 65, thin), (35, 135, 185, thick),
            (45, 0, 65, thin), (50, 0, 65, thin),
        ]:
            self.tline(x0 + xa, y0 + y, x0 + xb, y0 + y, w)

        # left table header (8 pt italic)
        for txt, xa, xb in [("Изм.", 0, 7), ("Лист", 7, 17), ("№ докум.", 17, 40), ("Подп.", 40, 55), ("Дата", 55, 65)]:
            self.ttext(txt, x0 + (xa + xb) / 2, y0 + 22.5, 8.0)
        self.ttext("Разработал", x0 + 1.5, y0 + 27.5, 8.0, "lm")
        self.ttext("Яхновец", x0 + 18.5, y0 + 27.5, 8.0, "lm")
        self.ttext("Проверил", x0 + 1.5, y0 + 32.5, 8.0, "lm")
        self.ttext("Петровская", x0 + 18.5, y0 + 32.5, 8.0, "lm")

        # right part
        self.ttext("ГУИР.351002. 030 СП", x0 + 125.0, y0 + 7.5, 14.0)
        title_lines = [
            "Веб-приложение для организации",
            "p2p кредитования на базе",
            "смарт-контрактов.",
            "Схема программы",
        ]
        lh = 12.0 * 1.2 * 25.4 / 72
        cy = y0 + 27.5
        y = cy - (len(title_lines) - 1) * lh / 2
        for ln in title_lines:
            self.ttext(ln, x0 + 100.0, y, 12.0)
            y += lh
        self.ttext("Лит.", x0 + 142.5, y0 + 17.5, 8.0)
        self.ttext("Масса", x0 + 158.36, y0 + 17.5, 8.0)
        self.ttext("Масштаб", x0 + 175.86, y0 + 17.5, 8.0)
        self.ttext("У", x0 + 142.5, y0 + 27.5, 10.0)
        self.ttext("Лист 1", x0 + 145.0, y0 + 37.5, 8.0)
        self.ttext("Листов 1", x0 + 170.0, y0 + 37.5, 8.0)
        self.ttext("ПОИТ гр. 351002", x0 + 160.0, y0 + 47.5, 14.0)

    def render(self):
        self.draw_frame()
        for b in self.boxes:
            self.draw_box(b)
        for b in self.boxes:
            self.draw_box_text(b)
        for pts, w in self.lines:
            self.draw_line(pts, w)
        for pts, w, head in self.arrows:
            self.draw_arrow(pts, w, head)
        for text, x, y, anchor, pt, italic in self.labels:
            f = self.font(pt, italic)
            self.d.text((self.px(x), self.px(y)), text, font=f, fill=0, anchor=anchor)
        # numbers with white gaps on top of borders
        for nx, ny, text, bw, bh in self.nums:
            s = self.scale
            self.d.rectangle(
                [((nx - bw / 2) * s, (ny - bh / 2) * s), ((nx + bw / 2) * s, (ny + bh / 2) * s)],
                fill=255,
            )
            self.d.text((nx * s, ny * s), text, font=self.font(NUM_PT, False), fill=0, anchor="mm")
        self.draw_title_block()


# ===========================================================================
#  Layout
# ===========================================================================

COL1_X, COL1_W, COL1_CX = 148.0, 100.0, 198.0
COL2_X, COL2_W, COL2_CX = 343.0, 100.0, 393.0
COL3_X, COL3_W, COL3_CX = 538.0, 100.0, 588.0
BLOCK_H = 25.4
GAP = 25.4
TOP = 85.0


def _place(f, kind, x, top, w, text, num, **kw):
    if kind == "term":
        return f.terminator(x, top, w, text, num, h=BLOCK_H)
    if kind == "io":
        return f.io(x, top, w, text, num, min_h=BLOCK_H, **kw)
    if kind == "loop":
        return f.loop(x, top, w, text, num, **kw)
    if kind == "loop_end":
        return f.loop_end(x, top, w, text, num, **kw)
    return f.process(x, top, w, text, num, min_h=BLOCK_H, **kw)


def _column(f, x, cx, items, head_label=None, tail_label=None, gap=GAP):
    cur = TOP
    head = None
    if head_label is not None:
        head = f.connector(cx, cur, head_label)
        cur = head["bottom"] + gap
    boxes = []
    for kind, text, num, kw in items:
        b = _place(f, kind, x, cur, 100.0, text, num, **kw)
        boxes.append(b)
        cur = b["bottom"] + gap
    tail = None
    if tail_label is not None:
        tail = f.connector(cx, cur, tail_label)
    if head is not None:
        f.arrow([(cx, head["bottom"]), (cx, boxes[0]["top"])])
    for a, b in zip(boxes, boxes[1:]):
        f.arrow([(cx, a["bottom"]), (cx, b["top"])])
    if tail is not None:
        f.arrow([(cx, boxes[-1]["bottom"]), (cx, tail["top"])])
    return boxes, head, tail


def build(dpi=300):
    f = Flow(dpi)

    col1 = [
        ("term", "Начало", 1, {}),
        ("proc", "Инициализация подсистем сервера", 2, {}),
        ("loop", "Цикл 1", 3, {"h": BLOCK_H}),
        ("io", "Прием HTTP-запроса / подключения Socket.IO", 4, {}),
        ("proc", "Проверка JWT-токена и прав доступа", 5, {}),
        ("proc", "Валидация входящих данных", 6, {}),
        ("proc", "Маршрутизация запроса по функциям", 7, {}),
        ("proc", "Обработка аутентификации и регистрации", 8, {"wrap_w": 93.5}),
    ]
    col2 = [
        ("proc", "Обработка профиля и привязки кошелька", 9, {}),
        ("proc", "Обработка заявок", 10, {}),
        ("proc", "Чтение займов и предложений", 11, {}),
        ("proc", "Получение токенов и курсов", 12, {}),
        ("proc", "Обработка уведомлений", 13, {}),
        ("proc", "Формирование HTTP-ответа", 14, {}),
        ("io", "Отправка HTTP-ответа", 15, {}),
        ("io", "Чтение событий смарт-контракта", 16, {}),
    ]
    col3 = [
        ("proc", "Транзакционная запись событий в БД", 17, {}),
        ("io", "Отправка WebSocket-уведомлений", 18, {}),
        ("proc", "Получение планировщиком времени блокчейна", 19, {}),
        ("proc", "Выборка активных займов и формирование уведомлений о сроке", 20, {}),
        ("io", "Отправка WebSocket-уведомлений о сроке", 21, {}),
        ("loop_end", "Конец цикла 1", 22, {"h": 28.4}),
        ("term", "Конец", 23, {}),
    ]

    _column(f, COL1_X, COL1_CX, col1, tail_label="1", gap=31.075)
    _column(f, COL2_X, COL2_CX, col2, head_label="1", tail_label="2")
    _column(f, COL3_X, COL3_CX, col3, head_label="2")

    return f


def main():
    out_dir = HERE
    dpi = 300
    f = build(dpi)
    for w in f.warnings:
        print("WARN:", w)
    f.render()
    sheet = os.path.join(out_dir, "a1_v5_sheet.png")
    f.img.save(sheet, dpi=(dpi, dpi), optimize=True)
    print("saved", sheet, f.img.size)

    prev_w = 1800
    ratio = prev_w / f.img.width
    prev = f.img.resize((prev_w, int(round(f.img.height * ratio))), Image.LANCZOS)
    prev.save(os.path.join(out_dir, "a1_v5_sheet_preview.png"), optimize=True)

    img2 = Image.new("L", f.img.size, 255)
    saved_img, saved_d = f.img, f.d
    f.img, f.d = img2, ImageDraw.Draw(img2)
    for b in f.boxes:
        f.draw_box(b)
    for b in f.boxes:
        f.draw_box_text(b)
    for pts, w in f.lines:
        f.draw_line(pts, w)
    for pts, w, head in f.arrows:
        f.draw_arrow(pts, w, head)
    for text, x, y, anchor, pt, italic in f.labels:
        f.d.text((f.px(x), f.px(y)), text, font=f.font(pt, italic), fill=0, anchor=anchor)
    for nx, ny, text, bw, bh in f.nums:
        s = f.scale
        f.d.rectangle([((nx - bw / 2) * s, (ny - bh / 2) * s), ((nx + bw / 2) * s, (ny + bh / 2) * s)], fill=255)
        f.d.text((nx * s, ny * s), text, font=f.font(NUM_PT, False), fill=0, anchor="mm")
    f.img.save(os.path.join(out_dir, "a1_v5_scheme.png"), dpi=(dpi, dpi), optimize=True)
    f.img, f.d = saved_img, saved_d
    print("saved content-only")

    pdf_path = os.path.join(out_dir, "a1_v5_sheet.pdf")
    f.img.convert("RGB").save(pdf_path, "PDF", resolution=float(dpi))
    print("saved", pdf_path)


if __name__ == "__main__":
    main()
