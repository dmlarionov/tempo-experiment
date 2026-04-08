# CRM Frontend OpenTelemetry PoC

A complete proof-of-concept for **frontend OpenTelemetry instrumentation** of a CRM application, deployed on Kubernetes.

## Architecture

```
Browser (React)
    │  OTLP/HTTP traces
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
├── frontend/                   React CRM app
│   ├── src/
│   │   ├── telemetry/
│   │   │   ├── tracer.js       WebTracerProvider + OTLP HTTP exporter
│   │   │   ├── withSpan.js     withSpan HOC + useSpan hook + runInSpan helper
│   │   │   ├── tracedFetch.js  Traced fetch wrapper (injects W3C trace-context)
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
│   ├── nginx.conf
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
    └── frontend/
        └── deployment.yaml     Frontend Deployment + Service + NodePort
```

## Quick start

### 1. Build the frontend image

```bash
# From the repo root — use localhost when the browser runs on the same machine
# as the Kubernetes node (Docker Desktop, minikube with port-forward, etc.)
docker build \
  --build-arg VITE_OTLP_ENDPOINT=http://localhost:30418 \
  -t crm-otel-frontend:latest \
  ./frontend
```

> **Why `localhost`?**  
> `VITE_OTLP_ENDPOINT` is baked into the JS bundle at build time.  
> The browser (running on your laptop) sends traces to this URL, so it must be
> reachable from the browser — not from inside the cluster.  
> `localhost:30418` works when the Kubernetes NodePort is forwarded to your
> local machine (Docker Desktop does this automatically; for minikube run
> `minikube tunnel` or `kubectl port-forward`).  
> If your cluster node has a different public IP, replace `localhost` with that IP.

### 2. Load the image into your cluster

```bash
# minikube
minikube image load crm-otel-frontend:latest

# kind
kind load docker-image crm-otel-frontend:latest
```

### 3. Deploy everything

```bash
kubectl apply -f k8s/
```

This applies manifests in the following order (Kubernetes handles dependencies):
- `namespace.yaml`
- `alloy/` — Alloy collector
- `tempo/` — Tempo trace store
- `grafana/` — Prometheus + Grafana
- `frontend/` — React CRM app

### 4. Wait for pods to be ready

```bash
kubectl -n otel-poc get pods -w
```

### 5. Access the services

| Service | NodePort | URL |
|---------|----------|-----|
| Frontend (CRM app) | 30080 | `http://<NODE_IP>:30080` |
| Grafana | 30300 | `http://<NODE_IP>:30300` (admin/admin) |
| Alloy UI | 30345 | `http://<NODE_IP>:30345` |

For `minikube`:
```bash
minikube service -n otel-poc frontend-nodeport
minikube service -n otel-poc grafana-nodeport
```

## Generating traces

1. Open the CRM app in your browser.
2. Click any item in the sidebar (Lead, Sale, Organisation, Holding).
3. Each navigation generates:
   - A `form.*` span for the page
   - One or more `component.*` spans for embedded reusable components
   - Child `HTTP GET` spans for backend API calls (traced fetch)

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

### `withSpan` HOC

```js
import { withSpan } from './telemetry';

// Wrap any component — span starts on mount, ends on unmount
const TracedLeadForm = withSpan('form.lead')(LeadForm);
```

### `useSpan` hook

```js
import { useSpan } from './telemetry';

function MyComponent({ id }) {
  useSpan('component.my_component', { 'entity.id': String(id) });
  // ...
}
```

### `tracedFetch` wrapper

```js
import { tracedFetch } from './telemetry';

const response = await tracedFetch('/api/leads/1');
const data = await response.json();
```

Every `tracedFetch` call:
- Creates a child span named `HTTP GET /api/leads/1`
- Injects W3C `traceparent` / `tracestate` headers
- Records `http.status_code` and errors on the span

## Configuration

### Alloy (River config)

Key components in `k8s/alloy/configmap.yaml`:

| Component | Purpose |
|-----------|---------|
| `otelcol.receiver.otlp` | Receives OTLP/gRPC and OTLP/HTTP with CORS |
| `otelcol.processor.batch` | Batches spans before export |
| `otelcol.connector.spanmetrics` | Converts spans → latency histograms |
| `otelcol.exporter.otlp` | Forwards traces to Tempo |
| `otelcol.exporter.prometheus` | Exposes spanmetrics for Prometheus |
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
2. Add `useSpan('form.<name>')` or `useSpan('component.<name>')` at the top of the component
3. Use `tracedFetch` for any API calls
4. The span will automatically appear in Grafana dashboards under the correct namespace

No changes to Alloy, Tempo, or Grafana configuration are needed.
