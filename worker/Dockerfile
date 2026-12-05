FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json* ./
COPY tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY worker ./worker

RUN npm install --workspace=@seo/shared --workspace=@seo/worker
RUN npm run build -w @seo/shared && npm run build -w @seo/worker

FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/package.json ./
COPY --from=build /app/package-lock.json* ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages/shared ./packages/shared
COPY --from=build /app/worker ./worker

WORKDIR /app/worker
CMD ["node", "dist/index.js"]
