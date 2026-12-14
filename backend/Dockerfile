FROM node:24-bookworm-slim

WORKDIR /app

ENV DATABASE_URL=postgresql://p2p:p2p@db:5432/p2p_lending

COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts nest-cli.json tsconfig.json tsconfig.build.json ./
COPY src ./src

RUN npm ci
RUN npm run build

EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]
