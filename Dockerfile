# ==============================================================================
# Multi-stage Dockerfile for educatech.my.id (Next.js App Router + Prisma)
# Supports both SQLite (default standalone) and PostgreSQL (DB_PROVIDER=postgresql)
# ==============================================================================

FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json* ./
RUN npm ci || npm install --no-audit --no-fund

FROM base AS builder
ARG DB_PROVIDER=sqlite
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY package.json next.config.ts tsconfig.json tailwind.config.ts postcss.config.mjs eslint.config.mjs ./
COPY prisma ./prisma
COPY public ./public
COPY src ./src
COPY scripts ./scripts

RUN if [ "$DB_PROVIDER" = "postgresql" ]; then \
      cp prisma/schema.postgresql.prisma prisma/schema.prisma; \
    fi
RUN npx prisma generate
RUN DATABASE_URL="file:./build.db" npm run build

FROM base AS runner
ARG DB_PROVIDER=sqlite
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

RUN mkdir -p /app/prisma/data && chown -R nextjs:nodejs /app/prisma /app/.next

USER nextjs
EXPOSE 3000

CMD ["sh", "-c", "npx prisma db push --skip-generate && npx tsx prisma/seed.ts && node server.js"]
