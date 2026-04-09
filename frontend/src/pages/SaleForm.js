import React, { useEffect, useState, useContext } from 'react';
import { context as otelContext } from '@opentelemetry/api';
import { SpanProvider, OtelEndSpanContext } from '../telemetry';
import { OtelSpanContext } from '../telemetry/withSpan';
import ContactList from '../components/ContactList';

function SaleFormInner({ saleId }) {
  const formSpanCtx = useContext(OtelSpanContext);
  const endFormSpan = useContext(OtelEndSpanContext);
  const [sale, setSale] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    otelContext.with(formSpanCtx, () =>
      fetch(`/api/sales/${saleId}`)
        .then((r) => r.json())
        .then(setSale)
        .catch(() => setSale({ title: 'Unknown', stage: '-', amount: '-', closeDate: '-', probability: '-' }))
        .finally(() => setLoading(false))
    );
  }, [saleId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!loading) endFormSpan();
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="loading">Loading sale...</div>;

  return (
    <div className="form-page">
      <h2>Sale: {sale?.title}</h2>
      <section className="card">
        <h3>Sale Details</h3>
        <table className="detail-table">
          <tbody>
            <tr><th>Stage</th><td>{sale?.stage}</td></tr>
            <tr><th>Amount</th><td>{sale?.amount}</td></tr>
            <tr><th>Close Date</th><td>{sale?.closeDate}</td></tr>
            <tr><th>Probability</th><td>{sale?.probability}</td></tr>
          </tbody>
        </table>
      </section>
      <ContactList entityType="sale" entityId={saleId} />
    </div>
  );
}

function SaleForm({ saleId = 1 }) {
  return (
    <SpanProvider name="form.sale" attributes={{ 'sale.id': String(saleId) }}>
      <SaleFormInner saleId={saleId} />
    </SpanProvider>
  );
}

export default SaleForm;
