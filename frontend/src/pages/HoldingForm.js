import React, { useEffect, useState, useContext } from 'react';
import { SpanProvider, tracedFetchJson } from '../telemetry';
import { OtelSpanContext, OtelEndSpanContext } from '../telemetry/withSpan';
import HoldingMain from '../components/HoldingMain';
import HoldingClients from '../components/HoldingClients';
import ContactList from '../components/ContactList';

function HoldingFormInner({ holdingId }) {
  const formSpanCtx = useContext(OtelSpanContext);
  const endFormSpan = useContext(OtelEndSpanContext);
  const [holding, setHolding] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/holdings/${holdingId}`, {}, formSpanCtx)
      .then((data) => setHolding(data))
      .catch(() => setHolding({ id: holdingId, name: 'Unknown' }))
      .finally(() => {
        setLoading(false);
        endFormSpan(); // form.holding span ends when the holding's own data is loaded
      });
  }, [holdingId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="loading">Loading holding...</div>;

  return (
    <div className="form-page">
      <h2>Holding: {holding?.name}</h2>
      <HoldingMain holdingId={holdingId} />
      <HoldingClients holdingId={holdingId} />
      <ContactList entityType="holding" entityId={holdingId} />
    </div>
  );
}

function HoldingForm({ holdingId = 1 }) {
  return (
    <SpanProvider name="form.holding" attributes={{ 'holding.id': String(holdingId) }}>
      <HoldingFormInner holdingId={holdingId} />
    </SpanProvider>
  );
}

export default HoldingForm;
