# Two images are built from this file (see docker-compose.yml):
#   migrator  has the Prisma CLI, to create tables and the first admin
#   runner    the web server only (the default)

FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 CHECKPOINT_DISABLE=1
# Prisma's migration engine needs OpenSSL, which the slim image lacks.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
# The build imports the database client, which insists on a URL. Nothing connects
# to it, and the value exists for this one command only.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm run build
# Git does not keep empty folders, so "public" may be missing.
RUN mkdir -p public

# Only what the Prisma CLI and the admin script need, not the whole build.
FROM base AS migrator
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY prisma7.config.ts ./
COPY prisma ./prisma
COPY scripts/create-admin.cjs ./scripts/
RUN npx prisma generate
USER node
CMD ["npx", "prisma", "migrate", "deploy"]

FROM base AS runner
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=builder --chown=node:node /app/.next/standalone ./
# The standalone server does not include these two folders by itself.
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public
USER node
EXPOSE 3000
# The image has no curl, so Node asks. See src/app/api/health.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]
