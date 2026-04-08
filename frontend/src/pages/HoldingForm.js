import React, { useEffect, useState, useContext } from 'react';
import { SpanProvider, tracedFetchJson } from '../telemetry';
import { OtelSpanContext } from '../telemetry/withSpan';
import HoldingMain from '../components/HoldingMain';
import HoldingClients from '../components/HoldingClients';
import ContactList from '../components/ContactList';

function HoldingFormInner({ holdingId }) {
  const formSpanCtx = useContext(OtelSpanContext);
  const [holding, setHolding] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/holdings/${holdingId}`, {}, formSpanCtx)
      .then((data) => setHolding(data))
      .catch(() =>
        setHolding({
          id: holdingId,
          name: 'Demo Holding Corp',
          industry: 'Finance',
          revenue: '$4.2B',
          founded: '2001',
          hq: 'Moscow',
        })
      )
      .finally(() => setLoading(false));
  }, [holdingId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="loading">Loading holding…</div>;

  return (
    <div className="form-page">
      <h2>Holding: {holding?.name}</h2>

      {/* component.holding_main — child of form.holding */}
      <HoldingMain holdingId={holdingId} />

      {/* component.holding_clients — child of form.holding */}
      <HoldingClients holdingId={holdingId} />

      {/* component.contact_list — child of form.holding */}
      <ContactList entityType="holding" entityId={holdingId} />
    </div>
  );
}

/**
 * form.holding
 */
function HoldingForm({ holdingId = 1 }) {
  return (
    <SpanProvider name="form.holding" attributes={{ 'holding.id': String(holdingId) }}>
      <HoldingFormInner holdingId={holdingId} />
    </SpanProvider>
  );
}

export default HoldingForm;
