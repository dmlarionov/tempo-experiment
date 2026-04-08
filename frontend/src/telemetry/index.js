// Initialize the tracer provider first (side-effects)
import './tracer';

export { tracer } from './tracer';
export { withSpan, useSpan, SpanProvider, runInSpan, OtelEndSpanContext } from './withSpan';
export { tracedFetch, tracedFetchJson } from './tracedFetch';
