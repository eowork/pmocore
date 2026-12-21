# Multi-stage build for the NestJS + MikroORM API
FROM node:20-alpine AS build
WORKDIR /app
# puppeteer would download its own Chrome here, which needs glibc and does not run on Alpine.
# The runtime stage installs Alpine's Chromium instead.
ENV PUPPETEER_SKIP_DOWNLOAD=true
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
# Headless Chromium for the M&E report PDF (src/upr-report/utils/pdf-browser.ts), plus
# Liberation Sans, which has Arial's metrics, the font the report layout was measured in.
RUN apk add --no-cache chromium nss freetype harfbuzz ca-certificates font-liberation
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser \
    PUPPETEER_SKIP_DOWNLOAD=true
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package*.json ./
COPY docker-entrypoint.sh ./
COPY migrate.js ./
COPY seed.js ./
# Operational one-off scripts (data backfills and checks) run with `docker compose exec`.
# They are plain CommonJS and use pg directly, so they need no build step.

COPY schema ./schema
COPY --from=build /app/public ./public
RUN chmod +x docker-entrypoint.sh
EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "dist/main"]
