You are building a full proof‑of‑concept for frontend OpenTelemetry instrumentation,
as described in the [experiment description](Experiment.md).

Create a complete Kubernetes‑based PoC with the following components:

1. FRONTEND (React or Vue — choose React)
   - Include OpenTelemetry JS SDK
   - Implement automatic span generation for:
       - form.<name> spans
       - component.<name> spans
   - Implement wrapper/HOC that creates spans around component render
   - Implement traced fetch wrapper for backend calls
   - Export telemetry via OTLP HTTP to Alloy

2. ALLOY (OpenTelemetry Collector)
   - Receivers: otlp
   - Processors: batch, spanmetrics
   - Exporters:
       - otlp → Tempo
       - prometheus → Grafana
   - Configure spanmetrics to produce latency histograms with label "operation"

3. TEMPO
   - Minimal single‑binary deployment
   - Accept OTLP traces from Alloy

4. GRAFANA
   - Connect to Tempo and Alloy metrics endpoint
   - Create dashboards:
       - p95/p99 render time per form (form.*)
       - p95/p99 render time per component (component.*)
   - Provide Explore integration for traces

5. KUBERNETES
   - Create manifests for:
       - frontend deployment + service
       - alloy deployment + configmap + service
       - tempo deployment + configmap + service
       - grafana deployment + service
   - Use namespace: otel-poc

6. DIRECTORY STRUCTURE
   /frontend
   /k8s/alloy
   /k8s/tempo
   /k8s/grafana
   /k8s/frontend

7. OUTPUT
   - Generate all files
   - Ensure everything is runnable with `kubectl apply -f k8s/`
   - Ensure frontend sends spans with names exactly matching:
       form.<form_name>
       component.<component_name>

Follow the experiment description strictly.