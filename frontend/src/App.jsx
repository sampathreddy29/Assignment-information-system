import { useState } from "react";
import { clearSession, getSavedUser, getToken } from "./api.js";
import Auth from "./Auth.jsx";
import Locations from "./Locations.jsx";
import Products from "./Products.jsx";

import Movements from "./Movements.jsx";
import Users from "./Users.jsx";

import Report from "./Report.jsx";


const TABS = {
  manager: [
    { key: "products", label: "Products" },
    { key: "locations", label: "Locations" },
    { key: "movements", label: "Stock movements" },
    { key: "users", label: "Users" },
    { key: "report", label: "Report" },
  ],
  staff: [
    { key: "products", label: "Products" },
    { key: "movements", label: "Stock movements" },
  ],
};

export default function App() {
  const [user, setUser] = useState(getToken() ? getSavedUser() : null);
  const [tab, setTab] = useState("products");

  function logout() {
    clearSession();
    setUser(null);
    setTab("products");
  }

  if (!user) {
    return <Auth onLogin={setUser} />;
  }

  const tabs = TABS[user.role] || TABS.staff;

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-left">
          <h1>Warehouse</h1>
        </div>
        <div className="topbar-right">
          <span className="user-name">{user.username}</span>
          <span className={"badge badge-" + user.role}>
            {user.role === "manager" ? "Manager" : "Staff"}
          </span>
          <button className="btn btn-ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <nav className="tabs">
        {tabs.map(function (t) {
          return (
            <button
              key={t.key}
              className={"tab" + (tab === t.key ? " tab-active" : "")}
              onClick={function () {
                setTab(t.key);
              }}
            >
              {t.label}
            </button>
          );
        })}
      </nav>

      <main className="content">
        {tab === "locations" && user.role === "manager" && <Locations />}
        {tab === "products" && <Products user={user} />}
        {tab === "movements" && <Movements />}
        {tab === "users" && user.role === "manager" && <Users user={user} />}
        {tab === "report" && user.role === "manager" && <Report />}


      </main>
    </div>
  );
}
