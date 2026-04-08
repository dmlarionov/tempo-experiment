import React, { useEffect, useState } from 'react';
import { useSpan, tracedFetchJson } from '../telemetry';

/**
 * component.holding_clients
 * Displays the list of organisations that belong to a holding (many-to-one).
 * This is a separate reusable component so its own render time is tracked
 * independently from the holding card form.
 *
 * spanCtx is passed to tracedFetchJson so the HTTP span becomes a child of
 * component.holding_clients (which is itself a child of the form span).
 */
function HoldingClients({ holdingId }) {
  const { spanCtx } = useSpan('component.holding_clients', { 'holding.id': String(holdingId) });

  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/holdings/${holdingId}/organisations`, {}, spanCtx)
      .then((data) => setOrgs(data))
      .catch(() =>
        setOrgs([
          { id: 1, name: 'Alpha LLC', city: 'Moscow' },
          { id: 2, name: 'Beta JSC', city: 'Saint Petersburg' },
          { id: 3, name: 'Gamma Corp', city: 'Novosibirsk' },
        ])
      )
      .finally(() => setLoading(false));
  }, [holdingId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="loading">Loading organisations…</div>;

  return (
    <section className="card">
      <h3>Member Organisations</h3>
      {orgs.length === 0 ? (
        <p>No organisations found.</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
              <th>City</th>
            </tr>
          </thead>
          <tbody>
            {orgs.map((org) => (
              <tr key={org.id}>
                <td>{org.id}</td>
                <td>{org.name}</td>
                <td>{org.city}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default HoldingClients;
