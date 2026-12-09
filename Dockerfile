# The whole app in one image: Express serves the API and the built frontend on port 3000.
# Built in two stages, so the final image carries the built pages but none of the tools
# that built them (Vite and its friends stay behind in stage 1).

# --- Stage 1: build the frontend (Vue → plain HTML, CSS and JavaScript in dist/) ---
FROM docker.io/library/node:24-slim AS frontend
WORKDIR /app/frontend
# The upload limit is shown in the browser too, so it's baked into the build.
ARG MAX_UPLOAD_MB=20
ENV MAX_UPLOAD_MB=$MAX_UPLOAD_MB
# Package files first: while they don't change, Docker reuses the installed packages from
# its cache and only the build below runs again.
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- Stage 2: the server that runs ---
FROM docker.io/library/node:24-slim
ENV NODE_ENV=production
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev
COPY backend/src ./src
COPY backend/migrations ./migrations
COPY backend/scripts/migrate.js ./scripts/migrate.js
COPY samples/*.pdf /app/samples/
COPY --from=frontend /app/frontend/dist /app/frontend/dist

# Settings with a fixed answer inside the image. The database address and the model key
# come from compose.yaml when the container starts.
ENV PORT=3000 STATIC_DIR=/app/frontend/dist UPLOAD_DIR=/data/uploads
# The uploaded PDFs live in /data/uploads, a volume, so they outlive the container.
RUN mkdir -p /data/uploads && chown -R node:node /data
# Run as the image's ordinary user, not root.
USER node
EXPOSE 3000
# Bring the tables up to date, then start the server. `exec` makes the server the main
# process, so a stop (Ctrl+C, `docker compose down`) reaches it and it shuts down cleanly.
CMD ["sh", "-c", "node scripts/migrate.js && exec node src/server.js"]
