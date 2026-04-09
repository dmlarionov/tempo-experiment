# CRM Frontend OpenTelemetry PoC

A complete proof-of-concept for **frontend + backend OpenTelemetry instrumentation** of a CRM application, deployed on Kubernetes.

## Architecture

```
Browser (React)
    │  OTLP/HTTP traces (FetchInstrumentation auto-injects traceparent)
    ▼
Grafana Alloy  ──── batch ────► Grafana Tempo  (traces storage)
    │                                │
    │  spanmetrics connector         │  TraceQL / Explore
    ▼                                ▼
Prometheus  ◄──── remote_write    Grafana
    │                                │
    └────────── datasource ──────────┘
                                     │
                              Dashboards:
                              • p95/p99 form.*
                              • p95/p99 component.*

Browser fetch(/api/*)
    │  nginx proxy (passes traceparent header)
    ▼
Go Backend (crm-backend)
    │  otelhttp middleware continues the trace from traceparent
    │  OTLP/HTTP traces
    ▼
Grafana Alloy
```

## Span naming convention

| Namespace | Example | Description |
|-----------|---------|-------------|
| `form.*` | `form.lead` | Top-level CRM screen / modal |
| `form.*` | `form.sale` | Sale card |
| `form.*` | `form.organisation` | Organisation card |
| `form.*` | `form.holding` | Holding card |
| `component.*` | `component.holding_main` | Holding main info block |
| `component.*` | `component.holding_clients` | Holding member organisations list |
| `component.*` | `component.contact_list` | Contact list block |

All names are **lowercase** per [OTel General Naming Considerations](https://opentelemetry.io/docs/specs/semconv/general/naming/).  
`.` is the namespace separator; `_` is used within a name segment.

## Directory structure

```
.
├── backend/                    Go HTTP mock API server
│   ├── main.go                 Handlers + otelhttp middleware + OTLP exporter
│   ├── go.mod                  Module deps (otelhttp, otlptracehttp, otel SDK)
│   └── Dockerfile
│
├── frontend/                   React CRM app
│   ├── src/
│   │   ├── telemetry/
│   │   │   ├── tracer.js       WebTracerProvider + OTLP HTTP exporter + FetchInstrumentation
│   │   │   ├── withSpan.js     SpanProvider + useSpan hook + withSpan HOC + runInSpan
│   │   │   └── index.js        Re-exports
│   │   ├── components/
│   │   │   ├── HoldingMain.js      component.holding_main
│   │   │   ├── HoldingClients.js   component.holding_clients
│   │   │   └── ContactList.js      component.contact_list
│   │   ├── pages/
│   │   │   ├── LeadForm.js         form.lead
│   │   │   ├── SaleForm.js         form.sale
│   │   │   ├── OrganisationForm.js form.organisation
│   │   │   └── HoldingForm.js      form.holding
│   │   ├── App.js
│   │   └── index.js
│   ├── Dockerfile
│   ├── nginx.conf              Proxies /api/* → backend service
│   └── package.json
│
└── k8s/
    ├── namespace.yaml
    ├── alloy/
    │   ├── configmap.yaml      Alloy River config (OTLP receiver + spanmetrics + exporters)
    │   └── deployment.yaml     Alloy Deployment + Service
    ├── tempo/
    │   ├── configmap.yaml      Tempo single-binary config
    │   └── deployment.yaml     Tempo Deployment + Service
    ├── grafana/
    │   ├── configmap.yaml      Datasources (Tempo + Prometheus) + Dashboard JSON
    │   ├── deployment.yaml     Grafana Deployment + Service
    │   ├── prometheus.yaml     Prometheus Deployment + Service (spanmetrics store)
    │   └── nodeport.yaml       NodePort services for external access
    ├── frontend/
    │   └── deployment.yaml     Frontend Deployment + Service + NodePort
    └── backend/
        └── deployment.yaml     Backend Deployment + ClusterIP Service
```

## Quick start

### 1. Build the Docker images

```bash
# Backend
docker build -t crm-otel-backend:latest ./backend

# Frontend — VITE_OTLP_ENDPOINT is baked into the JS bundle at build time.
# The browser sends traces to this URL, so it must be reachable from the browser
# (not from inside the cluster). localhost:30418 works with Docker Desktop or
# minikube tunnel. Replace with your node IP if needed.
docker build \
  --build-arg VITE_OTLP_ENDPOINT=http://localhost:30418 \
  -t crm-otel-frontend:latest \
  ./frontend
```

### 2. Load images into your cluster

For Kubernetes in Docker Desktop skip this step.

```bash
# minikube
minikube image load crm-otel-backend:latest
minikube image load crm-otel-frontend:latest

# kind
kind load docker-image crm-otel-backend:latest
kind load docker-image crm-otel-frontend:latest
```

### 3. Deploy everything

```bash
kubectl apply -f k8s/
kubectl apply -f k8s/alloy
kubectl apply -f k8s/tempo
kubectl apply -f k8s/grafana
kubectl apply -f k8s/frontend
kubectl apply -f k8s/backend
```

Applies: namespace → alloy → tempo → grafana (prometheus + grafana) → frontend → backend.

### 4. Wait for pods to be ready

```bash
kubectl -n otel-poc get pods -w
```

### 5. Access the services

| Service | NodePort | URL |
|---------|----------|-----|
| Frontend (CRM app) | 30080 | `http://localhost:30080` |
| Grafana | 30300 | `http://localhost:30300` (admin/admin) |
| Alloy UI | 30345 | `http://localhost:30345` |

For minikube:
```bash
minikube service -n otel-poc frontend-nodeport
minikube service -n otel-poc grafana-nodeport
```

### 6. Dev cycle

#### Rebuild

```bash
# Backend
docker build -t crm-otel-backend:latest ./backend

# Frontend
docker build --build-arg VITE_OTLP_ENDPOINT=http://localhost:30418 -t crm-otel-frontend:latest ./frontend
```

#### Reload images

For Kubernetes in Docker Desktop skip this.

```bash
# minikube
minikube image load crm-otel-backend:latest
minikube image load crm-otel-frontend:latest

# kind
kind load docker-image crm-otel-backend:latest
kind load docker-image crm-otel-frontend:latest
```

#### Redeploy

```bash
# Backend
kubectl apply -f ./k8s/backend/deployment.yaml 2>&1 && \
kubectl rollout restart deployment/backend -n otel-poc 2>&1 && \
kubectl rollout status deployment/backend -n otel-poc --timeout=60s 2>&1

# Frontend
kubectl apply -f ./k8s/frontend/deployment.yaml 2>&1 && \
kubectl rollout restart deployment/frontend -n otel-poc 2>&1 && \
kubectl rollout status deployment/frontend -n otel-poc --timeout=60s 2>&1
```

## Generating traces

1. Open the CRM app in your browser.
2. Click any item in the sidebar (Lead, Sale, Organisation, Holding).
3. Each navigation generates:
   - A `form.*` span for the page (ends when all child components finish loading)
   - One or more `component.*` child spans for embedded reusable components
   - Child `HTTP GET` spans created automatically by `FetchInstrumentation`
   - Corresponding server-side spans in `crm-backend` (continued from `traceparent`)

## Trace structure example

```
form.holding                          ← ends after all children finish
  ├── HTTP GET /api/holdings/1        ← form's own fetch (auto by FetchInstrumentation)
  │     └── crm-backend: GET /api/holdings/1   ← server span (50-800ms delay)
  ├── component.holding_main
  │     └── HTTP GET /api/holdings/1
  │           └── crm-backend: GET /api/holdings/1
  ├── component.holding_clients
  │     └── HTTP GET /api/holdings/1/organisations
  │           └── crm-backend: GET /api/holdings/1/organisations
  └── component.contact_list
        └── HTTP GET /api/holdings/1/contacts
              └── crm-backend: GET /api/holdings/1/contacts
```

## Grafana dashboards

Open Grafana → **Dashboards → OTel PoC → CRM Frontend OTel — Render Times**

The dashboard contains:
- **p95 / p99 Render Time — Forms** — latency percentiles for all `form.*` spans
- **p95 / p99 Render Time — Components** — latency percentiles for all `component.*` spans
- **Request Rate** panels for both namespaces

### PromQL queries used

```promql
# p99 render time for all forms
histogram_quantile(0.99,
  sum(rate(spanmetrics_duration_milliseconds_bucket{span_name=~"form\\..*"}[5m]))
  by (le, span_name)
)

# p99 render time for all components
histogram_quantile(0.99,
  sum(rate(spanmetrics_duration_milliseconds_bucket{span_name=~"component\\..*"}[5m]))
  by (le, span_name)
)
```

### Trace exploration (drill-down)

Go to **Explore → Tempo** and use TraceQL:

```
{ span.name =~ "form\\..*" }
{ span.name = "form.holding" }
{ span.name =~ "component\\..*" && duration > 200ms }
```

## Telemetry implementation details

### Frontend — automatic HTTP instrumentation

`FetchInstrumentation` is registered in `tracer.js`. It automatically:
- Creates `HTTP GET <url>` child spans for every `fetch()` call
- Injects `traceparent` / `tracestate` W3C headers into the request
- Records `http.status_code` and errors

Components call `fetch()` inside `otelContext.with(spanCtx, ...)` so the HTTP span
is parented to the component/form span:

```js
import { context as otelContext } from '@opentelemetry/api';
import { useSpan } from '../telemetry';

function HoldingMain({ holdingId }) {
  const { spanCtx, endSpan } = useSpan('component.holding_main');

  useEffect(() => {
    otelContext.with(spanCtx, () =>
      fetch(`/api/holdings/${holdingId}`)
        .then((r) => r.json())
        .then(setHolding)
        .finally(() => { setLoading(false); endSpan(); })
    );
  }, [holdingId]);
}
```

### Frontend — `useSpan` hook

```js
const { spanCtx, endSpan } = useSpan('component.my_component', { 'entity.id': String(id) });
// call endSpan() in .finally() of your data fetch
```

### Frontend — `SpanProvider` (for forms)

Forms use `SpanProvider` + a countdown latch. The form span ends only after:
1. The form's own fetch completes (`endFormSpan()` called in `useEffect` watching `loading`)
2. **AND** all child `useSpan()` spans have called `endSpan()`

This ensures `form.*` spans encompass the full loading time of all embedded components.

```js
import { SpanProvider, OtelEndSpanContext } from '../telemetry';
import { OtelSpanContext } from '../telemetry/withSpan';

function HoldingFormInner({ holdingId }) {
  const formSpanCtx = useContext(OtelSpanContext);
  const endFormSpan = useContext(OtelEndSpanContext);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    otelContext.with(formSpanCtx, () =>
      fetch(`/api/holdings/${holdingId}`)
        .then(...)
        .finally(() => setLoading(false))
    );
  }, [holdingId]);

  useEffect(() => {
    if (!loading) endFormSpan(); // called after children mount and register
  }, [loading]);
}

function HoldingForm({ holdingId = 1 }) {
  return (
    <SpanProvider name="form.holding">
      <HoldingFormInner holdingId={holdingId} />
    </SpanProvider>
  );
}
```

### Backend — `otelhttp` middleware

`main.go` wraps the HTTP router with `otelhttp.NewHandler(...)`. This:
- Extracts `traceparent` from incoming requests (propagated by the browser via nginx)
- Creates a server-side span as a child of the frontend span
- Exports spans to Alloy via OTLP HTTP (`OTLP_ENDPOINT` env var)

```go
handler := otelhttp.NewHandler(http.HandlerFunc(router), "crm-backend")
http.ListenAndServe(":8080", handler)
```

The `OTLP_ENDPOINT` is set in `k8s/backend/deployment.yaml`:
```yaml
env:
  - name: OTLP_ENDPOINT
    value: "http://alloy.otel-poc.svc.cluster.local:4318"
```

### Backend — simulated delays

| Endpoint | Delay |
|----------|-------|
| `GET /api/holdings/:id` | **50–800 ms** (high variance) |
| `GET /api/holdings/:id/organisations` | 80–400 ms |
| `GET /api/organisations/:id` | 30–200 ms |
| `GET /api/leads/:id` | 20–150 ms |
| `GET /api/sales/:id` | 20–150 ms |
| `GET /api/*/contacts` | 40–300 ms |

The high variance on `/api/holdings/:id` makes the impact on `form.holding` and
`form.organisation` clearly visible in Grafana p95/p99 panels.

## Configuration

### Alloy (River config)

Key components in `k8s/alloy/configmap.yaml`:

| Component | Purpose |
|-----------|---------|
| `otelcol.receiver.otlp` | Receives OTLP/HTTP from browser and backend with CORS |
| `otelcol.processor.batch` | Batches spans before export |
| `otelcol.connector.spanmetrics` | Converts spans → latency histograms |
| `otelcol.exporter.otlp` | Forwards traces to Tempo |
| `otelcol.exporter.prometheus` | Exposes spanmetrics for Prometheus scrape |
| `prometheus.remote_write` | Pushes metrics to Prometheus |

### Tempo

Single-binary mode with local storage. Configured in `k8s/tempo/configmap.yaml`.  
Accepts OTLP gRPC on port 4317 from Alloy.

### Prometheus

Minimal instance with `--web.enable-remote-write-receiver` to accept push from Alloy.  
Configured in `k8s/grafana/prometheus.yaml`.

## Extending the PoC

To add a new form or component:

1. Create the React component in `frontend/src/pages/` or `frontend/src/components/`
2. Use `useSpan('form.<name>')` or `useSpan('component.<name>')` at the top
3. Call `fetch()` inside `otelContext.with(spanCtx, ...)` — HTTP spans are created automatically
4. Call `endSpan()` in `.finally()` of your data fetch
5. The span will automatically appear in Grafana dashboards under the correct namespace

To add a new backend endpoint:

1. Add the handler in `backend/main.go`
2. Register it in the `router` switch
3. The `otelhttp` middleware instruments it automatically — no per-handler changes needed
