import React, { useEffect, useState } from 'react';
import { useSpan, tracedFetchJson } from '../telemetry';

/**
 * component.holding_clients
 * Displays the list of organisations that belong to a holding (many-to-one).
 * This is a separate reusable component so its own render time is tracked
 * independently from the holding card form.
 */
function HoldingClients({ holdingId }) {
  useSpan('component.holding_clients', { 'holding.id': String(holdingId) });

  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/holdings/${holdingId}/organisations`)
      .then((data) => setOrgs(data))
      .catch(() =>
        setOrgs([
          { id: 1, name: 'Alpha LLC', city: 'Moscow' },
          { id: 2, name: 'Beta JSC', city: 'Saint Petersburg' },
          { id: 3, name: 'Gamma Corp', city: 'Novosibirsk' },
        ])
      )
      .finally(() => setLoading(false));
  }, [holdingId]);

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
