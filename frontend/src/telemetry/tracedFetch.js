import { context as otelContext, propagation, SpanStatusCode } from '@opentelemetry/api';
import { tracer } from './tracer';

/**
 * Traced fetch wrapper.
 *
 * Creates a child span named "HTTP <METHOD> <url>" and injects W3C
 * traceparent/tracestate headers so the backend can continue the trace.
 *
 * /api/* calls are proxied by nginx to the backend service which applies
 * realistic random delays server-side.
 *
 * @param {string} url
 * @param {RequestInit} [options]
 * @param {import('@opentelemetry/api').Context} [parentCtx]
 *   OTel Context from useSpan() or useContext(OtelSpanContext).
 *   When provided the HTTP span becomes a child of the component/form span.
 */
export async function tracedFetch(url, options, parentCtx) {
  options = options || {};
  var method = (options.method || 'GET').toUpperCase();
  var spanName = 'HTTP ' + method + ' ' + url;
  var ctx = parentCtx || otelContext.active();

  return otelContext.with(ctx, function() {
    return tracer.startActiveSpan(
      spanName,
      {
        attributes: {
          'http.method': method,
          'http.url': url,
          'span.kind': 'client',
        },
      },
      async function(span) {
        try {
          var headers = new Headers((options && options.headers) || {});
          var carrier = {};
          propagation.inject(otelContext.active(), carrier);
          Object.entries(carrier).forEach(function(entry) {
            headers.set(entry[0], entry[1]);
          });

          var response = await fetch(url, Object.assign({}, options, { headers: headers }));

          span.setAttribute('http.status_code', response.status);
          span.setStatus(
            response.ok
              ? { code: SpanStatusCode.OK }
              : { code: SpanStatusCode.ERROR, message: 'HTTP ' + response.status }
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
    );
  });
}

/**
 * Convenience helper: fetch JSON with tracing.
 *
 * @param {string} url
 * @param {RequestInit} [options]
 * @param {import('@opentelemetry/api').Context} [parentCtx]
 */
export async function tracedFetchJson(url, options, parentCtx) {
  var response = await tracedFetch(url, options, parentCtx);
  return response.json();
}
