import React, { useEffect, useRef, createContext, useContext } from 'react';
import { context as otelContext, trace, SpanStatusCode } from '@opentelemetry/api';
import { tracer } from './tracer';

// ── Span context propagation ──────────────────────────────────────────────────
// React context that carries the OTel Context of the nearest parent span.
// This allows child components to attach their spans as children of the form span.
export const OtelSpanContext = createContext(otelContext.active());

/**
 * useSpan(spanName, attributes?)
 *
 * Starts a span SYNCHRONOUSLY on first render (not in useEffect) so that
 * the span context is available immediately for tracedFetch calls inside
 * useEffect hooks.
 *
 * Returns { spanRef, spanCtx } where:
 *   - spanRef.current  — the active Span object
 *   - spanCtx          — the OTel Context with this span set as active
 *                        Pass this to tracedFetch() so fetch spans are children.
 *
 * Usage:
 *   function MyComponent({ id }) {
 *     const { spanCtx } = useSpan('component.my_component', { 'entity.id': id });
 *
 *     useEffect(() => {
 *       tracedFetchJson('/api/...', {}, spanCtx).then(...);
 *     }, []);
 *   }
 */
export function useSpan(spanName, attributes = {}) {
  const parentCtx = useContext(OtelSpanContext);
  const spanRef = useRef(null);
  const spanCtxRef = useRef(null);

  // Start span synchronously on first render so spanCtx is available
  // immediately when useEffect runs (same tick).
  if (!spanRef.current) {
    const span = otelContext.with(parentCtx, () =>
      tracer.startSpan(spanName, {
        attributes: {
          'ui.component': spanName,
          ...attributes,
        },
      })
    );
    spanRef.current = span;
    spanCtxRef.current = trace.setSpan(parentCtx, span);
  }

  useEffect(() => {
    return () => {
      if (spanRef.current) {
        spanRef.current.setStatus({ code: SpanStatusCode.OK });
        spanRef.current.end();
        spanRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { spanRef, spanCtx: spanCtxRef.current };
}

/**
 * withSpan(spanName)(WrappedComponent)
 *
 * HOC that:
 *  1. Starts a span on mount (parented to any ancestor span via OtelSpanContext)
 *  2. Publishes its own OTel context via OtelSpanContext so that child
 *     components' spans become children of this span
 *  3. Ends the span on unmount
 */
export function withSpan(spanName) {
  return function wrap(WrappedComponent) {
    function TracedComponent(props) {
      const parentCtx = useContext(OtelSpanContext);
      const spanRef = useRef(null);
      const childCtxRef = useRef(parentCtx);

      if (!spanRef.current) {
        const span = otelContext.with(parentCtx, () =>
          tracer.startSpan(spanName, {
            attributes: { 'ui.component': spanName },
          })
        );
        spanRef.current = span;
        childCtxRef.current = trace.setSpan(parentCtx, span);
      }

      useEffect(() => {
        return () => {
          if (spanRef.current) {
            spanRef.current.setStatus({ code: SpanStatusCode.OK });
            spanRef.current.end();
            spanRef.current = null;
          }
        };
      }, []); // eslint-disable-line react-hooks/exhaustive-deps

      return (
        <OtelSpanContext.Provider value={childCtxRef.current}>
          <WrappedComponent {...props} />
        </OtelSpanContext.Provider>
      );
    }

    TracedComponent.displayName = `WithSpan(${spanName})[${
      WrappedComponent.displayName || WrappedComponent.name || 'Component'
    }]`;

    return TracedComponent;
  };
}

/**
 * SpanProvider
 *
 * Wraps children in a named span and publishes the span context so that
 * all descendant useSpan() calls become child spans.
 *
 * Usage (preferred for pages/forms):
 *   function LeadForm() {
 *     return (
 *       <SpanProvider name="form.lead">
 *         <ContactList />
 *       </SpanProvider>
 *     );
 *   }
 */
export function SpanProvider({ name, attributes = {}, children }) {
  const parentCtx = useContext(OtelSpanContext);
  const spanRef = useRef(null);
  const childCtxRef = useRef(parentCtx);

  if (!spanRef.current) {
    const span = otelContext.with(parentCtx, () =>
      tracer.startSpan(name, {
        attributes: { 'ui.component': name, ...attributes },
      })
    );
    spanRef.current = span;
    childCtxRef.current = trace.setSpan(parentCtx, span);
  }

  useEffect(() => {
    return () => {
      if (spanRef.current) {
        spanRef.current.setStatus({ code: SpanStatusCode.OK });
        spanRef.current.end();
        spanRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <OtelSpanContext.Provider value={childCtxRef.current}>
      {children}
    </OtelSpanContext.Provider>
  );
}

/**
 * Runs a callback inside an active span and returns the result.
 * Useful for wrapping async operations.
 */
export function runInSpan(spanName, attributes, fn) {
  return tracer.startActiveSpan(spanName, { attributes }, async (span) => {
    try {
      const result = await fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (err) {
      span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
      span.recordException(err);
      throw err;
    } finally {
      span.end();
    }
  });
}
