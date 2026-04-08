import React, { useEffect, useState, useContext } from 'react';
import { SpanProvider, tracedFetchJson } from '../telemetry';
import { OtelSpanContext } from '../telemetry/withSpan';
import ContactList from '../components/ContactList';

/**
 * LeadFormInner runs INSIDE the SpanProvider so useContext(OtelSpanContext)
 * returns the form.lead span's context. This lets the form's own fetch call
 * become a child of the form span.
 */
function LeadFormInner({ leadId }) {
  const formSpanCtx = useContext(OtelSpanContext);
  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/leads/${leadId}`, {}, formSpanCtx)
      .then((data) => setLead(data))
      .catch(() =>
        setLead({
          id: leadId,
          name: 'Alexey Ivanov',
          status: 'New',
          source: 'Website',
          amount: '₽ 250 000',
          manager: 'Olga Kuznetsova',
        })
      )
      .finally(() => setLoading(false));
  }, [leadId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="loading">Loading lead…</div>;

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

      {/* component.contact_list span will be a child of form.lead */}
      <ContactList entityType="lead" entityId={leadId} />
    </div>
  );
}

/**
 * form.lead
 * SpanProvider creates the form.lead root span and publishes its context via
 * OtelSpanContext so that LeadFormInner and all child components attach to it.
 */
function LeadForm({ leadId = 1 }) {
  return (
    <SpanProvider name="form.lead" attributes={{ 'lead.id': String(leadId) }}>
      <LeadFormInner leadId={leadId} />
    </SpanProvider>
  );
}

export default LeadForm;
