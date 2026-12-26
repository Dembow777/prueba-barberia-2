// Sincroniza la app con /api/db. Se carga después de app.js y tienda.js
const SHARED = ["services", "barbers", "card", "schedule", "settings", "barberOff", "appointments", "clients", "drinks", "sales"];
let version = -1, pending = 0, queue = Promise.resolve(), known = new Map();
let token = localStorage.getItem("ef_token");
if (!token) localStorage.setItem("ef_token", token = crypto.randomUUID() + crypto.randomUUID().slice(0, 8));
const adminKey = () => sessionStorage.getItem("ef_key");

async function api(method, body, key = adminKey()) {
  const headers = { "Content-Type": "application/json", "x-token": token };
  if (key) headers["x-admin-key"] = encodeURIComponent(key);
  const r = await fetch("/api/db?uid=" + (curUser()?.id || 0), { method, headers, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({ error: "No se encontró el servidor." }));
  if (!r.ok) throw Object.assign(new Error(j.error), { status: r.status });
  return j;
}
const snapshot = () => Object.fromEntries(SHARED.map((k) => [k, db[k]]));
const cache = () => localStorage.setItem("elfilo_db", JSON.stringify(db));

function apply({ v, data }) {
  version = v;
  if (!data) return;
  const hidden = JSON.parse(localStorage.getItem("ef_hidden") || "[]");
  Object.assign(db, data);
  db.appointments.forEach((a) => { if (hidden.includes(a.id)) a.hidden = true; });
  known = new Map(db.appointments.map((a) => [a.id, a.status]));
  cache();
  renderAll();
}
async function pull(force) {
  if (pending) return;
  try {
    const res = await api("GET");
    if (!pending && (force || res.v !== version)) apply(res);
  } catch (e) {
    if (force) toast(e.message);
  }
}
function send(job) {
  pending++;
  queue = queue.then(job).then(() => { pending--; }, (e) => {
    pending--;
    toast(e.message);
    return pull(true);
  });
}
save = function () {
  const hidden = db.appointments.filter((a) => a.hidden).map((a) => a.id);
  localStorage.setItem("ef_hidden", JSON.stringify(hidden));
  cache();
  renderAll();
  if (isAdmin() && adminKey()) {
    send(async () => { version = (await api("PUT", { data: snapshot(), v: version })).v; });
    return;
  }
  db.appointments.forEach((a) => {
    let body;
    if (!known.has(a.id)) {
      const c = clientById(a.clientId);
      body = { action: "book", serviceId: a.serviceId, barberId: a.barberId, date: a.date, time: a.time, name: c.name, phone: c.phone };
    } else if (a.status === "Cancelado" && known.get(a.id) !== "Cancelado") body = { action: "cancel", id: a.id };
    if (!body) return;
    known.set(a.id, a.status);
    send(async () => { await api("POST", body, null); setTimeout(() => pull(true)); });
  });
};

unlockAdmin = function () {
  if (adminKey()) return Promise.resolve(true);
  openModal('<h2>Acceso de administración</h2><p>Ingresá la clave de la barbería.</p><form id="pinForm"><div class="form-field"><label for="pin">Clave</label><input id="pin" type="password" required autocomplete="current-password"></div><button class="primary-btn modal-submit">Ingresar</button></form>');
  return new Promise((resolve) => {
    $("#pinForm").onsubmit = async (e) => {
      e.preventDefault();
      const key = $("#pin").value;
      try {
        const res = await api("GET", null, key);
        sessionStorage.setItem("ef_key", key);
        sessionStorage.setItem("ef_admin", "1");
        closeModal();
        if (res.data) apply(res);
        else {
          // Primera vez: sube los datos de este dispositivo
          version = res.v;
          db.drinks = db.drinks || [];
          db.sales = db.sales || [];
          send(async () => { version = (await api("PUT", { data: snapshot(), v: version })).v; });
        }
        resolve(true);
      } catch (err) {
        toast(err.message);
      }
    };
  });
};
$("#exitAdmin").addEventListener("click", () => {
  sessionStorage.removeItem("ef_key");
  setTimeout(() => pull(true));
});
if (location.hash === "#admin") switchMode(false);
else pull(true);
setInterval(() => { if (!document.hidden) pull(); }, 15000);
