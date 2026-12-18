# syntax=docker/dockerfile:1.7

#############################
# Base
#############################
FROM node:22-alpine AS base

RUN apk add --no-cache libc6-compat

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

#############################
# Dependencies
#############################
FROM base AS deps

COPY package*.json ./
COPY prisma ./prisma/

RUN --mount=type=cache,target=/root/.npm \
    npm ci

RUN npx prisma generate

#############################
# Builder
#############################
FROM base AS builder

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NODE_ENV=production
ENV NEXT_FONT_GOOGLE_MOCKED=true

# Build a Prisma client for each supported database. The entrypoint installs the
# one that matches DATABASE_URL at start-up (SQLite is the default).
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" npx prisma generate && \
    mkdir -p /app/.prisma-clients && cp -r node_modules/.prisma/client /app/.prisma-clients/postgresql && \
    DATABASE_URL="file:/tmp/build.db" npx prisma generate && \
    cp -r node_modules/.prisma/client /app/.prisma-clients/sqlite
RUN npm run build

#############################
# Runner
#############################
FROM node:22-alpine AS runner

RUN apk add --no-cache libc6-compat su-exec

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup -S nodejs -g 1001 && \
    adduser -S nextjs -u 1001 -G nodejs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder --chown=nextjs:nodejs /app/lib/db-provider.ts ./lib/db-provider.ts
COPY --from=deps --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/.prisma-clients ./.prisma-clients

# Default database: SQLite file on the /data volume. Set DATABASE_URL to a
# postgresql:// URL to use PostgreSQL instead.
ENV DATABASE_URL=file:/data/bachat.db

RUN mkdir -p /app/uploads /uploads /app/private-receipts /data && \
    chown -R nextjs:nodejs /app /uploads /data

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]

CMD ["sh", "-c", "npx prisma migrate deploy && exec node server.js"]