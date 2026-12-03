# syntax=docker/dockerfile:1

ARG NODE_VERSION=26-alpine

# ---- Stage 1: build ---------------------------------------------------------
# Installs every dependency (the Nest CLI and TypeScript are dev dependencies)
# and compiles the application to JavaScript.
FROM node:${NODE_VERSION} AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build

# ---- Stage 2: production dependencies ---------------------------------------
# A separate install without dev dependencies keeps the final image small.
FROM node:${NODE_VERSION} AS prod-deps
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ---- Stage 3: runtime -------------------------------------------------------
# Only compiled code and production dependencies, running as a non-root user.
FROM node:${NODE_VERSION} AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json seed_vehicles.json ./

USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
