import { useEffect, useState } from "react";
import { api } from "./api.js";

const EMPTY = { product_id: "", movement_type: "IN", quantity: "", note: "" };

function formatDate(value) {
  const iso = value.endsWith("Z") ? value : value + "Z";
  return new Date(iso).toLocaleString();
}

export default function Movements() {
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [filterType, setFilterType] = useState("");
  const [filterProduct, setFilterProduct] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function loadProducts() {
    api("/products?sort_by=name&order=asc")
      .then(function (data) {
        setProducts(data);
      })
      .catch(function (err) {
        setError(err.message);
      });
  }

  function loadMovements() {
    const params = new URLSearchParams();
    if (filterType) params.set("movement_type", filterType);
    if (filterProduct) params.set("product_id", filterProduct);

    api("/movements?" + params.toString())
      .then(function (data) {
        setMovements(data);
      })
      .catch(function (err) {
        setError(err.message);
      });
  }

  useEffect(function () {
    loadProducts();
  }, []);

  useEffect(
    function () {
      loadMovements();
    },
    [filterType, filterProduct]
  );

  function validate() {
    if (!form.product_id) return "Please choose a product";
    if (
      form.quantity === "" ||
      !Number.isInteger(Number(form.quantity)) ||
      Number(form.quantity) < 1
    ) {
      return "Quantity must be a whole number, 1 or more";
    }
    return "";
  }

  function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }

    api("/movements", {
      method: "POST",
      body: {
        product_id: Number(form.product_id),
        movement_type: form.movement_type,
        quantity: Number(form.quantity),
        note: form.note,
      },
    })
      .then(function () {
        setMessage(form.movement_type === "IN" ? "Stock received." : "Stock removed.");
        setForm({ product_id: "", movement_type: form.movement_type, quantity: "", note: "" });
        loadProducts();
        loadMovements();
      })
      .catch(function (err) {
        setError(err.message);
      });
  }

  function setField(name) {
    return function (e) {
      const next = Object.assign({}, form);
      next[name] = e.target.value;
      setForm(next);
    };
  }

  return (
    <div>
      <div className="card">
        <h2 className="card-title">Record a stock movement</h2>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="field span-2">
              <label>Product</label>
              <select value={form.product_id} onChange={setField("product_id")}>
                <option value="">— choose —</option>
                {products.map(function (p) {
                  return (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name} (in stock: {p.quantity})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="field">
              <label>Type</label>
              <select value={form.movement_type} onChange={setField("movement_type")}>
                <option value="IN">IN — receive</option>
                <option value="OUT">OUT — ship / remove</option>
              </select>
            </div>

            <div className="field">
              <label>Quantity</label>
              <input
                type="number"
                step="1"
                min="1"
                value={form.quantity}
                onChange={setField("quantity")}
              />
            </div>

            <div className="field span-2">
              <label>Note (optional)</label>
              <input
                value={form.note}
                maxLength={200}
                onChange={setField("note")}
                placeholder="e.g. delivery from supplier"
              />
            </div>
          </div>

          <div className="form-actions">
            <button className="btn btn-primary" type="submit">
              Record movement
            </button>
          </div>
        </form>
      </div>

      {error && <p className="msg msg-error">{error}</p>}
      {message && <p className="msg msg-ok">{message}</p>}

      <div className="card">
        <div className="toolbar">
          <div className="field">
            <label>Filter by type</label>
            <select
              value={filterType}
              onChange={function (e) {
                setFilterType(e.target.value);
              }}
            >
              <option value="">All</option>
              <option value="IN">IN</option>
              <option value="OUT">OUT</option>
            </select>
          </div>
          <div className="field">
            <label>Filter by product</label>
            <select
              value={filterProduct}
              onChange={function (e) {
                setFilterProduct(e.target.value);
              }}
            >
              <option value="">All</option>
              {products.map(function (p) {
                return (
                  <option key={p.id} value={p.id}>
                    {p.sku}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        <table className="table">
          <thead>
            <tr>
              <th>When</th>
              <th>SKU</th>
              <th>Product</th>
              <th>Type</th>
              <th>Qty</th>
              <th>By</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {movements.length === 0 && (
              <tr>
                <td colSpan="7" className="empty">
                  No movements found.
                </td>
              </tr>
            )}
            {movements.map(function (m) {
              return (
                <tr key={m.id}>
                  <td className="nowrap">{formatDate(m.created_at)}</td>
                  <td className="mono">{m.product_sku}</td>
                  <td>{m.product_name}</td>
                  <td>
                    <span className={"pill pill-" + m.movement_type}>{m.movement_type}</span>
                  </td>
                  <td>{m.quantity}</td>
                  <td>{m.username}</td>
                  <td>{m.note || <span className="muted">—</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <p className="hint-small">Showing the most recent 200 movements.</p>
      </div>
    </div>
  );
}