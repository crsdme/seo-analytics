FROM node:20 AS builder
WORKDIR /app

ENV DOCKER_BUILD=1

COPY package.json package-lock.json ./
COPY tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY backend/package.json ./backend/
COPY worker/package.json ./worker/
COPY frontend/package.json ./frontend/

RUN npm ci -w @seo/shared -w @seo/worker

COPY packages/shared ./packages/shared
COPY worker ./worker

RUN npm run build -w @seo/shared && npm run build:docker -w @seo/worker

RUN rm -rf node_modules \
  && npm ci --omit=dev -w @seo/shared -w @seo/worker

FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production
ENV POSTGRES_HOST=postgres
ENV REDIS_HOST=redis

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY worker/package.json ./worker/

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/worker/dist ./worker/dist

WORKDIR /app/worker
CMD ["node", "dist/index.js"]
