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
      Movement page
    </div>
  );
}