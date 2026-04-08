import { WebTracerProvider } from '@opentelemetry/sdk-trace-web';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { ZoneContextManager } from '@opentelemetry/context-zone';
import { Resource } from '@opentelemetry/resources';
import { SEMRESATTRS_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { XMLHttpRequestInstrumentation } from '@opentelemetry/instrumentation-xml-http-request';

// Vite exposes env vars via import.meta.env.VITE_*
// Set VITE_OTLP_ENDPOINT at build time; falls back to localhost for local dev.
const OTLP_ENDPOINT =
  import.meta.env.VITE_OTLP_ENDPOINT || 'http://localhost:4318';

const resource = new Resource({
  [SEMRESATTRS_SERVICE_NAME]: 'crm-frontend',
});

const exporter = new OTLPTraceExporter({
  url: `${OTLP_ENDPOINT}/v1/traces`,
  headers: {},
});

const provider = new WebTracerProvider({
  resource,
  spanProcessors: [new BatchSpanProcessor(exporter)],
});

provider.register({
  contextManager: new ZoneContextManager(),
});

// FetchInstrumentation is intentionally NOT registered here.
// tracedFetch() creates manual spans with the full URL in the span name
// (e.g. "HTTP GET /api/holdings/1"). Using FetchInstrumentation alongside
// tracedFetch would produce duplicate HTTP spans — one manual, one automatic.
registerInstrumentations({
  instrumentations: [
    new XMLHttpRequestInstrumentation({
      propagateTraceHeaderCorsUrls: [/.*/],
    }),
  ],
});

export const tracer = provider.getTracer('crm-frontend');

export default provider;
