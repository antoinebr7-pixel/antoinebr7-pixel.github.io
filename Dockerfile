# Production Node 22 container for Meridian Signal Atlas (Render, Railway, Fly.io, Google Cloud Run)
FROM node:22-slim

WORKDIR /app

# Install dependencies cleanly
COPY package.json package-lock.json ./
RUN npm ci

# Copy source and build production React bundle
COPY . .
RUN npm run build

# Ensure persistent data directory exists for 24h SQLite Deep Trial cache & history ledger
RUN mkdir -p /app/server/data

ENV NODE_ENV=production
ENV PORT=3001
EXPOSE 3001

CMD ["node", "server/index.js"]
