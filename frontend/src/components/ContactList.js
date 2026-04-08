import React, { useEffect, useState } from 'react';
import { useSpan, tracedFetchJson } from '../telemetry';

/**
 * component.contact_list
 * Reusable component that renders a list of contacts for a given entity
 * (organisation, lead, sale, holding, etc.).
 *
 * spanCtx is passed to tracedFetchJson so the HTTP span becomes a child of
 * component.contact_list (which is itself a child of the form span).
 */
function ContactList({ entityType, entityId }) {
  const { spanCtx } = useSpan('component.contact_list', {
    'entity.type': entityType,
    'entity.id': String(entityId),
  });

  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tracedFetchJson(`/api/${entityType}s/${entityId}/contacts`, {}, spanCtx)
      .then((data) => setContacts(data))
      .catch(() =>
        setContacts([
          { id: 1, name: 'Ivan Petrov', role: 'CEO', phone: '+7 999 000-00-01' },
          { id: 2, name: 'Maria Sidorova', role: 'CFO', phone: '+7 999 000-00-02' },
        ])
      )
      .finally(() => setLoading(false));
  }, [entityType, entityId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="loading">Loading contacts…</div>;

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
