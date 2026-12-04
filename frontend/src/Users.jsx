
import { useEffect, useState } from "react";
import { api } from "./api.js";

export default function Users({ user }) {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function load() {
    api("/users")
      .then(function (data) {
        setUsers(data);
      })
      .catch(function (err) {
        setError(err.message);
      });
  }

  useEffect(function () {
    load();
  }, []);

  function changeRole(u, role) {
    setError("");
    setMessage("");

    api("/users/" + u.id + "/role", { method: "PUT", body: { role: role } })
      .then(function () {
        const label = role === "manager" ? "a Manager" : "Warehouse staff";
        setMessage(u.username + " is now " + label + ".");
        load();
      })
      .catch(function (err) {
        setError(err.message);
      });
  }

  return (
    <div>
      <div className="card">
        <h2 className="card-title">Users</h2>

        {error && <p className="msg msg-error">{error}</p>}
        {message && <p className="msg msg-ok">{message}</p>}

        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Username</th>
              <th>Role</th>
            </tr>
          </thead>
          <tbody>
            {users.map(function (u) {
              const isMe = u.id === user.id;
              return (
                <tr key={u.id}>
                  <td>{u.id}</td>
                  <td>
                    {u.username}
                    {isMe ? <span className="muted"> (you)</span> : null}
                  </td>
                  <td>
                    <select
                      value={u.role}
                      disabled={isMe}
                      onChange={function (e) {
                        changeRole(u, e.target.value);
                      }}
                    >
                      <option value="manager">Manager</option>
                      <option value="staff">Warehouse staff</option>
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <p className="hint-small">You cannot change your own role.</p>
      </div>
    </div>
  );
}