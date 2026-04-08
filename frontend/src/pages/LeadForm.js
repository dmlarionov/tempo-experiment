import React, { useEffect, useState, useContext } from 'react';
import { SpanProvider, tracedFetchJson } from '../telemetry';
import { OtelSpanContext, OtelEndSpanContext } from '../telemetry/withSpan';
import ContactList from '../components/ContactList';

function LeadFormInner({ leadId }) {
  const formSpanCtx = useContext(OtelSpanContext);
  const endFormSpan = useContext(OtelEndSpanContext);
  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/leads/${leadId}`, {}, formSpanCtx)
      .then((data) => setLead(data))
      .catch(() => setLead({ id: leadId, name: 'Unknown', status: '-', source: '-', amount: '-', manager: '-' }))
      .finally(() => {
        setLoading(false);
        endFormSpan(); // form.lead span ends when the form's own data is loaded
      });
  }, [leadId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="loading">Loading lead...</div>;

  return (
    <div className="form-page">
      <h2>Lead: {lead?.name}</h2>
      <section className="card">
        <h3>Lead Details</h3>
        <table className="detail-table">
          <tbody>
            <tr><th>Status</th><td>{lead?.status}</td></tr>
            <tr><th>Source</th><td>{lead?.source}</td></tr>
            <tr><th>Amount</th><td>{lead?.amount}</td></tr>
            <tr><th>Manager</th><td>{lead?.manager}</td></tr>
          </tbody>
        </table>
      </section>
      <ContactList entityType="lead" entityId={leadId} />
    </div>
  );
}

function LeadForm({ leadId = 1 }) {
  return (
    <SpanProvider name="form.lead" attributes={{ 'lead.id': String(leadId) }}>
      <LeadFormInner leadId={leadId} />
    </SpanProvider>
  );
}

export default LeadForm;
