FROM node:22-bookworm-slim AS build
WORKDIR /repo
ENV CI=1 EXPO_NO_TELEMETRY=1 EXPO_PUBLIC_API_BASE=""
COPY package.json package-lock.json ./
COPY packages/weather-core/package.json packages/weather-core/package.json
COPY backend/package.json backend/package.json
COPY app/package.json app/package.json
RUN npm ci
COPY brand.config.json ./
COPY packages ./packages
COPY backend ./backend
COPY app ./app
# Leave EXPO_PUBLIC_API_BASE unset so the web bundle calls relative /api.
RUN npm run build -w @suomisaa/backend && npm run build -w @suomisaa/app

FROM node:22-alpine
WORKDIR /repo
ENV NODE_ENV=production PORT=8787 WEB_ROOT=/repo/app/dist
COPY --from=build /repo/backend/dist/server.cjs /repo/backend/dist/server.cjs
COPY --from=build /repo/app/dist /repo/app/dist
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://127.0.0.1:8787/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "backend/dist/server.cjs"]
