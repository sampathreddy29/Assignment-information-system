import { useEffect, useState } from "react";
import { api } from "./api.js";

const COLUMNS = [
  { key: "sku", label: "SKU" },
  { key: "name", label: "Name" },
  { key: "location", label: "Location" },
  { key: "unit_price", label: "Price (€)" },
  { key: "quantity", label: "Qty" },
  { key: "reorder_level", label: "Reorder at" },
];

export default function Products({ user }) {
  const isManager = user.role === "manager";
  const [products, setProducts] = useState([]);
  const [locations, setLocations] = useState([]);
  const [error, setError] = useState("");

  function loadProducts() {
    api("/products?sort_by=name&order=asc")
      .then(function (data) {
        setProducts(data);
      })
      .catch(function (err) {
        setError(err.message);
      });
  }

  useEffect(function () {
    api("/locations")
      .then(function (data) {
        setLocations(data);
      })
      .catch(function (err) {
        setError(err.message);
      });
  }, []);

  useEffect(function () {
    loadProducts();
  }, []);

  return (
    <div>
      {error && <p className="msg msg-error">{error}</p>}
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              {COLUMNS.map(function (c) {
                return <th key={c.key}>{c.label}</th>;
              })}
              {isManager && <th className="col-actions">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {products.map(function (p) {
              const low = p.quantity <= p.reorder_level;
              return (
                <tr key={p.id} className={low ? "row-low" : ""}>
                  <td className="mono">{p.sku}</td>
                  <td>{p.name}</td>
                  <td>{p.location_code}</td>
                  <td>{p.unit_price.toFixed(2)}</td>
                  <td>{p.quantity}</td>
                  <td>{p.reorder_level}</td>
                  {isManager && <td className="col-actions"></td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}