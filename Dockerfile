# Two images from one file: `server` (API, realtime, migrations) and `web` (TLS proxy and static game).
# scripts/ops/build.sh builds both. Never build on the game VM or in a Docker VM that runs other stands.
# Build stages run on the builder's own platform and produce plain JavaScript for any target platform.
FROM --platform=$BUILDPLATFORM node:24.20.0-alpine@sha256:e67514e5d0f6c46656005e1b693b2ec9d52e80b641307de684d4a015ba7a4eaf AS dependencies
WORKDIR /src
ENV CI=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
COPY .node-version package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN test "v$(cat .node-version)" = "$(node --version)"
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/game-core/package.json packages/game-core/
COPY packages/protocol/package.json packages/protocol/
COPY packages/testkit/package.json packages/testkit/
RUN pnpm install --frozen-lockfile --ignore-scripts

FROM dependencies AS libraries
COPY tsconfig.base.json ./
COPY packages/game-core packages/game-core
COPY packages/protocol packages/protocol
RUN pnpm --filter @warwrit/game-core --filter @warwrit/protocol build

FROM libraries AS server-build
COPY packages/testkit packages/testkit
COPY apps/server apps/server
RUN pnpm --filter @warwrit/testkit --filter @warwrit/server build \
  && pnpm --filter @warwrit/server deploy --prod --legacy --ignore-scripts /out

FROM node:24.20.0-alpine@sha256:e67514e5d0f6c46656005e1b693b2ec9d52e80b641307de684d4a015ba7a4eaf AS server
ENV NODE_ENV=production
# Same layout as the repository: the server finds the map sheet relative to its own files.
WORKDIR /app/apps/server
# Owned by the runtime user, so a checkout made with a private umask still works.
COPY --chown=node:node assets/art/world/porechye-atlas-v1/atlas-v6.png /app/assets/art/world/porechye-atlas-v1/
COPY --from=server-build --chown=node:node /out/package.json ./
COPY --from=server-build --chown=node:node /out/node_modules node_modules
COPY --from=server-build --chown=node:node /out/migrations migrations
COPY --from=server-build --chown=node:node /out/dist dist
ARG BUILD_ID=dev
ENV BUILD_ID=$BUILD_ID
USER node
EXPOSE 3000 3110
CMD ["node", "--enable-source-maps", "dist/index.js"]

FROM --platform=$BUILDPLATFORM caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0 AS volumes
RUN mkdir /empty

FROM caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0 AS web
# Named volumes take their first owner from these directories.
COPY --from=volumes --chown=1000:1000 /empty /data
COPY --from=volumes --chown=1000:1000 /empty /config
COPY --chown=1000:1000 deploy/Caddyfile /etc/caddy/Caddyfile
# Built on the host: the bundler needs about 1.3 GB, more than a shared 4 GB Docker VM can spare.
COPY --chown=1000:1000 output/release/web /srv
USER 1000:1000
EXPOSE 80 443
