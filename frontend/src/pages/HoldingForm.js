import React, { useEffect, useState, useContext } from 'react';
import { context as otelContext } from '@opentelemetry/api';
import { SpanProvider, OtelEndSpanContext } from '../telemetry';
import { OtelSpanContext } from '../telemetry/withSpan';
import HoldingMain from '../components/HoldingMain';
import HoldingClients from '../components/HoldingClients';
import ContactList from '../components/ContactList';

function HoldingFormInner({ holdingId }) {
  const formSpanCtx = useContext(OtelSpanContext);
  const endFormSpan = useContext(OtelEndSpanContext);
  const [holding, setHolding] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    otelContext.with(formSpanCtx, () =>
      fetch(`/api/holdings/${holdingId}`)
        .then((r) => r.json())
        .then(setHolding)
        .catch(() => setHolding({ name: 'Unknown' }))
        .finally(() => setLoading(false))
    );
  }, [holdingId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!loading) endFormSpan();
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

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
