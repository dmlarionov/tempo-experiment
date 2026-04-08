import React, { useEffect, useState, useContext } from 'react';
import { SpanProvider, tracedFetchJson } from '../telemetry';
import { OtelSpanContext } from '../telemetry/withSpan';
import HoldingMain from '../components/HoldingMain';
import ContactList from '../components/ContactList';

function OrganisationFormInner({ orgId }) {
  const formSpanCtx = useContext(OtelSpanContext);
  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/organisations/${orgId}`, {}, formSpanCtx)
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
  }, [orgId]); // eslint-disable-line react-hooks/exhaustive-deps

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

      {/* component.holding_main — child of form.organisation */}
      {org?.holdingId && <HoldingMain holdingId={org.holdingId} />}

      {/* component.contact_list — child of form.organisation */}
      <ContactList entityType="organisation" entityId={orgId} />
    </div>
  );
}

/**
 * form.organisation
 */
function OrganisationForm({ orgId = 1 }) {
  return (
    <SpanProvider name="form.organisation" attributes={{ 'organisation.id': String(orgId) }}>
      <OrganisationFormInner orgId={orgId} />
    </SpanProvider>
  );
}

export default OrganisationForm;
