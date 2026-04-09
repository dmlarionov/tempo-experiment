import React, { useEffect, useState, useContext } from 'react';
import { context as otelContext } from '@opentelemetry/api';
import { SpanProvider, OtelEndSpanContext } from '../telemetry';
import { OtelSpanContext } from '../telemetry/withSpan';
import HoldingMain from '../components/HoldingMain';
import ContactList from '../components/ContactList';

function OrganisationFormInner({ orgId }) {
  const formSpanCtx = useContext(OtelSpanContext);
  const endFormSpan = useContext(OtelEndSpanContext);
  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    otelContext.with(formSpanCtx, () =>
      fetch(`/api/organisations/${orgId}`)
        .then((r) => r.json())
        .then(setOrg)
        .catch(() => setOrg({ name: 'Unknown', inn: '-', city: '-', holdingId: null }))
        .finally(() => setLoading(false))
    );
  }, [orgId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!loading) endFormSpan();
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="loading">Loading organisation...</div>;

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
      {org?.holdingId && <HoldingMain holdingId={org.holdingId} />}
      <ContactList entityType="organisation" entityId={orgId} />
    </div>
  );
}

function OrganisationForm({ orgId = 1 }) {
  return (
    <SpanProvider name="form.organisation" attributes={{ 'organisation.id': String(orgId) }}>
      <OrganisationFormInner orgId={orgId} />
    </SpanProvider>
  );
}

export default OrganisationForm;
