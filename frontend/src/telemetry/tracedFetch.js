import { context as otelContext, propagation, SpanStatusCode } from '@opentelemetry/api';
import { tracer } from './tracer';

/**
 * Traced fetch wrapper.
 *
 * Creates a child span for every HTTP call, injects W3C trace-context headers,
 * and records HTTP status / error information on the span.
 *
 * @param {string} url
 * @param {RequestInit} options  - standard fetch options
 * @param {import('@opentelemetry/api').Context} [parentCtx]
 *   Optional OTel Context to use as the parent.
 *   Pass the `spanCtx` returned by `useSpan()` so that fetch spans become
 *   children of the component span (and transitively of the form span).
 *   If omitted, the currently active OTel context is used (may be a root span).
 *
 * Usage inside a component:
 *   const { spanCtx } = useSpan('component.my_component');
 *   useEffect(() => {
 *     tracedFetch('/api/data', {}, spanCtx).then(...);
 *   }, []);
 */
export async function tracedFetch(url, options = {}, parentCtx) {
  const method = (options.method || 'GET').toUpperCase();
  const spanName = `HTTP ${method} ${url}`;

  // Use the provided parent context, or fall back to the currently active one.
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
          // Inject trace context into request headers (W3C traceparent/tracestate)
          const headers = new Headers(options.headers || {});
          const carrier = {};
          propagation.inject(otelContext.active(), carrier);
          Object.entries(carrier).forEach(([k, v]) => headers.set(k, v));

          const response = await fetch(url, { ...options, headers });

          span.setAttribute('http.status_code', response.status);

          if (!response.ok) {
            span.setStatus({
              code: SpanStatusCode.ERROR,
              message: `HTTP ${response.status}`,
            });
          } else {
            span.setStatus({ code: SpanStatusCode.OK });
          }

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
 * @param {RequestInit} options
 * @param {import('@opentelemetry/api').Context} [parentCtx]
 */
export async function tracedFetchJson(url, options = {}, parentCtx) {
  const response = await tracedFetch(url, options, parentCtx);
  return response.json();
}
