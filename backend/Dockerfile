FROM node:20 AS builder
WORKDIR /app

# Keep heap bounded on 2GB hosts (tsc)
ENV NODE_OPTIONS=--max-old-space-size=1536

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

RUN npm run build -w @seo/shared && npm run build -w @seo/backend

# Bare `npm prune --omit=dev` reinstalls ALL workspaces (incl. React) — use -w
RUN rm -rf node_modules \
  && npm ci --omit=dev -w @seo/shared -w @seo/backend

FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY backend/package.json ./backend/

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/backend/dist ./backend/dist

WORKDIR /app/backend
EXPOSE 3001
CMD ["node", "dist/index.js"]
