# ---- deps: install all dependencies (incl. dev, needed to build) ----
FROM node:22-alpine AS deps
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# ---- build: compile TypeScript, then drop dev dependencies ----
FROM deps AS build
COPY . .
RUN pnpm build && pnpm prune --prod

# ---- runtime: minimal image, non-root ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/drizzle ./drizzle
USER node
EXPOSE 4000
# Apply migrations, then start the API
CMD ["sh", "-c", "node dist/db/migrate.js && node dist/main.js"]
