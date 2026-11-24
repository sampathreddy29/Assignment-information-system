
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
      Locations page
    </div>
  );
}