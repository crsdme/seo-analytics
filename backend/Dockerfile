FROM node:20 AS builder
WORKDIR /app

# Emit-only builds stay well under 2GB; do not cap heap at 1536 (that caused OOM).
ENV DOCKER_BUILD=1

COPY package.json package-lock.json ./
COPY tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY backend/package.json ./backend/
# Required by npm workspaces + lockfile; -w below does not install its deps
COPY worker/package.json ./worker/
COPY frontend/package.json ./frontend/

RUN npm ci -w @seo/shared -w @seo/backend

COPY packages/shared ./packages/shared
COPY backend ./backend

RUN npm run build -w @seo/shared && npm run build:docker -w @seo/backend

# Bare `npm prune --omit=dev` reinstalls ALL workspaces (incl. React) — use -w
RUN rm -rf node_modules \
  && npm ci --omit=dev -w @seo/shared -w @seo/backend

FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production
ENV POSTGRES_HOST=postgres
ENV REDIS_HOST=redis

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY backend/package.json ./backend/

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/backend/dist ./backend/dist

WORKDIR /app/backend
EXPOSE 3001
CMD ["node", "dist/index.js"]
