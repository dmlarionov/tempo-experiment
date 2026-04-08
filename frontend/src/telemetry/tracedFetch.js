import { context as otelContext, propagation, SpanStatusCode } from '@opentelemetry/api';
import { tracer } from './tracer';

/**
 * Traced fetch wrapper.
 *
 * Creates a single child span named "HTTP <METHOD> <url>" (e.g.
 * "HTTP GET /api/holdings/1") and injects W3C traceparent/tracestate headers.
 *
 * FetchInstrumentation is NOT registered in tracer.js to avoid duplicate spans.
 * All fetch tracing goes through this function.
 *
 * @param {string} url
 * @param {RequestInit} [options]   standard fetch options
 * @param {import('@opentelemetry/api').Context} [parentCtx]
 *   OTel Context returned by useSpan() or useContext(OtelSpanContext).
 *   When provided, the HTTP span becomes a child of the component/form span.
 *   Omit to use the currently active context.
 *
 * Usage inside a component:
 *   const { spanCtx } = useSpan('component.my_component');
 *   useEffect(() => {
 *     tracedFetchJson('/api/data', {}, spanCtx).then(...);
 *   }, []);
 */
export async function tracedFetch(url, options = {}, parentCtx) {
  const method = (options.method || 'GET').toUpperCase();
  const spanName = `HTTP ${method} ${url}`;
  const ctx = parentCtx ?? otelContext.active();

  return otelContext.with(ctx, () =>
    tracer.startActiveSpan(
      spanName,
      {
        attributes: {
          'http.method': method,
          'http.url': url,
          'span.kind': 'client',
        },
      },
      async (span) => {
        try {
          // Inject W3C trace context headers so the backend can continue the trace
          const headers = new Headers(options.headers || {});
          const carrier = {};
          propagation.inject(otelContext.active(), carrier);
          Object.entries(carrier).forEach(([k, v]) => headers.set(k, v));

          const response = await fetch(url, { ...options, headers });

          span.setAttribute('http.status_code', response.status);
          span.setStatus(
            response.ok
              ? { code: SpanStatusCode.OK }
              : { code: SpanStatusCode.ERROR, message: `HTTP ${response.status}` }
          );

          return response;
        } catch (err) {
          span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
          span.recordException(err);
          throw err;
        } finally {
          span.end();
        }
      }
    )
  );
}

/**
 * Convenience helper: fetch JSON with tracing.
 *
 * @param {string} url
 * @param {RequestInit} [options]
 * @param {import('@opentelemetry/api').Context} [parentCtx]
 */
export async function tracedFetchJson(url, options = {}, parentCtx) {
  const response = await tracedFetch(url, options, parentCtx);
  return response.json();
}
