import React, { useEffect, useState } from 'react';
import { useSpan, tracedFetchJson } from '../telemetry';
import HoldingMain from '../components/HoldingMain';
import ContactList from '../components/ContactList';

/**
 * form.organisation
 * Organisation card. Embeds HoldingMain (component.holding_main) and
 * ContactList (component.contact_list) as reusable sub-components.
 */
function OrganisationForm({ orgId = 1 }) {
  useSpan('form.organisation', { 'organisation.id': String(orgId) });

  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/organisations/${orgId}`)
      .then((data) => setOrg(data))
      .catch(() =>
        setOrg({
          id: orgId,
          name: 'Alpha LLC',
          inn: '7701234567',
          city: 'Moscow',
          holdingId: 1,
        })
      )
      .finally(() => setLoading(false));
  }, [orgId]);

  if (loading) return <div className="loading">Loading organisation…</div>;

  return (
    <div className="form-page">
      <h2>Organisation: {org?.name}</h2>

      <section className="card">
        <h3>Organisation Details</h3>
        <table className="detail-table">
          <tbody>
            <tr><th>INN</th><td>{org?.inn}</td></tr>
            <tr><th>City</th><td>{org?.city}</td></tr>
          </tbody>
        </table>
      </section>

      {/* Holding data embedded in the organisation card */}
      {org?.holdingId && <HoldingMain holdingId={org.holdingId} />}

      <ContactList entityType="organisation" entityId={orgId} />
    </div>
  );
}

export default OrganisationForm;
