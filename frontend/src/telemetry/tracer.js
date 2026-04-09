import { WebTracerProvider } from '@opentelemetry/sdk-trace-web';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { ZoneContextManager } from '@opentelemetry/context-zone';
import { Resource } from '@opentelemetry/resources';
import { SEMRESATTRS_SERVICE_NAME } from '@opentelemetry/semantic-conventions';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { FetchInstrumentation } from '@opentelemetry/instrumentation-fetch';

const OTLP_ENDPOINT =
  import.meta.env.VITE_OTLP_ENDPOINT || 'http://localhost:4318';

const OTLP_URL = `${OTLP_ENDPOINT}/v1/traces`;

const provider = new WebTracerProvider({
  resource: new Resource({ [SEMRESATTRS_SERVICE_NAME]: 'crm-frontend' }),
  spanProcessors: [
    new BatchSpanProcessor(
      new OTLPTraceExporter({
        url: OTLP_URL,
        // 'omit' prevents the browser from sending cookies/credentials with the
        // OTLP export request. This allows Alloy to respond with
        // Access-Control-Allow-Origin: * (wildcard is forbidden when
        // credentials mode is 'include').
        fetchOptions: { credentials: 'omit' },
      })
    ),
  ],
});

provider.register({ contextManager: new ZoneContextManager() });

registerInstrumentations({
  instrumentations: [
    new FetchInstrumentation({
      // Only inject traceparent into /api/* calls (backend).
      // Exclude the OTLP endpoint to prevent recursive self-instrumentation.
      propagateTraceHeaderCorsUrls: [/\/api\//],
      ignoreUrls: [OTLP_URL],
      clearTimingResources: true,
    }),
  ],
});

export const tracer = provider.getTracer('crm-frontend');
export default provider;
