# MRKT production image: docker compose up -d (see compose.yaml)
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-slim AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN groupadd --system mrkt && useradd --system --gid mrkt --home /app mrkt
COPY --from=build --chown=mrkt:mrkt /app/package.json ./
COPY --from=build --chown=mrkt:mrkt /app/node_modules ./node_modules
COPY --from=build --chown=mrkt:mrkt /app/.next ./.next
COPY --from=build --chown=mrkt:mrkt /app/public ./public
COPY --from=build --chown=mrkt:mrkt /app/drizzle ./drizzle
COPY --from=build --chown=mrkt:mrkt /app/next.config.ts ./
RUN mkdir -p /app/data && chown mrkt:mrkt /app/data
USER mrkt
EXPOSE 3000
VOLUME ["/app/data"]
CMD ["node", "node_modules/next/dist/bin/next", "start"]
