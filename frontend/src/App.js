import React from 'react';
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import LeadForm from './pages/LeadForm';
import SaleForm from './pages/SaleForm';
import OrganisationForm from './pages/OrganisationForm';
import HoldingForm from './pages/HoldingForm';
import './App.css';

function Nav() {
  return (
    <nav className="sidebar">
      <div className="logo">CRM PoC</div>
      <ul>
        <li><NavLink to="/leads/1">Lead</NavLink></li>
        <li><NavLink to="/sales/1">Sale</NavLink></li>
        <li><NavLink to="/organisations/1">Organisation</NavLink></li>
        <li><NavLink to="/holdings/1">Holding</NavLink></li>
      </ul>
      <div className="otel-badge">
        <span>🔭 OTel instrumented</span>
      </div>
    </nav>
  );
}

function Home() {
  return (
    <div className="form-page">
      <h2>Welcome to CRM OTel PoC</h2>
      <p>
        This application demonstrates frontend OpenTelemetry instrumentation.
        Every form and reusable component generates spans that are exported to
        Grafana Alloy → Tempo, and aggregated into metrics visible in Grafana.
      </p>
      <h3>Span naming convention</h3>
      <table className="detail-table">
        <thead>
          <tr><th>Namespace</th><th>Example span name</th><th>Description</th></tr>
        </thead>
        <tbody>
          <tr><td>form.*</td><td>form.lead</td><td>Top-level CRM form / screen</td></tr>
          <tr><td>form.*</td><td>form.sale</td><td>Sale card</td></tr>
          <tr><td>form.*</td><td>form.organisation</td><td>Organisation card</td></tr>
          <tr><td>form.*</td><td>form.holding</td><td>Holding card</td></tr>
          <tr><td>component.*</td><td>component.holding_main</td><td>Holding main info block</td></tr>
          <tr><td>component.*</td><td>component.holding_clients</td><td>Holding member orgs list</td></tr>
          <tr><td>component.*</td><td>component.contact_list</td><td>Contact list block</td></tr>
        </tbody>
      </table>
      <p>Navigate using the sidebar to open a form and generate traces.</p>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-layout">
        <Nav />
        <main className="content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/leads/:id" element={<LeadForm leadId={1} />} />
            <Route path="/sales/:id" element={<SaleForm saleId={1} />} />
            <Route path="/organisations/:id" element={<OrganisationForm orgId={1} />} />
            <Route path="/holdings/:id" element={<HoldingForm holdingId={1} />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
