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


const EMPTY = {
  sku: "",
  name: "",
  unit_price: "",
  quantity: "",
  reorder_level: "10",
  location_id: "",
};


export default function Products({ user }) {
  const isManager = user.role === "manager";
  const [products, setProducts] = useState([]);
  const [locations, setLocations] = useState([]);
  const [error, setError] = useState("");


  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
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




const [q, setQ] = useState("");
const [filterLoc, setFilterLoc] = useState("");
const [lowOnly, setLowOnly] = useState(false);
const [sortBy, setSortBy] = useState("name");
const [order, setOrder] = useState("asc");


function loadProducts() {
  const params = new URLSearchParams();
  params.set("sort_by", sortBy);
  params.set("order", order);
  if (q.trim()) params.set("q", q.trim());
  if (filterLoc) params.set("location_id", filterLoc);
  if (lowOnly) params.set("low_only", "true");

  api("/products?" + params.toString())
    .then(function (data) { setProducts(data); })
    .catch(function (err) { setError(err.message); });
}


useEffect(function () { loadProducts(); }, [q, filterLoc, lowOnly, sortBy, order]);

function toggleSort(column) {
  if (sortBy === column) setOrder(order === "asc" ? "desc" : "asc");
  else { setSortBy(column); setOrder("asc"); }
}



  function setField(name) {
    return function (e) {
    const next = Object.assign({}, form);
    next[name] = e.target.value;
    setForm(next);
  };
}

  function validate() {
  if (!/^[A-Za-z0-9-]{3,20}$/.test(form.sku.trim()))
    return "SKU must be 3-20 characters";
  if (!form.name.trim()) return "Name is required";
  if (form.unit_price === "" || Number(form.unit_price) < 0)
    return "Price must be 0 or more";
  if (!editingId) {
    if (
      form.quantity === "" ||
      !Number.isInteger(Number(form.quantity)) ||
      Number(form.quantity) < 0
    )
      return "Quantity must be a whole number";
  }
  if (!form.location_id) return "Please pick a location";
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

  const payload = {
    sku: form.sku,
    name: form.name,
    unit_price: Number(form.unit_price),
    reorder_level: Number(form.reorder_level),
    location_id: Number(form.location_id),
  };

  let request;
  if (editingId) {
    request = api("/products/" + editingId, { method: "PUT", body: payload });
  } else {
    payload.quantity = Number(form.quantity);
    request = api("/products", { method: "POST", body: payload });
  }

  request
    .then(function () {
      setMessage(editingId ? "Product updated." : "Product added.");
      setForm(EMPTY);
      setEditingId(null);
      loadProducts();
    })
    .catch(function (err) {
      setError(err.message);
    });
}

  function startEdit(p) {
  setEditingId(p.id);
  setForm({
    sku: p.sku,
    name: p.name,
    unit_price: String(p.unit_price),
    quantity: String(p.quantity),
    reorder_level: String(p.reorder_level),
    location_id: String(p.location_id),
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


    {isManager && (
    <div className="card">
        <h2 className="card-title">
        {editingId ? "Edit product #" + editingId : "Add a product"}
        </h2>
        <form onSubmit={handleSubmit}>
        <div className="form-grid">
            <div className="field">
            <label>SKU</label>
            <input value={form.sku} onChange={setField("sku")} />
            </div>
            <div className="field">
            <label>Name</label>
            <input value={form.name} onChange={setField("name")} />
            </div>
            <div className="field">
            <label>Unit price (€)</label>
            <input
                type="number" step="0.01" min="0"
                value={form.unit_price} onChange={setField("unit_price")}
            />
            </div>
            <div className="field">
            <label>Quantity</label>
            <input
                type="number" step="1" min="0"
                value={form.quantity}
                onChange={setField("quantity")}
                disabled={Boolean(editingId)}
            />
            </div>
            <div className="field">
            <label>Reorder level</label>
            <input
                type="number" step="1" min="0"
                value={form.reorder_level} onChange={setField("reorder_level")}
            />
            </div>
            <div className="field">
            <label>Location</label>
            <select value={form.location_id} onChange={setField("location_id")}>
                <option value="">— choose —</option>
                {locations.map(function (l) {
                return <option key={l.id} value={l.id}>{l.code}</option>;
                })}
            </select>
            </div>
        </div>
        <div className="form-actions">
            <button className="btn btn-primary" type="submit">
            {editingId ? "Save changes" : "Add product"}
            </button>
            {editingId && (
            <button
                type="button"
                className="btn"
                onClick={function () {
                setEditingId(null);
                setForm(EMPTY);
                }}
            >
                Cancel
            </button>
            )}
        </div>
        </form>
    </div>
    )}

    {message && <p className="msg msg-ok">{message}</p>}





<div className="toolbar">
  <div className="field">
    <label>Search</label>
    <input placeholder="name or SKU" value={q} onChange={function (e) { setQ(e.target.value); }} />
  </div>
  <div className="field">
    <label>Location</label>
    <select value={filterLoc} onChange={function (e) { setFilterLoc(e.target.value); }}>
      <option value="">All</option>
      {locations.map(function (l) {
        return <option key={l.id} value={l.id}>{l.code}</option>;
      })}
    </select>
  </div>
  <div className="field field-check">
    <label>
      <input type="checkbox" checked={lowOnly} onChange={function (e) { setLowOnly(e.target.checked); }} />{" "}
      Low stock only
    </label>
  </div>
</div>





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
                  {isManager && (
                    <td className="col-actions">
                        <button className="btn btn-small" onClick={function () { startEdit(p); }}>Edit</button>
                        <button
                        className="btn btn-small btn-danger"
                        onClick={function () {
                            if (!window.confirm('Delete "' + p.name + '"?')) return;
                            api("/products/" + p.id, { method: "DELETE" })
                            .then(function () { loadProducts(); })
                            .catch(function (err) { setError(err.message); });
                        }}
                        >Delete</button>
                    </td>
                    )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}