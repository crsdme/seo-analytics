FROM node:20 AS builder
WORKDIR /app

ENV NODE_OPTIONS=--max-old-space-size=1536

COPY package.json package-lock.json ./
COPY tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY backend/package.json ./backend/
COPY worker/package.json ./worker/
COPY frontend/package.json ./frontend/

RUN npm ci -w @seo/shared -w @seo/frontend

COPY packages/shared ./packages/shared
COPY frontend ./frontend

ARG VITE_API_URL=http://localhost:3001
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build -w @seo/shared && npm run build -w @seo/frontend

# Pin mainline minor; avoid stale host cache of floating nginx:alpine
FROM nginx:1.31-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
