import React, { useEffect, useState } from 'react';
import { useSpan, tracedFetchJson } from '../telemetry';

function ContactList({ entityType, entityId }) {
  const { spanCtx, endSpan } = useSpan('component.contact_list', {
    'entity.type': entityType,
    'entity.id': String(entityId),
  });

  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/${entityType}s/${entityId}/contacts`, {}, spanCtx)
      .then((data) => setContacts(data))
      .catch(() => setContacts([]))
      .finally(() => {
        setLoading(false);
        endSpan();
      });
  }, [entityType, entityId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="loading">Loading contacts...</div>;

  return (
    <section className="card">
      <h3>Contacts</h3>
      {contacts.length === 0 ? (
        <p>No contacts found.</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Phone</th>
            </tr>
          </thead>
          <tbody>
            {contacts.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>{c.role}</td>
                <td>{c.phone}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default ContactList;
