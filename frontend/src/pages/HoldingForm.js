import React, { useEffect, useState } from 'react';
import { useSpan, tracedFetchJson } from '../telemetry';
import HoldingMain from '../components/HoldingMain';
import HoldingClients from '../components/HoldingClients';
import ContactList from '../components/ContactList';

/**
 * form.holding
 * Holding card. Embeds HoldingMain, HoldingClients, and ContactList
 * as reusable sub-components, each tracked independently.
 */
function HoldingForm({ holdingId = 1 }) {
  useSpan('form.holding', { 'holding.id': String(holdingId) });

  const [holding, setHolding] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/holdings/${holdingId}`)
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
  }, [holdingId]);

  if (loading) return <div className="loading">Loading holding…</div>;

  return (
    <div className="form-page">
      <h2>Holding: {holding?.name}</h2>

      {/* component.holding_main — main holding info */}
      <HoldingMain holdingId={holdingId} />

      {/* component.holding_clients — member organisations */}
      <HoldingClients holdingId={holdingId} />

      {/* component.contact_list — contacts */}
      <ContactList entityType="holding" entityId={holdingId} />
    </div>
  );
}

export default HoldingForm;
