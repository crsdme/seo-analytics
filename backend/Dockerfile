FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json* ./
COPY tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY backend ./backend

RUN npm install --workspace=@seo/shared --workspace=@seo/backend
RUN npm run build -w @seo/shared && npm run build -w @seo/backend

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/package.json ./
COPY --from=build /app/package-lock.json* ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages/shared ./packages/shared
COPY --from=build /app/backend ./backend

WORKDIR /app/backend
EXPOSE 3001
CMD ["node", "dist/index.js"]
