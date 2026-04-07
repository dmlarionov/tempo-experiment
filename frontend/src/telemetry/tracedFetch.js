import { context, propagation, SpanStatusCode } from '@opentelemetry/api';
import { tracer } from './tracer';

/**
 * Traced fetch wrapper.
 * Creates a child span for every HTTP call, injects W3C trace-context headers,
 * and records HTTP status / error information on the span.
 *
 * Usage:
 *   import { tracedFetch } from '../telemetry/tracedFetch';
 *   const data = await tracedFetch('/api/leads/1');
 */
export async function tracedFetch(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const spanName = `HTTP ${method} ${url}`;

  return tracer.startActiveSpan(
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
        // Inject trace context into request headers
        const headers = new Headers(options.headers || {});
        const carrier = {};
        propagation.inject(context.active(), carrier);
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
  );
}

/**
 * Convenience helper: fetch JSON with tracing.
 */
export async function tracedFetchJson(url, options = {}) {
  const response = await tracedFetch(url, options);
  return response.json();
}
