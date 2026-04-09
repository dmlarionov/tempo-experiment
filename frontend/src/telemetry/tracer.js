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

const provider = new WebTracerProvider({
  resource: new Resource({ [SEMRESATTRS_SERVICE_NAME]: 'crm-frontend' }),
  spanProcessors: [
    new BatchSpanProcessor(
      new OTLPTraceExporter({ url: `${OTLP_ENDPOINT}/v1/traces` })
    ),
  ],
});

provider.register({ contextManager: new ZoneContextManager() });

// FetchInstrumentation automatically:
//   - creates HTTP spans named "HTTP GET <url>"
//   - injects traceparent/tracestate headers
//   - records http.status_code
//   - parents the span to whatever OTel context is active at call time
// Components call fetch() inside otelContext.with(spanCtx, ...) so the
// HTTP span becomes a child of the component/form span.
registerInstrumentations({
  instrumentations: [
    new FetchInstrumentation({
      propagateTraceHeaderCorsUrls: [/.*/],
      clearTimingResources: true,
    }),
  ],
});

export const tracer = provider.getTracer('crm-frontend');
export default provider;
