# NetSteam production image: Express API + Vite-built React app in one container.
# Built and pushed by .github/workflows/azure-deploy.yml; runs on Azure Container Apps.

# ---- Frontend build ----
FROM node:24-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---- Backend production dependencies ----
FROM node:24-slim AS backend-deps
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# ---- Runtime ----
FROM node:24-slim
ENV NODE_ENV=production \
    PORT=8080
WORKDIR /app
COPY package.json ./
COPY --from=backend-deps /app/backend/node_modules ./backend/node_modules
COPY backend/ ./backend/
COPY --from=frontend /app/frontend/dist ./frontend/dist

USER node
EXPOSE 8080
# Runs migrations and seeders (each runs only once), then replaces the shell
# with the server so it receives SIGTERM directly when the container stops.
CMD ["sh", "-c", "npm --prefix backend run db:migrate && npm --prefix backend run db:seed && exec node backend/bin/www"]
