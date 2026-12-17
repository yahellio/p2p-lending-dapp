import sys
import textwrap

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Ellipse, FancyArrowPatch, Rectangle, Circle

plt.rcParams["font.family"] = "Times New Roman"
plt.rcParams["font.size"] = 9

out = sys.argv[1]

fig, ax = plt.subplots(figsize=(7.4, 11.0))
ax.set_xlim(0, 100)
ax.set_ylim(0, 160)
ax.axis("off")

# System boundary
ax.add_patch(Rectangle((28, 2), 71, 146, fill=False, linewidth=1.0))
ax.text(63.5, 153.0, "Веб-приложение для организации p2p-кредитования",
        ha="center", va="center", fontsize=9)


def actor(x, y, label):
    ax.add_patch(Circle((x, y + 4.0), 1.6, fill=False, linewidth=1.0))
    ax.plot([x, x], [y + 2.4, y - 2.0], color="black", linewidth=1.0)
    ax.plot([x - 3.0, x + 3.0], [y + 1.0, y + 1.0], color="black", linewidth=1.0)
    ax.plot([x, x - 2.6], [y - 2.0, y - 5.5], color="black", linewidth=1.0)
    ax.plot([x, x + 2.6], [y - 2.0, y - 5.5], color="black", linewidth=1.0)
    ax.text(x, y - 7.8, label, ha="center", va="top", fontsize=9)


def usecase(x, y, text):
    w, h = 27, 6.2
    ax.add_patch(Ellipse((x, y), w, h, facecolor="white", edgecolor="black", linewidth=1.0))
    lines = textwrap.wrap(text, width=21)
    ax.text(x, y, "\n".join(lines), ha="center", va="center", fontsize=7.4, linespacing=1.05)
    return (x - w / 2, y)


def group(actor_x, actor_y, label, items, left_x=22):
    actor(actor_x, actor_y, label)
    ys = [y for _, y, _ in items]
    ax.plot([actor_x + 3.1, left_x], [actor_y, actor_y], color="black", linewidth=0.8)
    ax.plot([left_x, left_x], [min(ys), max(ys)], color="black", linewidth=0.8)
    for x, y, text in items:
        usecase(x, y, text)
        ax.plot([left_x, 34.5], [y, y], color="black", linewidth=0.8)


def relation(points, text, style="include", offset_y=1.8, text_x=None, text_y=None):
    x1, y1 = points[0]
    x2, y2 = points[1]
    ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle="-|>", mutation_scale=9,
                                 linewidth=0.9, linestyle=(0, (4, 3)), color="black",
                                 shrinkA=1, shrinkB=1))
    tx = (x1 + x2) / 2 if text_x is None else text_x
    ty = (y1 + y2) / 2 + offset_y if text_y is None else text_y
    ax.text(tx, ty, text, ha="center", va="center", fontsize=7.2,
            bbox=dict(facecolor="white", edgecolor="none", pad=0.5))


# Unauthenticated user
group(7, 130, "Неавторизованный\nпользователь", [
    (48, 142, "Просмотреть предложения и займы"),
    (48, 134, "Просмотреть заявки"),
    (48, 126, "Зарегистрироваться в системе"),
    (48, 118, "Авторизоваться в системе"),
])

# Wallet owner (no account required)
group(7, 100, "Владелец\nкошелька", [
    (48, 106, "Просмотреть портфель"),
    (48, 98, "Получить тестовые токены"),
])

# Registered user
group(7, 71, "Пользователь", [
    (48, 86, "Привязать кошелёк"),
    (48, 78, "Создать заявку"),
    (48, 70, "Изменить или удалить заявку"),
    (48, 62, "Просмотреть уведомления"),
    (48, 54, "Получать уведомления в реальном времени"),
])

# Lender
group(7, 37, "Кредитор", [
    (48, 46, "Создать предложение займа"),
    (48, 38, "Отменить предложение"),
    (48, 30, "Забрать залог при просрочке"),
])

# Borrower
group(7, 11, "Заёмщик", [
    (48, 16, "Принять предложение"),
    (48, 8, "Погасить заём"),
])

# Extending use case
usecase(84, 38, "Оформить предложение по заявке")
relation([(70.5, 38), (61.5, 46)], "<<extend>>", offset_y=1.9)

fig.savefig(out, dpi=300, bbox_inches="tight", pad_inches=0.03)
print("saved", out)
