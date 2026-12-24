FROM node:26.15.0-alpine3.25 AS base

WORKDIR /app-backend

COPY package*.json ./

# Development stage (installs devDependencies like tsx)
FROM base AS dev
RUN npm ci
COPY . .
CMD ["npm", "run", "dev"]

# Build stage
FROM base AS builder
RUN npm ci
COPY . .
RUN npm run build

# Production stage (omits devDependencies)
FROM base AS prod
ENV NODE_ENV=production
RUN npm ci --omit=dev
COPY --from=builder /app-backend/dist ./dist
COPY src/db/migrations ./dist/db/migrations
EXPOSE 3000
CMD ["node", "dist/index.js"]