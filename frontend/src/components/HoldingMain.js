import React, { useEffect, useState } from 'react';
import { useSpan, tracedFetchJson } from '../telemetry';

function HoldingMain({ holdingId }) {
  const { spanCtx, endSpan } = useSpan('component.holding_main', { 'holding.id': String(holdingId) });

  const [holding, setHolding] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/holdings/${holdingId}`, {}, spanCtx)
      .then((data) => setHolding(data))
      .catch((err) => {
        setHolding({ name: 'Error', industry: String(err) });
      })
      .finally(() => {
        setLoading(false);
        endSpan(); // span ends here — after data loaded, before user reads it
      });
  }, [holdingId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="loading">Loading holding data...</div>;

  return (
    <section className="card">
      <h3>Holding Information</h3>
      <table className="detail-table">
        <tbody>
          <tr><th>Name</th><td>{holding?.name ?? '-'}</td></tr>
          <tr><th>Industry</th><td>{holding?.industry ?? '-'}</td></tr>
          <tr><th>Revenue</th><td>{holding?.revenue ?? '-'}</td></tr>
          <tr><th>Founded</th><td>{holding?.founded ?? '-'}</td></tr>
          <tr><th>HQ</th><td>{holding?.hq ?? '-'}</td></tr>
        </tbody>
      </table>
    </section>
  );
}

export default HoldingMain;
