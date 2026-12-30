FROM node:26.15.1-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json .npmrc ./
EXPOSE 3000

# What `compose.yaml` runs, as `app`, `jobs` and `migrate`.
FROM base AS development
RUN npm ci
COPY --chown=node:node . .
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]

FROM development AS build
RUN npm run build && rm -r .next/cache

# What `production/compose.yaml` runs, as `app`, `jobs` and `migrate`.
FROM base AS production
ENV NODE_ENV=production
# Better Auth says that it can use `drizzle-kit`, so npm keeps it although Techie only needs it to develop.
RUN npm ci --omit=dev && npm cache clean --force && rm -r node_modules/drizzle-kit node_modules/@esbuild-kit node_modules/esbuild node_modules/@esbuild
# What Alpine has corrected since this Node was published. And nothing in production uses npm, which has its own flaws.
USER root
RUN apk upgrade --no-cache && rm -r /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
USER node
# Where `production/compose.yaml` puts the volume of the signs. Whoever is given it first, all can write there.
RUN mkdir --mode 1777 signs
COPY next.config.ts tsconfig.json ./
COPY scripts ./scripts
COPY src ./src
COPY messages ./messages
COPY brand/tokens.json ./brand/tokens.json
COPY migrations ./migrations
COPY --from=build --chown=node:node /app/.next ./.next
CMD ["node", "src/server.ts", "--hostname", "0.0.0.0"]
