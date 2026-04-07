import React, { useEffect, useState } from 'react';
import { useSpan, tracedFetchJson } from '../telemetry';
import ContactList from '../components/ContactList';

/**
 * form.lead
 * Lead card / form. Embeds the ContactList reusable component.
 */
function LeadForm({ leadId = 1 }) {
  useSpan('form.lead', { 'lead.id': String(leadId) });

  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/leads/${leadId}`)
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
  }, [leadId]);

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

      {/* Reusable component — tracked as component.contact_list */}
      <ContactList entityType="lead" entityId={leadId} />
    </div>
  );
}

export default LeadForm;
