import React, { useEffect, useState } from 'react';
import { useSpan, tracedFetchJson } from '../telemetry';

/**
 * component.holding_main
 * Displays the main data of a holding (name, industry, revenue, etc.)
 * without the list of member organisations.
 *
 * useSpan() returns spanCtx — the OTel context with this component's span
 * set as active. We pass it to tracedFetchJson so the HTTP span becomes a
 * child of component.holding_main (which is itself a child of the form span).
 */
function HoldingMain({ holdingId }) {
  const { spanCtx } = useSpan('component.holding_main', { 'holding.id': String(holdingId) });

  const [holding, setHolding] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/holdings/${holdingId}`, {}, spanCtx)
      .then((data) => setHolding(data))
      .catch(() => setHolding({ name: 'Demo Holding Corp', industry: 'Finance', revenue: '$4.2B' }))
      .finally(() => setLoading(false));
  }, [holdingId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="loading">Loading holding data…</div>;

  return (
    <section className="card">
      <h3>Holding Information</h3>
      <table className="detail-table">
        <tbody>
          <tr><th>Name</th><td>{holding?.name ?? '—'}</td></tr>
          <tr><th>Industry</th><td>{holding?.industry ?? '—'}</td></tr>
          <tr><th>Revenue</th><td>{holding?.revenue ?? '—'}</td></tr>
          <tr><th>Founded</th><td>{holding?.founded ?? '—'}</td></tr>
          <tr><th>HQ</th><td>{holding?.hq ?? '—'}</td></tr>
        </tbody>
      </table>
    </section>
  );
}

export default HoldingMain;
