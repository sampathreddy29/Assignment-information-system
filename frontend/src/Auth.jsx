import { useState } from "react";
import { api, saveSession } from "./api.js";

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  function validate() {
    if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) {
      return "Username must be 3-30 characters (letters, numbers, underscore)";
    }
    if (password.length < 6) {
      return "Password must be at least 6 characters";
    }
    return "";
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setInfo("");

    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }

    setBusy(true);
    try {
      if (mode === "register") {
        await api("/auth/register", {
          method: "POST",
          body: { username: username, password: password },
          auth: false,
        });
        setInfo("Account created. You can log in now.");
        setMode("login");
        setPassword("");
      } else {
        const data = await api("/auth/login", {
          method: "POST",
          body: { username: username, password: password },
          auth: false,
        });
        saveSession(data.access_token, data.user);
        onLogin(data.user);
      }
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  function switchMode() {
    setMode(mode === "login" ? "register" : "login");
    setError("");
    setInfo("");
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Warehouse Management</h1>
        <p className="auth-sub">
          {mode === "login" ? "Sign in to continue" : "Create a new account"}
        </p>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>Username</label>
            <input
              value={username}
              onChange={function (e) {
                setUsername(e.target.value);
              }}
              autoComplete="username"
            />
          </div>

          <div className="field">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={function (e) {
                setPassword(e.target.value);
              }}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </div>

          {error && <p className="msg msg-error">{error}</p>}
          {info && <p className="msg msg-ok">{info}</p>}

          <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
            {busy ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <p className="auth-switch">
          {mode === "login" ? "No account?" : "Already have an account?"}{" "}
          <button className="link" onClick={switchMode} type="button">
            {mode === "login" ? "Register" : "Sign in"}
          </button>
        </p>

        <p className="auth-note">
          The first user to register becomes the Manager. Everyone else becomes staff.
        </p>
      </div>
    </div>
  );
}