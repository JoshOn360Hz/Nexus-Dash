FROM node:24-bookworm-slim
WORKDIR /app
RUN npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN node install-media.mjs && pnpm build && mkdir /data && chown node:node /data
USER node
CMD ["node","server.ts"]
