// Report.jsx


import { useEffect, useState } from "react";
import { api } from "./api.js";

export default function Report() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  function load() {
    setError("");
    api("/reports/summary")
      .then(function (data) {
        setReport(data);
      })
      .catch(function (err) {
        setError(err.message);
      });
  }

  useEffect(function () {
    load();
  }, []);

  if (error) return <p className="msg msg-error">{error}</p>;
  if (!report) return <p className="muted">Loading report...</p>;

  const stats = [
    { label: "Products", value: report.total_products },
    { label: "Units in stock", value: report.total_units },
    { label: "Inventory value", value: "€" + report.inventory_value.toFixed(2) },
    { label: "Out of stock", value: report.out_of_stock },
    { label: "Units received", value: report.units_in },
    { label: "Units shipped", value: report.units_out },
  ];

  return (
    <div>
      <div className="card">
        <div className="card-head">
          <h2 className="card-title">Warehouse summary</h2>
          <button className="btn btn-small" onClick={load}>
            Refresh
          </button>
        </div>

        <div className="stat-grid">
          {stats.map(function (s) {
            return (
              <div className="stat" key={s.label}>
                <div className="stat-label">{s.label}</div>
                <div className="stat-value">{s.value}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">By location</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Location</th>
              <th>Products</th>
              <th>Units</th>
              <th>Value (€)</th>
            </tr>
          </thead>
          <tbody>
            {report.by_location.length === 0 && (
              <tr>
                <td colSpan="4" className="empty">
                  No locations yet.
                </td>
              </tr>
            )}
            {report.by_location.map(function (r) {
              return (
                <tr key={r.location}>
                  <td>{r.location}</td>
                  <td>{r.products}</td>
                  <td>{r.units}</td>
                  <td>{r.value.toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2 className="card-title">Needs reordering</h2>
        <table className="table">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Name</th>
              <th>Location</th>
              <th>Quantity</th>
              <th>Reorder at</th>
            </tr>
          </thead>
          <tbody>
            {report.low_stock.length === 0 && (
              <tr>
                <td colSpan="5" className="empty">
                  Nothing needs reordering.
                </td>
              </tr>
            )}
            {report.low_stock.map(function (p) {
              return (
                <tr key={p.id} className="row-low">
                  <td className="mono">{p.sku}</td>
                  <td>{p.name}</td>
                  <td>{p.location}</td>
                  <td>{p.quantity}</td>
                  <td>{p.reorder_level}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}