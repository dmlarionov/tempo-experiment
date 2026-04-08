import React, { useEffect, useRef, useCallback, createContext, useContext } from 'react';
import { context as otelContext, trace, SpanStatusCode } from '@opentelemetry/api';
import { tracer } from './tracer';

// Span context propagation
// React context that carries the OTel Context of the nearest parent span.
export const OtelSpanContext = createContext(otelContext.active());

/**
 * useSpan(spanName, attributes?)
 *
 * Starts a span synchronously on first render so the span context is available
 * immediately for tracedFetch calls inside useEffect hooks.
 *
 * The span is ended by calling endSpan() — which the component should call
 * once loading is complete (e.g. in the .finally() of a fetch, or in a
 * useEffect that watches the loading state).
 *
 * The span is also ended on unmount as a safety net (in case endSpan was
 * never called), but the primary signal should be endSpan().
 *
 * Returns { spanRef, spanCtx, endSpan } where:
 *   - spanRef.current  the active Span object
 *   - spanCtx          OTel Context with this span active (pass to tracedFetch)
 *   - endSpan()        call this when the component finishes loading/rendering
 *
 * Usage:
 *   function MyComponent({ id }) {
 *     const { spanCtx, endSpan } = useSpan('component.my_component', { 'entity.id': id });
 *     const [data, setData] = useState(null);
 *
 *     useEffect(() => {
 *       tracedFetchJson('/api/...', {}, spanCtx)
 *         .then(d => setData(d))
 *         .finally(() => endSpan());
 *     }, []);
 *   }
 */
export function useSpan(spanName, attributes) {
  attributes = attributes || {};
  const parentCtx = useContext(OtelSpanContext);
  const spanRef = useRef(null);
  const spanCtxRef = useRef(null);
  const endedRef = useRef(false);

  // Start span synchronously on first render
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

  const endSpan = useCallback(() => {
    if (spanRef.current && !endedRef.current) {
      endedRef.current = true;
      spanRef.current.setStatus({ code: SpanStatusCode.OK });
      spanRef.current.end();
      spanRef.current = null;
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Safety net: end span on unmount if endSpan() was never called
  useEffect(() => {
    return () => {
      if (spanRef.current && !endedRef.current) {
        endedRef.current = true;
        spanRef.current.setStatus({ code: SpanStatusCode.OK });
        spanRef.current.end();
        spanRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { spanRef, spanCtx: spanCtxRef.current, endSpan };
}

/**
 * withSpan(spanName)(WrappedComponent)
 *
 * HOC that starts a span on mount, publishes its context, and ends the span
 * on unmount. For simple components that don't need fine-grained end control.
 */
export function withSpan(spanName) {
  return function wrap(WrappedComponent) {
    function TracedComponent(props) {
      const parentCtx = useContext(OtelSpanContext);
      const spanRef = useRef(null);
      const childCtxRef = useRef(parentCtx);
      const endedRef = useRef(false);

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
          if (spanRef.current && !endedRef.current) {
            endedRef.current = true;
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
 * endSpan() is passed as a prop to children via the OtelSpanContext so that
 * the inner form component can end the form span when loading is complete.
 *
 * Usage (preferred for pages/forms):
 *   function LeadForm() {
 *     return (
 *       <SpanProvider name="form.lead">
 *         <LeadFormInner />
 *       </SpanProvider>
 *     );
 *   }
 *
 *   function LeadFormInner() {
 *     const formSpanCtx = useContext(OtelSpanContext);
 *     const endFormSpan = useContext(OtelEndSpanContext);
 *     useEffect(() => {
 *       fetch(...).finally(() => endFormSpan());
 *     }, []);
 *   }
 */
export const OtelEndSpanContext = createContext(() => {});

export function SpanProvider({ name, attributes, children }) {
  attributes = attributes || {};
  const parentCtx = useContext(OtelSpanContext);
  const spanRef = useRef(null);
  const childCtxRef = useRef(parentCtx);
  const endedRef = useRef(false);

  if (!spanRef.current) {
    const span = otelContext.with(parentCtx, () =>
      tracer.startSpan(name, {
        attributes: { 'ui.component': name, ...attributes },
      })
    );
    spanRef.current = span;
    childCtxRef.current = trace.setSpan(parentCtx, span);
  }

  const endSpan = useCallback(() => {
    if (spanRef.current && !endedRef.current) {
      endedRef.current = true;
      spanRef.current.setStatus({ code: SpanStatusCode.OK });
      spanRef.current.end();
      spanRef.current = null;
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Safety net on unmount
  useEffect(() => {
    return () => {
      if (spanRef.current && !endedRef.current) {
        endedRef.current = true;
        spanRef.current.setStatus({ code: SpanStatusCode.OK });
        spanRef.current.end();
        spanRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <OtelSpanContext.Provider value={childCtxRef.current}>
      <OtelEndSpanContext.Provider value={endSpan}>
        {children}
      </OtelEndSpanContext.Provider>
    </OtelSpanContext.Provider>
  );
}

/**
 * Runs a callback inside an active span and returns the result.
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
