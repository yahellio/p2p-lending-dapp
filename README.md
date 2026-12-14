# P2P Lending

Веб-приложение для p2p-кредитования на базе смарт-контрактов. Кредитор блокирует сумму займа в контракте,
заёмщик вносит залог и сразу получает деньги, а контракт гарантирует обмен: погашение до срока возвращает залог,
просрочка отдаёт его кредитору. Бэкенд хранит аккаунты и заявки, индексирует события контракта и шлёт
уведомления, фронтенд даёт рынок предложений, заявки и портфель.

Курсовой проект БГУИР, дисциплина «Современные платформы программирования».
Архитектура: [docs/architecture.md](docs/architecture.md), этапы: [docs/roadmap.md](docs/roadmap.md).

| Часть | Стек |
|---|---|
| `contracts/` | Solidity 0.8.30, Foundry, OpenZeppelin |
| `backend/` | NestJS 12, Prisma 7, PostgreSQL 17, Socket.IO, viem, Zod, Vitest |
| `frontend/` | React 19, Vite, Tailwind CSS 4, TanStack Query, wagmi |

## Что нужно

- Node.js 24 и npm.
- [Foundry](https://getfoundry.sh) (`forge`, `anvil`).
- PostgreSQL 17.
- Кошелёк в браузере (MetaMask) для работы с контрактом.

Для запуска через Docker достаточно Docker Desktop; Node.js, Foundry и PostgreSQL нужны только для локального запуска без Docker.

## Локальный запуск

Все команды выполняются из корня репозитория.

### 1. База данных

Создать роль `p2p` и базы `p2p_lending`, `p2p_lending_test` (нужен пользователь PostgreSQL с правом создавать роли):

```
psql -h 127.0.0.1 -U postgres -d postgres -f backend/prisma/setup.sql
```

### 2. Локальный блокчейн и контракты

```
cd contracts
forge build
anvil
```

В другом терминале задеплоить контракт и три тестовых токена от первого аккаунта anvil:

```
cd contracts
forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --unlocked --sender 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
```

На чистом anvil адреса всегда одинаковые и уже прописаны в `.env.example` бэкенда и фронтенда.
Скрипт печатает `CONTRACT_ADDRESS`, `START_BLOCK` и `TOKENS` для другой сети.

После изменения контракта обновить ABI для бэкенда и фронтенда:

```
node contracts/export-abi.mjs
```

### 3. Бэкенд

```
cd backend
npm install
cp .env.example .env
npx prisma migrate deploy
npm run start:dev
```

В `.env` задать свой `JWT_SECRET` (не короче 32 символов). API: `http://localhost:3000`.

### 4. Фронтенд

```
cd frontend
npm install
cp .env.example .env
npm run dev
```

Приложение: `http://localhost:5173`.

### 5. Кошелёк

Добавить в MetaMask сеть `Anvil` (RPC `http://127.0.0.1:8545`, chain id `31337`) и импортировать один-два
тестовых аккаунта anvil (их ключи anvil печатает при старте). Тестовые токены выдаёт кран на странице
«Portfolio».

## Запуск через Docker

Нужен Docker Desktop с Linux-контейнерами. Node.js, Foundry и PostgreSQL на хосте не требуются.

Клонировать репозиторий вместе с подмодулями контрактов:

```
git clone --recurse-submodules https://github.com/yahellio/p2p-lending-dapp.git
cd p2p-lending-dapp
```

Если репозиторий уже клонирован без подмодулей:

```
git submodule update --init --recursive
```

Запустить:

```
docker compose up --build
```

Поднимаются контейнеры `db` (PostgreSQL), `anvil` (локальная сеть Ethereum, порт 8545), `deploy`
(однократное развертывание контрактов), `backend` (порт 3000) и `frontend` (порт 5173). Контейнер `deploy`
должен завершиться успешно, после него запускается серверная часть. Приложение доступно по адресу
`http://localhost:5173`, программный интерфейс – по адресу `http://localhost:3000`, узел сети – по адресу
`http://localhost:8545`.

В MetaMask добавляется сеть `Anvil` с RPC `http://localhost:8545` и chain id `31337`. Ключи тестовых
аккаунтов печатает `docker compose logs anvil`. Для просмотра состояния контейнеров используется
`docker compose ps`. Если нужно очистить базу данных и заново развернуть контракты, выполняется
`docker compose down -v`, затем снова `docker compose up --build`.

Значение `JWT_SECRET` в `docker-compose.yml` предназначено только для локальной демонстрации. Для другого
значения можно создать в корне файл `.env` с переменной `JWT_SECRET` или изменить значение в
`docker-compose.yml`. Адреса контрактов в `docker-compose.yml` соответствуют детерминированным адресам
чистой сети anvil; при изменении контрактов их нужно обновить.

## Сценарий для проверки

1. Заёмщик регистрируется, привязывает кошелёк в профиле (подпись сообщения), получает tWETH в кране и публикует заявку.
2. Кредитор регистрируется, получает tUSDC, нажимает «Offer a loan» в заявке и создаёт адресное предложение.
3. Заёмщику приходит уведомление, он принимает займ и получает tUSDC.
4. Погашение: заёмщик нажимает «Repay loan», залог возвращается, кредитор получает уведомление.
5. Просрочка: перемотать время anvil и забрать залог кредитором.

```
cast rpc evm_increaseTime 2678400
cast rpc evm_mine
```

## Тесты

```
cd contracts
forge test
```

```
cd backend
npm test
```

Тесты бэкенда используют базу `p2p_lending_test` и сами запускают anvil на порту 8546 (нужен собранный `contracts/out`).

## Деплой в Sepolia

1. Заполнить `contracts/.env` по образцу `contracts/.env.example`, импортировать ключ кошелька: `cast wallet import deployer --interactive`.
2. `forge script script/Deploy.s.sol --rpc-url sepolia --broadcast --account deployer --verify`.
3. В `backend/.env` указать `RPC_URL` Sepolia, `CHAIN_ID=11155111`, `CONFIRMATIONS=2` и значения, которые напечатал скрипт.
4. В `frontend/.env` указать тот же RPC, `VITE_CHAIN_ID=11155111` и `VITE_CONTRACT_ADDRESS`.
