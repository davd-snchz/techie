FROM node:26.13.1-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json .npmrc ./
EXPOSE 3000

# What `compose.yaml` runs, as `app` and as `migrate`.
FROM base AS development
RUN npm ci
COPY --chown=node:node . .
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]

FROM development AS build
RUN npm run build && rm -r .next/cache

# What `production/compose.yaml` runs, as `app` and as `migrate`.
FROM base AS production
ENV NODE_ENV=production
RUN npm ci --omit=dev && npm cache clean --force
COPY next.config.ts tsconfig.json ./
COPY scripts ./scripts
COPY src ./src
COPY messages ./messages
COPY brand/tokens.json ./brand/tokens.json
COPY migrations ./migrations
COPY --from=build --chown=node:node /app/.next ./.next
CMD ["node", "node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0"]
