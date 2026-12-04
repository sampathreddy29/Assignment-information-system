
import { useEffect, useState } from "react";
import { api } from "./api.js";

function checkCode(value) {
  return /^[A-Za-z0-9-]{2,20}$/.test(value.trim())
    ? ""
    : "Code must be 2-20 characters (letters, numbers, hyphen)";
}

export default function Locations() {
  const [locations, setLocations] = useState([]);
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editCode, setEditCode] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function load() {
    api("/locations")
      .then(function (data) {
        setLocations(data);
      })
      .catch(function (err) {
        setError(err.message);
      });
  }

  useEffect(function () {
    load();
  }, []);

  function handleAdd(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    const problem = checkCode(code);
    if (problem) {
      setError(problem);
      return;
    }

    api("/locations", {
      method: "POST",
      body: { code: code, description: description },
    })
      .then(function () {
        setCode("");
        setDescription("");
        setMessage("Location added.");
        load();
      })
      .catch(function (err) {
        setError(err.message);
      });
  }

  function handleSave(id) {
    setError("");
    setMessage("");

    const problem = checkCode(editCode);
    if (problem) {
      setError(problem);
      return;
    }

    api("/locations/" + id, {
      method: "PUT",
      body: { code: editCode, description: editDescription },
    })
      .then(function () {
        setEditingId(null);
        setMessage("Location updated.");
        load();
      })
      .catch(function (err) {
        setError(err.message);
      });
  }

  function handleDelete(loc) {
    const ok = window.confirm('Delete location "' + loc.code + '"?');
    if (!ok) return;

    setError("");
    setMessage("");

    api("/locations/" + loc.id, { method: "DELETE" })
      .then(function () {
        setMessage("Location deleted.");
        load();
      })
      .catch(function (err) {
        setError(err.message);
      });
  }

  return (
    <div>
      <div className="card">
        <h2 className="card-title">Add a location</h2>
        <form onSubmit={handleAdd} className="form-row">
          <div className="field">
            <label>Code</label>
            <input
              value={code}
              onChange={function (e) {
                setCode(e.target.value);
              }}
              placeholder="A1"
            />
          </div>
          <div className="field grow">
            <label>Description</label>
            <input
              value={description}
              onChange={function (e) {
                setDescription(e.target.value);
              }}
              placeholder="Aisle 1"
            />
          </div>
          <div className="field field-btn">
            <label>&nbsp;</label>
            <button className="btn btn-primary" type="submit">
              Add
            </button>
          </div>
        </form>
      </div>

      {error && <p className="msg msg-error">{error}</p>}
      {message && <p className="msg msg-ok">{message}</p>}

      <div className="card">
        <h2 className="card-title">Locations</h2>
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Code</th>
              <th>Description</th>
              <th className="col-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {locations.length === 0 && (
              <tr>
                <td colSpan="4" className="empty">
                  No locations yet.
                </td>
              </tr>
            )}
            {locations.map(function (l) {
              const editing = editingId === l.id;
              return (
                <tr key={l.id}>
                  <td>{l.id}</td>
                  <td>
                    {editing ? (
                      <input
                        className="input-inline"
                        value={editCode}
                        onChange={function (e) {
                          setEditCode(e.target.value);
                        }}
                      />
                    ) : (
                      l.code
                    )}
                  </td>
                  <td>
                    {editing ? (
                      <input
                        className="input-inline"
                        value={editDescription}
                        onChange={function (e) {
                          setEditDescription(e.target.value);
                        }}
                      />
                    ) : (
                      l.description || <span className="muted">—</span>
                    )}
                  </td>
                  <td className="col-actions">
                    {editing ? (
                      <>
                        <button
                          className="btn btn-small btn-primary"
                          onClick={function () {
                            handleSave(l.id);
                          }}
                        >
                          Save
                        </button>
                        <button
                          className="btn btn-small"
                          onClick={function () {
                            setEditingId(null);
                          }}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className="btn btn-small"
                          onClick={function () {
                            setEditingId(l.id);
                            setEditCode(l.code);
                            setEditDescription(l.description);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-small btn-danger"
                          onClick={function () {
                            handleDelete(l);
                          }}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}