// const BASE_URL = "http://127.0.0.1:8000";
const BASE_URL = ""
export function getToken() {
  return localStorage.getItem("token");
}

export function saveSession(token, user) {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

export function getSavedUser() {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch (err) {
    return null;
  }
}

export async function api(path, options) {
  const opts = options || {};
  const method = opts.method || "GET";
  const auth = opts.auth !== false;
  const body = opts.body;

  const headers = { "Content-Type": "application/json" };
  if (auth && getToken()) {
    headers.Authorization = "Bearer " + getToken();
  }

  const res = await fetch(BASE_URL + path, {
    method: method,
    headers: headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return null;

  let data = null;
  try {
    data = await res.json();
  } catch (err) {}

  if (!res.ok) {
    if (res.status === 401 && auth) {
      clearSession();
      window.location.reload();
    }

    let message = "Something went wrong";
    if (data && data.detail) {
      if (Array.isArray(data.detail)) {
        message = data.detail
          .map(function (d) {
            return d.loc.slice(1).join(".") + ": " + d.msg;
          })
          .join("; ");
      } else {
        message = data.detail;
      }
    }
    throw new Error(message);
  }

  return data;
}