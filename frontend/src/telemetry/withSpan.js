import React, { useEffect, useRef } from 'react';
import { context, trace, SpanStatusCode } from '@opentelemetry/api';
import { tracer } from './tracer';

/**
 * Higher-Order Component that wraps a component render in an OpenTelemetry span.
 *
 * Usage:
 *   const TracedLeadForm = withSpan('form.lead')(LeadForm);
 *   const TracedHoldingMain = withSpan('component.holding_main')(HoldingMain);
 */
export function withSpan(spanName) {
  return function wrap(WrappedComponent) {
    function TracedComponent(props) {
      const spanRef = useRef(null);
      const startTimeRef = useRef(null);

      // Start span on mount
      useEffect(() => {
        startTimeRef.current = Date.now();
        const span = tracer.startSpan(spanName, {
          attributes: {
            'ui.component': spanName,
          },
        });
        spanRef.current = span;

        return () => {
          // End span on unmount
          if (spanRef.current) {
            spanRef.current.setStatus({ code: SpanStatusCode.OK });
            spanRef.current.end();
            spanRef.current = null;
          }
        };
      }, []); // eslint-disable-line react-hooks/exhaustive-deps

      return React.createElement(WrappedComponent, props);
    }

    TracedComponent.displayName = `WithSpan(${spanName})[${
      WrappedComponent.displayName || WrappedComponent.name || 'Component'
    }]`;

    return TracedComponent;
  };
}

/**
 * Hook version: useSpan(spanName)
 * Starts a span when the component mounts and ends it on unmount.
 */
export function useSpan(spanName, attributes = {}) {
  const spanRef = useRef(null);

  useEffect(() => {
    const span = tracer.startSpan(spanName, {
      attributes: {
        'ui.component': spanName,
        ...attributes,
      },
    });
    spanRef.current = span;

    return () => {
      if (spanRef.current) {
        spanRef.current.setStatus({ code: SpanStatusCode.OK });
        spanRef.current.end();
        spanRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return spanRef;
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
