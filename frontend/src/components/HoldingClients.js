import React, { useEffect, useState } from 'react';
import { useSpan, tracedFetchJson } from '../telemetry';

function HoldingClients({ holdingId }) {
  const { spanCtx, endSpan } = useSpan('component.holding_clients', { 'holding.id': String(holdingId) });

  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/holdings/${holdingId}/organisations`, {}, spanCtx)
      .then((data) => setOrgs(data))
      .catch(() => setOrgs([]))
      .finally(() => {
        setLoading(false);
        endSpan();
      });
  }, [holdingId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="loading">Loading organisations...</div>;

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
