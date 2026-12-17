# Архитектура P2P Lending

## 1. Идея

Площадка p2p-займов под залог ERC-20 токенов.

- **Кредитор** создаёт предложение займа: сумма, токен, ставка, срок, требуемый залог.
  Деньги сразу блокируются в смарт-контракте.
- **Заемщик** принимает предложение: вносит залог в контракт и получает сумму займа.
- До срока заемщик гасит долг с процентами и получает залог обратно.
  После срока кредитор забирает залог.
- Заемщик, который не нашёл подходящего предложения, публикует **заявку** (off-chain).
  Кредитор может ответить на неё **адресным предложением**, которое примет только автор заявки.

Деньги никогда не проходят через бэкенд. Все операции с деньгами пользователь подписывает в кошельке
и отправляет прямо в контракт. Бэкенд хранит аккаунты, заявки и уведомления, а также индексирует
события контракта, чтобы быстро искать и сортировать займы.

## 2. Компоненты

```
┌────────────────────┐  REST + WebSocket   ┌──────────────────────────────┐    ┌────────────┐
│ frontend           │ ──────────────────> │ backend (NestJS)             │ ─> │ PostgreSQL │
│ React, Vite,       │ <────────────────── │  auth, users, requests,      │    └────────────┘
│ Tailwind, wagmi    │                     │  loans, tokens, notifications│
└─────────┬──────────┘                     │  indexer ── eth_getLogs ─────┼──┐  ┌───────────┐
          │ транзакции (MetaMask)           │  prices ─── HTTP ────────────┼──┼─>│ CoinGecko │
          v                                 └──────────────────────────────┘  │  └───────────┘
┌────────────────────┐            чтение событий через RPC (Alchemy / anvil)    │
│ P2PLending.sol     │ <────────────────────────────────────────────────────────┘
│ TestToken.sol ×3   │  Ethereum Sepolia (демо) или anvil (локально)
└────────────────────┘
```

| Часть | Технологии |
|---|---|
| contracts | Solidity ^0.8.20, Foundry, OpenZeppelin v5 (SafeERC20, ReentrancyGuard, ERC20) |
| backend | NestJS 12 (ESM), Prisma 7 + PostgreSQL 17, Zod, @nestjs/authentication (scrypt, JWT), Socket.IO, viem, @nestjs/schedule, Vitest |
| frontend | React, Vite, TypeScript, Tailwind CSS v4, react-router, TanStack Query, wagmi + viem, socket.io-client |

## 3. Соответствие требованиям курсовой

| # | Требование | Реализация | Практический смысл |
|---|---|---|---|
| 1 | REST API | NestJS-контроллеры, раздел 7 | фронт получает списки займов, заявки, профиль |
| 2 | БД | PostgreSQL через Prisma, раздел 6 | индекс займов для фильтрации и сортировки, аккаунты, заявки, уведомления |
| 3 | Вход и регистрация | email + пароль, JWT | аккаунт нужен для заявок, уведомлений и привязки кошелька |
| 4 | CRUD, поиск, сортировка | заявки: полный CRUD, поиск и сортировка; займы: фильтры и сортировка | заемщик публикует, правит и удаляет заявку; кредитор ищет подходящие заявки |
| 5 | Валидация, хеширование паролей | Zod-схемы + `StandardSchemaValidationPipe`, scrypt (`PasswordHasher`) | защита API от мусора; пароли не хранятся в открытом виде, вход не выдаёт, какие email зарегистрированы |
| 6 | Адаптивная вёрстка | Tailwind, таблицы превращаются в карточки на мобильных | |
| 7 | Сторонние сервисы | Ethereum RPC (Alchemy), MetaMask, CoinGecko API | блокчейн хранит деньги; CoinGecko даёт цены в USD для оценки LTV, ведь в контракте нет оракула |
| 8 | Уведомления | Socket.IO + таблица уведомлений + планировщик | контракт пассивный и сам ни о чём не сообщит: бэкенд оповещает о принятии, погашении, приближении срока и просрочке |
| 9 | Git | GitHub: yahellio/p2p-lending-dapp | |

## 4. Смарт-контракты (`contracts/`)

### P2PLending.sol

Хранение: `mapping(uint256 => Loan) loans`, счётчик `nextLoanId`.

```
Loan {                         слот
  address lender;               0
  uint16  rateBps;              0   годовая ставка в базисных пунктах (100 = 1 %)
  uint64  duration;             0   срок в секундах
  LoanStatus status;            0
  address borrower;             1   0 = любой заемщик; задан = адресное предложение
  uint64  deadline;             1
  address loanToken;            2
  address collateralToken;      3
  uint256 principal;            4
  uint256 collateralAmount;     5
}
enum LoanStatus { None, Open, Cancelled, Active, Repaid, Defaulted }
```

```
None ──createLoanOffer──> Open ──acceptLoan──> Active ──repay (до deadline)──────────> Repaid
                           └──cancelLoanOffer──> Cancelled   └──claimCollateralOnDefault (после)──> Defaulted
```

| Функция | Кто | Условия | Переводы |
|---|---|---|---|
| `createLoanOffer(loanToken, principal, collateralToken, collateralAmount, rateBps, duration, borrower)` | кредитор | ненулевые адреса токенов, суммы > 0, срок > 0, borrower ≠ кредитор | principal: кредитор → контракт |
| `acceptLoan(id)` | заемщик | Open, вызывающий ≠ кредитор, если borrower задан, то только он | залог: заемщик → контракт; principal: контракт → заемщик |
| `repay(id)` | заемщик | Active, `block.timestamp < deadline` | R: заемщик → кредитор; залог: контракт → заемщик |
| `claimCollateralOnDefault(id)` | кредитор | Active, `block.timestamp >= deadline` | залог: контракт → кредитор |
| `cancelLoanOffer(id)` | кредитор | Open | principal: контракт → кредитор |

- Сумма к погашению фиксирована на весь срок: `R = P + P · rateBps · duration / (10 000 · 365 days)`,
  деление последним.
- Защита: проверки → изменение состояния → переводы (CEI), `nonReentrant`, SafeERC20.
  Админ-функций нет, контрактом никто не управляет.
- События: `LoanOfferCreated`, `LoanAccepted`, `LoanRepaid`, `CollateralClaimed`, `LoanOfferCancelled`,
  indexed `loanId`, `lender`, `borrower`. `LoanOfferCreated` несёт все условия займа.
- Ограничения (осознанные, описываются в записке): нет оракула, поэтому достаточность залога оценивает
  кредитор; токены с комиссией за перевод (fee-on-transfer) не поддерживаются; если кредитора заблокирует
  эмитент токена (blacklist USDC), погасить заём нельзя.

### TestToken.sol

ERC-20 для тестовой сети: `tUSDC` (6 знаков), `tWETH` (18), `tWBTC` (8). Функция `mint` открыта всем,
это кран (faucet) для демонстрации. В основной сети не используется.

### Деплой

`script/Deploy.s.sol` разворачивает P2PLending и три тестовых токена и печатает строки для `.env`
бэкенда и фронта: адреса, блок деплоя.
На anvil адреса детерминированы (аккаунт 0, nonce 0–3), поэтому локальные `.env.example` уже заполнены.

ABI попадает в бэкенд и фронт через `contracts/export-abi.mjs`: после `forge build` он пишет
`abi.ts` с `as const` для типизации viem/wagmi.

## 5. Бэкенд (`backend/`)

```
src/
  main.ts, app.module.ts, config.ts
  prisma/         PrismaService
  auth/           register, login, JWT guard, декоратор текущего пользователя
  users/          профиль, привязка кошелька по подписи
  tokens/         список токенов из конфига, метаданные из блокчейна, цены CoinGecko (кеш 60 с)
  loans/          чтение проиндексированных займов: фильтры, сортировка, пагинация, история событий
  requests/       CRUD заявок заемщиков, поиск, сортировка
  notifications/  создание и доставка уведомлений: REST, Socket.IO gateway, планировщик сроков
  chain/          viem public client, ABI
  indexer/        опрос событий контракта, обновление БД, генерация уведомлений
```

### Аутентификация

- Регистрация и вход по email и паролю (`@nestjs/authentication`). Пароль хешируется scrypt, проверка
  занимает одинаковое время для неизвестного email и неверного пароля. В ответ выдаётся JWT (Bearer, 1 день).
  Глобальный guard закрывает все маршруты, открытые помечены `@Public()`.
- Привязка кошелька доказывает владение адресом:
  1. `POST /users/me/wallet/nonce` возвращает сообщение со случайным nonce (nonce хранится у пользователя);
  2. пользователь подписывает его в MetaMask (`personal_sign`, бесплатно, без транзакции);
  3. `PUT /users/me/wallet {address, signature}`: бэкенд проверяет подпись (`viem.verifyMessage`).
- Привязанный кошелёк связывает аккаунт с займами в блокчейне: по нему находим, кому слать уведомления.

### Индексатор

- Каждые `POLL_INTERVAL_MS` берёт блоки от `lastBlock + 1` до `latest − CONFIRMATIONS` порциями
  по `LOG_BLOCK_RANGE` и вызывает `eth_getLogs` по адресу контракта.
- Порция логов в одной транзакции БД: обновить `Loan`, добавить `LoanEvent`, создать уведомления,
  сдвинуть `IndexerState.lastBlock`. После коммита уведомления пушатся по WebSocket.
- Защита от реорганизаций: обрабатываются только блоки с `CONFIRMATIONS` подтверждениями.
- Стартовый блок — блок деплоя (`START_BLOCK`): раньше событий быть не может.

### Уведомления

| Тип | Кому | Когда |
|---|---|---|
| `OFFER_RECEIVED` | заемщику | создано адресное предложение для него |
| `OFFER_ACCEPTED` | кредитору | его предложение приняли |
| `LOAN_REPAID` | кредитору | заём погашен |
| `COLLATERAL_CLAIMED` | заемщику | кредитор забрал залог |
| `DEADLINE_SOON` | заемщику | до срока не больше 24 ч (планировщик) |
| `LOAN_OVERDUE` | кредитору | срок прошёл, можно забрать залог (планировщик) |

Уведомление создаётся, только если у адресата есть аккаунт с привязанным кошельком.
Сокет авторизуется JWT при подключении и входит в комнату `user:<id>`.

## 6. Модель данных (Prisma)

```
User           id, email (unique), passwordHash, displayName, walletAddress (unique, null),
               walletNonce (null), createdAt
Token          address (PK), symbol, name, decimals, priceId (CoinGecko, null)
Loan           id (= loanId в контракте), lender, borrower (null), loanToken → Token,
               principal, collateralToken → Token, collateralAmount, rateBps, duration (с),
               repaymentAmount, deadline (null), status, createdAt, updatedAt
LoanEvent      id, loanId → Loan, type, txHash, logIndex, blockNumber, timestamp; unique (txHash, logIndex)
LoanRequest    id, author → User, loanToken → Token, principal, collateralToken → Token,
               collateralAmount, maxRateBps, durationDays, comment (null), createdAt, updatedAt
Notification   id, user → User, type, loanId (null), read, createdAt
IndexerState   id = 1, lastBlock
```

- Адреса хранятся в нижнем регистре.
- Суммы — `Decimal(78,0)` в минимальных единицах токена (как в контракте), в JSON отдаются строкой.
  Перевод «1.5 tUSDC» ↔ `1500000` делает фронт по `decimals`.

## 7. REST API

Публичные:

| Метод | Путь | Назначение |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | регистрация, вход → `{accessToken, user}` |
| GET | `/tokens` | токены с ценой в USD |
| GET | `/loans` | займы: `status`, `loanToken`, `collateralToken`, `address` (кредитор или заемщик), `sort` (`createdAt`, `principal`, `rateBps`, `duration`, `deadline`), `order`, `page`, `limit` |
| GET | `/loans/:id` | заём и история событий |
| GET | `/requests` | заявки: `loanToken`, `collateralToken`, `search` (комментарий, имя автора), `sort` (`createdAt`, `principal`, `maxRateBps`, `durationDays`), `order`, `page`, `limit` |
| GET | `/requests/:id` | заявка |

С JWT:

| Метод | Путь | Назначение |
|---|---|---|
| GET, PATCH | `/users/me` | профиль, смена имени |
| POST | `/users/me/wallet/nonce` | сообщение для подписи |
| PUT, DELETE | `/users/me/wallet` | привязать или отвязать кошелёк |
| POST | `/requests` | создать заявку (нужен привязанный кошелёк) |
| PATCH, DELETE | `/requests/:id` | изменить или удалить свою заявку |
| GET | `/notifications` | мои уведомления, `unreadOnly` |
| PATCH | `/notifications/:id/read`, `/notifications/read-all` | отметить прочитанными |

WebSocket (Socket.IO, `auth: {token}`): событие сервера `notification`.

Ошибки: стандартный формат NestJS `{statusCode, message, error}`. Списки: `{items, total, page, limit}`.

## 8. Фронтенд (`frontend/`)

```
src/
  main.tsx, App.tsx, index.css (тема Tailwind)
  api/          fetch-клиент и запросы к бэкенду
  chain/        конфиг wagmi, ABI, хуки операций с контрактом
  auth/         контекст пользователя и токена
  notifications/ сокет, колокольчик, тосты
  i18n/         словари en и ru, контекст языка, форматтеры чисел и дат под язык
  components/   UI-примитивы и шапка
  pages/        страницы
  lib/          форматирование сумм, ставок, сроков
```

| Маршрут | Страница |
|---|---|
| `/` | **Markets**: предложения займов (все статусы), фильтры по токенам, сортировка по колонкам, статистика сверху |
| `/loans/:id` | **Займ**: условия, LTV по ценам CoinGecko, панель действий справа (принять / погасить / забрать залог / отменить), история событий |
| `/lend` | **Новое предложение**; из заявки открывается с заполненными полями и адресом заемщика |
| `/requests` | **Заявки**: список с поиском и сортировкой; создание, редактирование, удаление своих; кнопка «Предложить займ» |
| `/portfolio` | **Портфель**: мои займы как кредитора и заемщика, кран тестовых токенов |
| `/login`, `/register` | вход, регистрация |
| `/profile` | имя, привязка и отвязка кошелька |

Шапка: логотип, навигация, колокольчик уведомлений со счётчиком, кнопка «Connect» (кошелёк), меню аккаунта.
Меню настроек в шапке: язык (English / Русский) и тема (тёмная / светлая). Выбор хранится в localStorage.

- **Языки.** Свой небольшой модуль без библиотеки: словари `en.ts` и `ru.ts` с одинаковой структурой
  (TypeScript не даст пропустить перевод), `t(ключ, параметры)`, русские множественные формы через `Intl.PluralRules`.
  Числа и даты форматируются под язык через `Intl`. Бэкенд отвечает по-английски; известные сообщения
  об ошибках фронт переводит по словарю, неизвестные показывает как есть.
- **Тема.** Все цвета — CSS-переменные Tailwind `@theme`; светлая тема переопределяет их для
  `html[data-theme=light]` (палитра светлой темы Morpho). Атрибут ставится скриптом в `index.html` до
  загрузки React, чтобы не было вспышки тёмной темы. По умолчанию тёмная.

### Дизайн в стиле Morpho

- Тёмная тема: фон почти чёрный, карточки на тон светлее, тонкие границы, без теней.
- Один акцент — насыщенный синий (кнопки Connect, активные вкладки, ссылки).
  Зелёный и красный только для статусов.
- Шрифт без засечек (Inter). Крупные лёгкие цифры для метрик, мелкие серые подписи над ними.
- Таблицы без вертикальных линий: иконка токена + символ, числа выровнены, второстепенная строка серым.
- Панель действий справа: поля ввода с крупным числом, балансом и кнопкой MAX, сводка, широкая синяя кнопка.
- Сегментные переключатели (Borrow / Lend), чипы фильтров, скругление 8–12 px.
- Мобильная версия: одна колонка, таблицы превращаются в карточки, навигация в выпадающем меню.

## 9. Конфигурация

`backend/.env`: `DATABASE_URL`, `JWT_SECRET`, `RPC_URL`, `CHAIN_ID`, `CONTRACT_ADDRESS`, `START_BLOCK`,
`CONFIRMATIONS`, `POLL_INTERVAL_MS`, `LOG_BLOCK_RANGE`, `TOKENS` (`адрес:coingeckoId,...`), `CORS_ORIGIN`, `PORT`.

`frontend/.env`: `VITE_API_URL`, `VITE_CHAIN_ID`, `VITE_RPC_URL`, `VITE_CONTRACT_ADDRESS`.

`contracts/.env`: `PRIVATE_KEY`, `SEPOLIA_RPC_URL`, `ETHERSCAN_API_KEY`.

## 10. Тестирование

| Уровень | Что проверяем |
|---|---|
| Foundry | все переходы состояний, все revert-ветки, границы срока (`deadline − 1`, `deadline`), формула процентов (fuzz), события, повторный вход (вредоносный токен), покрытие ≥ 90 % |
| Бэкенд, e2e (Vitest + supertest, отдельная БД `p2p_lending_test`) | регистрация и вход, валидация, права на заявки, фильтры, поиск, сортировка, пагинация, привязка кошелька по подписи |
| Бэкенд, интеграция | свой anvil на порту 8546 + деплой + реальные транзакции: индексатор, история, уведомления, планировщик сроков по времени блокчейна |
| Ручная проверка | полный сценарий в браузере на anvil с тестовым провайдером кошелька: создать, принять, погасить, просрочка, уведомления |

## 11. Запуск

Локально: anvil → `forge script` деплой → `backend` (`prisma migrate`, `start:dev`) → `frontend` (`dev`).
Docker: `docker compose up --build` поднимает PostgreSQL, anvil, одноразовый деплой контрактов, backend и
frontend. Приложение доступно на `http://localhost:5173`; для очистки базы и повторного деплоя используется
`docker compose down -v`.
Демо: контракты в Sepolia, RPC Alchemy. Подробные команды в `README.md`.
