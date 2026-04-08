import React, { useEffect, useState, useContext } from 'react';
import { SpanProvider, tracedFetchJson } from '../telemetry';
import { OtelSpanContext } from '../telemetry/withSpan';
import ContactList from '../components/ContactList';

function SaleFormInner({ saleId }) {
  const formSpanCtx = useContext(OtelSpanContext);
  const [sale, setSale] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/sales/${saleId}`, {}, formSpanCtx)
      .then((data) => setSale(data))
      .catch(() =>
        setSale({
          id: saleId,
          title: 'Enterprise License Q2',
          stage: 'Negotiation',
          amount: '₽ 1 200 000',
          closeDate: '2026-06-30',
          probability: '70%',
        })
      )
      .finally(() => setLoading(false));
  }, [saleId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="loading">Loading sale…</div>;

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

      {/* component.contact_list — child of form.sale */}
      <ContactList entityType="sale" entityId={saleId} />
    </div>
  );
}

/**
 * form.sale
 */
function SaleForm({ saleId = 1 }) {
  return (
    <SpanProvider name="form.sale" attributes={{ 'sale.id': String(saleId) }}>
      <SaleFormInner saleId={saleId} />
    </SpanProvider>
  );
}

export default SaleForm;
