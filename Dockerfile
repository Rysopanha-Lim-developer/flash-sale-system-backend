FROM node:26.13.1-alpine3.23 AS base

WORKDIR /app-backend

COPY package*.json ./

# Development stage (installs devDependencies like tsx)
FROM base AS dev
RUN npm ci
COPY . .
CMD ["npm", "run", "dev"]

# Production stage (omits devDependencies)
FROM base AS prod
RUN npm ci --omit=dev
COPY . .
RUN npm run build
CMD ["npm", "start"]