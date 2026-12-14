import sys
import textwrap

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Ellipse, FancyArrowPatch, Rectangle, Circle

plt.rcParams["font.family"] = "Times New Roman"
plt.rcParams["font.size"] = 9

out = sys.argv[1]

fig, ax = plt.subplots(figsize=(7.2, 9.8))
ax.set_xlim(0, 100)
ax.set_ylim(0, 138)
ax.axis("off")

# System boundary
ax.add_patch(Rectangle((28, 2), 71, 130, fill=False, linewidth=1.0))
ax.text(63.5, 134.2, "Веб-приложение для организации p2p-кредитования",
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


# Guest
group(7, 116, "Гость", [
    (48, 127, "Просмотреть предложения и заём"),
    (48, 119, "Просмотреть заявки"),
    (48, 111, "Зарегистрироваться"),
    (48, 103, "Войти"),
])

# User
group(7, 78, "Пользователь", [
    (48, 93, "Привязать кошелёк"),
    (48, 85, "Создать заявку"),
    (48, 77, "Изменить или удалить заявку"),
    (48, 69, "Просмотреть уведомления"),
    (48, 61, "Просмотреть портфель"),
])

# Lender
group(7, 41, "Кредитор", [
    (48, 51, "Создать предложение займа"),
    (48, 43, "Отменить предложение"),
    (48, 35, "Забрать залог при просрочке"),
])

# Borrower
group(7, 14, "Заёмщик", [
    (48, 20, "Принять предложение"),
    (48, 12, "Погасить заём"),
])

# Included / extending use cases
usecase(84, 93, "Подписать сообщение в кошельке")
usecase(84, 69, "Получить уведомление в реальном времени")
usecase(84, 51, "Оформить предложение по заявке")
usecase(84, 43, "Разрешить списание токенов")
usecase(84, 16, "Подтвердить транзакцию в кошельке")

relation([(61.5, 93), (70.5, 93)], "<<include>>", offset_y=1.9)
relation([(70.5, 69), (61.5, 69)], "<<extend>>", offset_y=1.9)
relation([(70.5, 51), (61.5, 51)], "<<extend>>", offset_y=1.9)
relation([(61.5, 51), (70.5, 43)], "<<include>>", offset_y=1.9, text_x=76.5, text_y=47)
relation([(61.5, 20), (70.5, 16)], "<<include>>", offset_y=1.2, text_x=70.5, text_y=19.6)
relation([(61.5, 12), (70.5, 16)], "<<include>>", offset_y=-1.2, text_x=70.5, text_y=11.6)

fig.savefig(out, dpi=300, bbox_inches="tight", pad_inches=0.03)
print("saved", out)

