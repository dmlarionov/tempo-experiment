# ── Stage 1: build ──────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package manifest first for better layer caching
COPY package.json ./

# Install dependencies (Vite has no ajv dependency issues)
RUN npm install

COPY . .

# OTLP endpoint is injected at build time via Vite env var.
# In Kubernetes this points to the Alloy NodePort / Service.
ARG VITE_OTLP_ENDPOINT=http://alloy.otel-poc.svc.cluster.local:4318
ENV VITE_OTLP_ENDPOINT=$VITE_OTLP_ENDPOINT

RUN npm run build

# ── Stage 2: serve ───────────────────────────────────────────────────────────
FROM nginx:1.27-alpine

COPY --from=builder /app/build /usr/share/nginx/html

# nginx config: serve SPA, proxy /api/* to a backend (placeholder)
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
