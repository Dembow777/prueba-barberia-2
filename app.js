const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const money = (n) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(Number(n) || 0);
const ymd = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const todayISO = () => ymd(/* @__PURE__ */ new Date());
const plusDays = (n) => {
  const d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const safe = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const seed = {
  services: [
    { id: 1, name: "Corte clásico", description: "Corte tradicional a tijera o máquina.", price: 7e3, duration: 30, active: true },
    { id: 2, name: "Fade / Degradado", description: "Degradado prolijo y personalizado.", price: 8500, duration: 40, active: true },
    { id: 3, name: "Corte + barba", description: "Corte completo y perfilado de barba.", price: 11e3, duration: 50, active: true },
    { id: 4, name: "Perfilado de barba", description: "Diseño y cuidado de barba.", price: 5e3, duration: 20, active: true }
  ],
  clients: [],
  appointments: [],
  goal: 5,
  reward: "Corte con descuento",
  settings: { name: "Barbería Urbana", phone: "", instagram: "", address: "" }
};
let db;
try {
  db = JSON.parse(localStorage.getItem("elfilo_db")) || seed;
} catch {
  db = seed;
}
db.card = db.card || { title: "Club Barbería Urbana", goal: 10, r1: "Corte gratis", r2: "Perfilado de barba gratis", color: "#e3262e" };
db.schedule = db.schedule || { open: "10:00", close: "22:00", step: 30, closedDays: [0], closedDates: [] };
if (db.card.title === "Club El Filo") db.card.title = "Club Barbería Urbana";
if (db.settings && db.settings.name === "El Filo Barber") db.settings.name = "Barbería Urbana";
db.barbers = db.barbers || [{ id: 1, name: "Carlos Godoy" }, { id: 2, name: "Fer Escobar" }, { id: 3, name: "Valentín Gil" }];
db.barberOff = db.barberOff || [];
// Horario cortado: actualiza también los datos ya guardados
if (!db.schedule.open2) Object.assign(db.schedule, { open: "09:00", close: "13:00", open2: "16:30", close2: "21:00" });
function offsFor(date, bid) {
  const day = new Date(date + "T12:00:00").getDay();
  return db.barberOff.filter((o) => o.barberId === bid && (o.date ? o.date === date : o.day === day));
}
function save() {
  localStorage.setItem("elfilo_db", JSON.stringify(db));
  renderAll();
}
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2600);
}
function clientById(id) {
  return db.clients.find((c) => c.id === id);
}
function serviceById(id) {
  return db.services.find((s) => s.id === id);
}
function fmtDate(d) {
  if (!d) return "—";
  return (/* @__PURE__ */ new Date(d + "T12:00:00")).toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" });
}
function initials(name) {
  return (name || "?").split(" ").slice(0, 2).map((x) => x[0]).join("").toUpperCase();
}
function openModal(html) {
  $("#modalContent").innerHTML = html;
  $("#modalBackdrop").classList.add("open");
}
function closeModal() {
  $("#modalBackdrop").classList.remove("open");
}
function nav(view) {
  $$(".view").forEach((v) => v.classList.remove("active"));
  $("#" + view + "View").classList.add("active");
  $$(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  $("#pageTitle").textContent = { dashboard: "Resumen", appointments: "Turnos", clients: "Clientes", services: "Servicios", store: "Tienda", finance: "Finanzas", loyalty: "Fidelización", settings: "Configuración" }[view] || "Resumen";
  $("#sidebar").classList.remove("open");
}
function addClientRecord(name, phone, userId) {
  let c = db.clients.find((x) => userId ? x.userId === userId : x.phone === phone);
  if (!c) {
    c = { id: Date.now() + Math.random(), userId, name, phone, stamps: 0, visits: 0, spent: 0, created: todayISO() };
    db.clients.push(c);
  }
  return c;
}
function statusClass(s) {
  return "status-" + s.toLowerCase().replaceAll(" ", "-");
}
function renderDashboard() {
  const today = db.appointments.filter((a) => a.date === todayISO() && !["Cancelado", "Rechazado"].includes(a.status));
  const income = db.appointments.filter((a) => a.status === "Finalizado" && a.date === todayISO()).reduce((n, a) => n + Number(a.price), 0);
  $("#statToday").textContent = today.length;
  $("#statMonth").textContent = money(income);
  $("#statClients").textContent = db.clients.length;
  $("#statPending").textContent = db.appointments.filter((a) => a.status === "Pendiente").length;
  $("#todayText").textContent = (/* @__PURE__ */ new Date()).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
  $("#activeServices").textContent = db.services.filter((s) => s.active).length;
  $("#totalStamps").textContent = db.clients.reduce((n, c) => n + c.stamps, 0);
  const list = db.appointments.filter((a) => !["Cancelado", "Rechazado"].includes(a.status)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 5);
  $("#dashboardAppointments").innerHTML = list.length ? list.map((a) => {
    const c = clientById(a.clientId);
    return `<div class="appointment-row"><div class="time-box">${safe(a.time)}</div><div><b>${safe(c?.name || a.name || "Cliente")}</b><small>${safe(serviceById(a.serviceId)?.name || a.serviceName)} · ${safe(barberName(a))} · ${fmtDate(a.date)}</small></div><span class="status ${statusClass(a.status)}">${safe(a.status)}</span></div>`;
  }).join("") : '<div class="empty-state">Todavía no hay turnos. Agendá el primero.</div>';
}
function renderAppointments() {
  const q = ($("#appointmentSearch")?.value || "").toLowerCase(), f = $("#appointmentFilter")?.value || "all", date = $("#appointmentDate")?.value || "";
  const rows = db.appointments.filter((a) => {
    const c = clientById(a.clientId);
    return (!q || `${c?.name || a.name} ${serviceById(a.serviceId)?.name || a.serviceName}`.toLowerCase().includes(q)) && (f === "all" || a.status === f) && (!date || a.date === date) && (!$("#appointmentBarber").value || a.barberId === Number($("#appointmentBarber").value));
  }).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const barber = barberById(Number($("#appointmentBarber").value));
  const day = date || todayISO();
  const done = barber ? db.appointments.filter((a) => a.barberId === barber.id && a.date === day && a.status === "Finalizado") : [];
  $("#barberTotal").hidden = !barber;
  $("#barberTotal").innerHTML = barber ? `${safe(barber.name)} ${day === todayISO() ? "hoy" : "el " + fmtDate(day)} hizo <b>${money(done.reduce((n, a) => n + Number(a.price), 0))}</b> <small>(${done.length} ${done.length === 1 ? "turno finalizado" : "turnos finalizados"})</small>` : "";
  $("#appointmentsTable").innerHTML = rows.length ? rows.map((a) => {
    const c = clientById(a.clientId);
    return `<tr><td><b>${safe(c?.name || a.name || "Cliente")}</b><br><small>${safe(c?.phone || a.phone || "")}</small></td><td>${safe(serviceById(a.serviceId)?.name || a.serviceName)}<br><small>${safe(barberName(a))}</small></td><td>${fmtDate(a.date)} · ${safe(a.time)}</td><td>${money(a.price)}</td><td><span class="status ${statusClass(a.status)}">${safe(a.status)}</span></td><td><div class="table-actions">${a.status === "Pendiente" ? `<button class="small-btn" data-action="confirm" data-id="${a.id}">Confirmar</button><button class="small-btn" data-action="reject" data-id="${a.id}">Rechazar</button>` : ""}<button class="small-btn" data-action="status" data-id="${a.id}">Estado</button><button class="small-btn" data-action="deleteAppointment" data-id="${a.id}">×</button></div></td></tr>`;
  }).join("") : '<tr><td colspan="6" class="empty-state">No hay turnos para mostrar.</td></tr>';
}
function renderClients() {
  const q = ($("#clientSearch")?.value || "").toLowerCase();
  const arr = db.clients.filter((c) => `${c.name} ${c.phone}`.toLowerCase().includes(q));
  $("#clientsGrid").innerHTML = arr.length ? arr.map((c) => `<article class="client-card"><div class="client-head"><div class="client-avatar">${safe(initials(c.name))}</div><div><h3>${safe(c.name)}</h3><small>${safe(c.phone)}</small></div></div><div class="muted">Cliente desde ${fmtDate(c.created)}</div><div class="client-meta"><span>${c.visits} visitas</span><span>${c.stamps} sellos</span><b>${money(c.spent)}</b></div><div class="service-actions"><button class="small-btn" data-action="clientHistory" data-id="${c.id}">Ver historial</button><button class="small-btn" data-action="editClient" data-id="${c.id}">Editar</button></div></article>`).join("") : '<div class="empty-state">Todavía no hay clientes registrados.</div>';
}
function serviceCard(s, customer = false) {
  return `<article class="service-card"><p class="eyebrow red">${s.active ? "DISPONIBLE" : "INACTIVO"}</p><h3>${safe(s.name)}</h3><small>${safe(s.description || "Servicio de barbería")}</small><div class="service-price">${money(s.price)}</div><div class="service-duration">◷ ${s.duration} minutos</div>${customer ? "" : `<div class="service-actions"><button class="small-btn" data-action="editService" data-id="${s.id}">Editar</button><button class="small-btn" data-action="toggleService" data-id="${s.id}">${s.active ? "Desactivar" : "Activar"}</button></div>`}</article>`;
}
function renderServices() {
  $("#servicesGrid").innerHTML = db.services.length ? db.services.map((s) => serviceCard(s)).join("") : '<div class="empty-state">No hay servicios cargados.</div>';
  $("#customerServices").innerHTML = db.services.filter((s) => s.active).map((s) => serviceCard(s, true)).join("");
}
function renderFinance() {
  const completed = db.appointments.filter((a) => a.status === "Finalizado"), month = todayISO().slice(0, 7), m = completed.filter((a) => a.date.startsWith(month));
  $("#financeTotal").textContent = money(completed.reduce((n, a) => n + Number(a.price), 0));
  $("#financeMonth").textContent = money(m.reduce((n, a) => n + Number(a.price), 0));
  $("#financeCompleted").textContent = completed.length;
  $("#financeTable").innerHTML = completed.length ? completed.sort((a, b) => b.date.localeCompare(a.date)).map((a) => `<tr><td>${fmtDate(a.date)}</td><td>${safe(clientById(a.clientId)?.name || a.name || "Cliente")}</td><td>${safe(serviceById(a.serviceId)?.name || a.serviceName)}</td><td>${safe(a.payment || "Sin registrar")}</td><td><b>${money(a.price)}</b></td></tr>`).join("") : '<tr><td colspan="5" class="empty-state">Los turnos finalizados aparecerán acá.</td></tr>';
}
function renderLoyalty() {
  const k = db.card, g = k.goal;
  document.documentElement.style.setProperty("--card", k.color);
  $("#stampGoalText").textContent = g + " visitas";
  $("#stampPreview").innerHTML = Array.from({ length: Math.min(g, 10) }, (_, i) => `<span class="${i < 3 ? "filled" : ""}">✦</span>`).join("");
  $("#loyaltyList").innerHTML = db.clients.length ? db.clients.map((c) => {
    const ok = c.stamps >= g;
    return `<div class="loyalty-row"><div><b>${safe(c.name)}</b><small>${c.stamps} sellos · ${ok ? "Puede canjear: " + safe(k.r1) + " o " + safe(k.r2) : "Faltan " + (g - c.stamps)}</small></div><div class="progress"><span style="width:${Math.min(100, c.stamps / g * 100)}%"></span></div><div class="table-actions"><button class="small-btn" data-action="stampMinus" data-id="${c.id}" aria-label="Quitar sello">−</button><button class="small-btn" data-action="stampPlus" data-id="${c.id}" aria-label="Sumar sello">+</button>${ok ? `<button class="small-btn" data-action="redeem" data-id="${c.id}">Canjear</button>` : ""}</div></div>`;
  }).join("") : '<div class="empty-state">Los clientes aparecerán cuando reserven o los registres.</div>';
  const me = db.clients.find((c) => curUser() && c.userId === curUser().id), n = me?.stamps || 0;
  $("#customerStampCount").textContent = `${n} / ${g}`;
  $("#customerStampCount").nextElementSibling.textContent = k.title.toUpperCase();
  $("#customerStampDots").innerHTML = Array.from({ length: Math.min(g, 15) }, (_, i) => `<span class="${i < n ? "filled" : ""}"></span>`).join("");
  $("#customerRewards").innerHTML = `Al llegar a ${g} sellos elegís un premio:<br>• ${safe(k.r1)}<br>• ${safe(k.r2)}${me ? "" : "<br><small>Reservá un turno para empezar a sumar.</small>"}`;
}
function renderSettings() {
  $("#businessName").value = db.settings.name || "Barbería Urbana";
  $("#businessPhone").value = db.settings.phone || "";
  $("#businessInstagram").value = db.settings.instagram || "";
  $("#businessAddress").value = db.settings.address || "";
  const s = db.schedule;
  $("#schOpen").value = s.open;
  $("#schClose").value = s.close;
  $("#schOpen2").value = s.open2;
  $("#schClose2").value = s.close2;
  $("#schStep").value = s.step;
  $("#schDays").innerHTML = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((d, i) => `<label class="chip"><input type="checkbox" value="${i}" ${s.closedDays.includes(i) ? "" : "checked"}>${d}</label>`).join("");
  $("#closedDates").innerHTML = [...s.closedDates].sort().map((d) => `<span class="chip">${fmtDate(d)}<button type="button" data-del-date="${d}" aria-label="Quitar">×</button></span>`).join("") || '<small class="muted">Sin días puntuales cerrados.</small>';
}
function renderOffs() {
  const sel = $("#offBarber"), cur = sel.value;
  sel.innerHTML = barberOptions();
  if (cur) sel.value = cur;
  const days = ["domingos", "lunes", "martes", "miércoles", "jueves", "viernes", "sábados"];
  const list = db.barberOff.filter((o) => !o.date || o.date >= todayISO());
  $("#offList").innerHTML = list.map((o) => `<span class="chip">${safe(barberName(o))}: ${o.date ? fmtDate(o.date) : "todos los " + days[o.day]}, ${o.from === "00:00" && o.to === "23:59" ? "todo el día" : safe(o.from) + " a " + safe(o.to)}<button type="button" data-del-off="${o.id}" aria-label="Quitar">×</button></span>`).join("") || '<small class="muted">Sin ausencias cargadas.</small>';
}
const isAdmin = () => sessionStorage.getItem("ef_admin") === "1";
function renderAll() {
  renderBarbers();
  renderServices();
  renderLoyalty();
  renderMine();
  if (isAdmin()) {
    renderDashboard();
    renderAppointments();
    renderClients();
    renderFinance();
    if (typeof renderStore === "function") renderStore();
    renderSettings();
    renderOffs();
  } else ["#dashboardAppointments", "#appointmentsTable", "#clientsGrid", "#financeTable", "#drinksGrid", "#salesTable", "#loyaltyList", "#servicesGrid"].forEach((x) => $(x).replaceChildren());
}
function serviceOptions() {
  return db.services.filter((s) => s.active).map((s) => `<option value="${s.id}">${safe(s.name)} — ${money(s.price)}</option>`).join("");
}
function appointmentForm(pre, pbar) {
  const admin = !document.body.classList.contains("customer-mode");
  openModal(`<h2>Agendar un turno</h2><p>Solo se muestran los horarios libres.</p><form id="appointmentForm"><div class="form-field"><label for="fName">Nombre y apellido</label><input id="fName" name="name" required maxlength="60" autocomplete="name"></div><div class="form-field"><label for="fPhone">Teléfono / WhatsApp</label><input id="fPhone" name="phone" required inputmode="tel" pattern="[0-9+ ()\\-]{8,20}" title="Entre 8 y 20 caracteres: números, +, espacios o guiones" autocomplete="tel"></div><div class="form-grid"><div class="form-field"><label>Servicio</label><select name="serviceId" id="formService">${serviceOptions()}</select></div><div class="form-field"><label>Fecha</label><input type="date" name="date" id="formDate" min="${todayISO()}" max="${plusDays(60)}" value="${todayISO()}" required></div><div class="form-field full"><label>Barbero</label><select name="barberId" id="formBarber">${barberOptions()}</select></div><div class="form-field full"><label>Horario</label><select name="time" id="formTime" required></select></div></div><p id="slotNote"></p><button class="primary-btn modal-submit">Guardar turno</button></form>`);
  if (pre) $("#formService").value = pre;
  if (pbar) $("#formBarber").value = pbar;
  const refresh = () => {
    const s = serviceById(Number($("#formService").value)), d = $("#formDate").value, sl = s ? freeSlots(d, s.duration, Number($("#formBarber").value)) : [];
    $("#formTime").innerHTML = sl.length ? sl.map((x) => `<option>${x}</option>`).join("") : '<option value="">Sin horarios</option>';
    $("#slotNote").textContent = !d ? "" : isClosed(d) ? "Ese día no abrimos. Elegí otra fecha." : !sl.length && offsFor(d, Number($("#formBarber").value)).length ? "El barbero no atiende en ese horario. Elegí otra fecha u otro barbero." : sl.length ? "" : "No quedan horarios libres ese día.";
  };
  $("#formService").onchange = $("#formDate").onchange = $("#formBarber").onchange = refresh;
  refresh();
  $("#appointmentForm").onsubmit = (e) => {
    e.preventDefault();
    const d = new FormData(e.target), s = serviceById(Number(d.get("serviceId")));
    if (!s) return;
    const name = d.get("name").trim().slice(0, 60), phone = d.get("phone").trim(), date = d.get("date"), time = d.get("time");
    const log = JSON.parse(localStorage.getItem("ef_rate") || "[]").filter((x) => Date.now() - x < 36e5);
    if (!admin && log.length >= 5) return toast("Hiciste muchas reservas seguidas. Probá en un rato.");
    if (!name || !/^[0-9+ ()-]{8,20}$/.test(phone)) return toast("Revisá el nombre y el teléfono.");
    if (!freeSlots(date, s.duration, Number(d.get("barberId"))).includes(time)) return toast("Ese horario ya no está disponible. Elegí otro.");
    const c = addClientRecord(name, phone, admin ? void 0 : curUser()?.id);
    db.appointments.push({ id: Date.now(), userId: admin ? void 0 : curUser()?.id, clientId: c.id, barberId: Number(d.get("barberId")), serviceId: s.id, date, time, duration: s.duration, price: s.price, status: "Pendiente", payment: "" });
    log.push(Date.now());
    localStorage.setItem("ef_rate", JSON.stringify(log));
    if (!admin) localStorage.setItem("ef_me", phone);
    save();
    closeModal();
    if (admin) nav("appointments");
    else setTimeout(() => $("#myAppts").scrollIntoView({ behavior: "smooth", block: "center" }), 200);
    toast("Turno registrado correctamente");
  };
}
function clientForm(c) {
  openModal(`<h2>${c ? "Editar cliente" : "Nuevo cliente"}</h2><p>Datos de contacto del cliente.</p><form id="clientForm"><div class="form-field"><label>Nombre y apellido</label><input name="name" required maxlength="60" value="${safe(c?.name || "")}"></div><div class="form-field"><label>Teléfono</label><input name="phone" required value="${safe(c?.phone || "")}"></div><button class="primary-btn modal-submit">Guardar cliente</button></form>`);
  $("#clientForm").onsubmit = (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    if (!d.get("name").trim() || !/^[0-9+ ()-]{8,20}$/.test(d.get("phone").trim())) return toast("Revisá el nombre y el teléfono.");
    if (c) {
      c.name = d.get("name");
      c.phone = d.get("phone");
    } else addClientRecord(d.get("name").trim(), d.get("phone").trim());
    save();
    closeModal();
    toast("Cliente guardado");
  };
}
function serviceForm(s) {
  openModal(`<h2>${s ? "Editar servicio" : "Nuevo servicio"}</h2><p>Configurá el catálogo de Barbería Urbana.</p><form id="serviceForm"><div class="form-field"><label>Nombre</label><input name="name" required value="${safe(s?.name || "")}"></div><div class="form-field"><label>Descripción</label><input name="description" value="${safe(s?.description || "")}"></div><div class="form-grid"><div class="form-field"><label>Precio (ARS)</label><input type="number" name="price" min="0" required value="${s?.price || ""}"></div><div class="form-field"><label>Duración (minutos)</label><input type="number" name="duration" min="5" required value="${s?.duration || 30}"></div></div><button class="primary-btn modal-submit">Guardar servicio</button></form>`);
  $("#serviceForm").onsubmit = (e) => {
    e.preventDefault();
    const d = new FormData(e.target), obj = { name: d.get("name"), description: d.get("description"), price: Number(d.get("price")), duration: Number(d.get("duration")), active: s?.active ?? true };
    if (s) Object.assign(s, obj);
    else db.services.push({ ...obj, id: Date.now() });
    save();
    closeModal();
    toast("Servicio guardado");
  };
}
function changeStatus(id) {
  const a = db.appointments.find((x) => x.id === id);
  if (!a) return;
  openModal(`<h2>Actualizar turno</h2><p>Elegí el nuevo estado de la reserva.</p><form id="statusForm"><div class="form-field"><label>Estado</label><select name="status">${["Pendiente", "Confirmado", "Rechazado", "En proceso", "Finalizado", "Cancelado", "Ausente"].map((s) => `<option ${a.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></div><div class="form-field"><label>Método de pago (si finalizó)</label><select name="payment"><option ${a.payment === "Efectivo" ? "selected" : ""}>Efectivo</option><option ${a.payment === "Transferencia" ? "selected" : ""}>Transferencia</option><option ${a.payment === "Mercado Pago" ? "selected" : ""}>Mercado Pago</option><option>Otro</option></select></div><button class="primary-btn modal-submit">Actualizar</button></form>`);
  $("#statusForm").onsubmit = (e) => {
    e.preventDefault();
    const d = new FormData(e.target), next = d.get("status");
    const k = (next === "Finalizado") - (a.status === "Finalizado"), c = clientById(a.clientId);
    if (k && c) {
      c.visits = Math.max(0, c.visits + k);
      c.spent = Math.max(0, c.spent + k * Number(a.price));
      c.stamps = Math.max(0, c.stamps + k);
    }
    a.status = next;
    a.payment = d.get("payment");
    save();
    closeModal();
    toast("Estado actualizado");
  };
}
function handleAction(btn) {
  const id = Number(btn.dataset.id), action = btn.dataset.action;
  if (action === "status") changeStatus(id);
  if (action === "deleteAppointment" && confirm("¿Eliminar este turno?")) {
    db.appointments = db.appointments.filter((a) => a.id !== id);
    save();
    toast("Turno eliminado");
  }
  if (action === "editService") serviceForm(serviceById(id));
  if (action === "toggleService") {
    const s = serviceById(id);
    s.active = !s.active;
    save();
    toast("Servicio actualizado");
  }
  if (action === "editClient") clientForm(clientById(id));
  if (action === "clientHistory") {
    const c = clientById(id), arr = db.appointments.filter((a) => a.clientId === id);
    openModal(`<h2>${safe(c.name)}</h2><p>Historial de visitas y reservas.</p>${arr.length ? arr.map((a) => `<div class="loyalty-row"><div><b>${safe(serviceById(a.serviceId)?.name || a.serviceName)}</b><small>${fmtDate(a.date)} · ${a.time}</small></div><span class="status ${statusClass(a.status)}">${a.status}</span></div>`).join("") : '<div class="empty-state">Sin turnos registrados.</div>'}`);
  }
}
async function switchMode(customer) {
  if (!customer && !await unlockAdmin()) return;
  document.body.classList.toggle("customer-mode", customer);
  if (customer) {
    sessionStorage.removeItem("ef_admin");
    renderAll();
    $$(".view").forEach((v) => v.classList.remove("active"));
    $("#customerView").classList.add("active");
  } else {
    renderAll();
    nav("dashboard");
  }
}
function customerBooking() {
  appointmentForm();
}
function exportCsv() {
  const rows = [["Fecha", "Cliente", "Servicio", "Método", "Importe"], ...db.appointments.filter((a2) => a2.status === "Finalizado").map((a2) => [a2.date, clientById(a2.clientId)?.name || "", serviceById(a2.serviceId)?.name || "", a2.payment || "", a2.price])];
  const csv = rows.map((r) => r.map((v) => '"' + String(v).replace(/^(?=\s*[=+\-@\t\r])/, "'").replaceAll('"', '""') + '"').join(";")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }), url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url;
  a.download = "barberia-urbana-ingresos.csv";
  a.click();
  URL.revokeObjectURL(url);
}
$$(".nav-item[data-view]").forEach((b) => b.addEventListener("click", () => nav(b.dataset.view)));
$$("[data-goto]").forEach((b) => b.addEventListener("click", () => nav(b.dataset.goto)));
$("#mobileMenu").onclick = () => $("#sidebar").classList.toggle("open");
$("#quickBooking").onclick = $("#addAppointment").onclick = () => appointmentForm();
$("#addClient").onclick = () => clientForm();
$("#addService").onclick = () => serviceForm();
$("#customerBook").onclick = () => customerBooking();
$("#exitAdmin").onclick = () => {
  location.hash = "";
  switchMode(true);
};
window.addEventListener("hashchange", () => switchMode(location.hash !== "#admin"));
window.addEventListener("storage", (e) => {
  if (e.key === "elfilo_db" && e.newValue) {
    db = JSON.parse(e.newValue);
    closeModal();
    renderAll();
  }
});
$("#modalClose").onclick = closeModal;
$("#modalBackdrop").onclick = (e) => {
  if (e.target.id === "modalBackdrop") closeModal();
};
$("#appointmentSearch").oninput = renderAppointments;
$("#appointmentFilter").onchange = renderAppointments;
$("#appointmentDate").onchange = renderAppointments;
$("#clientSearch").oninput = renderClients;
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-action]");
  if (b) handleAction(b);
});
$("#loyaltySettings").onclick = () => {
  const k = db.card;
  openModal(`<h2>Tarjeta de sellos</h2><p>Editá cómo se ve y qué premios da.</p><form id="rewardForm"><div class="form-field"><label>Título</label><input name="title" maxlength="30" value="${safe(k.title)}" required></div><div class="form-grid"><div class="form-field"><label>Sellos para premiar</label><input name="goal" type="number" min="2" max="30" value="${k.goal}" required></div><div class="form-field"><label>Color</label><input name="color" type="color" value="${safe(k.color)}"></div></div><div class="form-field"><label>Premio 1</label><input name="r1" maxlength="50" value="${safe(k.r1)}" required></div><div class="form-field"><label>Premio 2</label><input name="r2" maxlength="50" value="${safe(k.r2)}" required></div><button class="primary-btn modal-submit">Guardar tarjeta</button></form>`);
  $("#rewardForm").onsubmit = (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    db.card = { title: d.get("title"), goal: Number(d.get("goal")), r1: d.get("r1"), r2: d.get("r2"), color: /^#[0-9a-f]{6}$/i.test(d.get("color")) ? d.get("color") : "#e3262e" };
    save();
    closeModal();
    toast("Tarjeta actualizada");
  };
};
$("#saveSettings").onclick = () => {
  db.settings = { name: $("#businessName").value.slice(0, 60), phone: $("#businessPhone").value.slice(0, 25), instagram: $("#businessInstagram").value.slice(0, 40), address: $("#businessAddress").value.slice(0, 120) };
  save();
  toast("Configuración guardada");
};
$("#exportCsv").onclick = exportCsv;
$("#dateLabel").textContent = (/* @__PURE__ */ new Date()).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }).toUpperCase();
const toMin = (x) => {
  const [h, m] = x.split(":").map(Number);
  return h * 60 + m;
};
const fromMin = (n) => String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
function isClosed(date) {
  return db.schedule.closedDays.includes((/* @__PURE__ */ new Date(date + "T12:00:00")).getDay()) || db.schedule.closedDates.includes(date);
}
function freeSlots(date, dur, bid) {
  if (!date || isClosed(date)) return [];
  const s = db.schedule, n = /* @__PURE__ */ new Date(), nowMin = n.getHours() * 60 + n.getMinutes(), today = date === todayISO();
  const busy = db.appointments.filter((a) => a.date === date && !["Cancelado", "Ausente", "Rechazado"].includes(a.status) && (!a.barberId || !bid || a.barberId === bid)).map((a) => {
    const st = toMin(a.time);
    return [st, st + (a.duration || serviceById(a.serviceId)?.duration || 30)];
  });
  offsFor(date, bid).forEach((o) => busy.push([toMin(o.from), toMin(o.to)]));
  const out = [];
  for (const [desde, hasta] of [[s.open, s.close], [s.open2, s.close2]]) {
    for (let x = toMin(desde); x + dur <= toMin(hasta); x += s.step) {
      if (today && x <= nowMin) continue;
      if (!busy.some(([a, b]) => x < b && x + dur > a)) out.push(fromMin(x));
    }
  }
  return out;
}
$("#saveSchedule").onclick = () => {
  const o = $("#schOpen").value, c = $("#schClose").value;
  if (!o || !c || toMin(o) >= toMin(c)) return toast("El cierre debe ser posterior a la apertura.");
  const o2 = $("#schOpen2").value, c2 = $("#schClose2").value;
  if (!o2 || !c2 || toMin(o2) >= toMin(c2) || toMin(o2) < toMin(c)) return toast("Revisá el horario de la tarde.");
  Object.assign(db.schedule, { open: o, close: c, open2: o2, close2: c2, step: Number($("#schStep").value), closedDays: $$("#schDays input:not(:checked)").map((i) => Number(i.value)) });
  save();
  toast("Horarios guardados");
};
$("#addClosedDate").onclick = () => {
  const d = $("#schDate").value;
  if (d && !db.schedule.closedDates.includes(d)) {
    db.schedule.closedDates.push(d);
    save();
  }
};
$("#closedDates").onclick = (e) => {
  const b = e.target.closest("[data-del-date]");
  if (b) {
    db.schedule.closedDates = db.schedule.closedDates.filter((x) => x !== b.dataset.delDate);
    save();
  }
};
$("#offType").onchange = () => {
  const week = $("#offType").value === "week";
  $("#offDateBox").hidden = week;
  $("#offDayBox").hidden = !week;
};
$("#addOff").onclick = () => {
  const week = $("#offType").value === "week", date = $("#offDate").value;
  let from = $("#offFrom").value, to = $("#offTo").value;
  if (!week && !date) return toast("Elegí la fecha.");
  if (!from && !to) [from, to] = ["00:00", "23:59"];
  if (!from || !to || toMin(from) >= toMin(to)) return toast("Completá el horario: el final debe ser después del inicio.");
  const off = { id: Date.now(), barberId: Number($("#offBarber").value), from, to };
  if (week) off.day = Number($("#offDay").value);
  else off.date = date;
  db.barberOff.push(off);
  const clash = db.appointments.filter((a) => a.barberId === off.barberId && ["Pendiente", "Confirmado"].includes(a.status) && a.date >= todayISO() && offsFor(a.date, a.barberId).includes(off) && toMin(a.time) < toMin(to) && toMin(a.time) + (a.duration || 30) > toMin(from)).length;
  save();
  toast(clash ? `Guardado. Ojo: hay ${clash} turno(s) ya reservados en ese horario.` : "Ausencia guardada");
};
$("#offList").onclick = (e) => {
  const b = e.target.closest("[data-del-off]");
  if (b) {
    db.barberOff = db.barberOff.filter((o) => o.id !== Number(b.dataset.delOff));
    save();
  }
};
let tries = 0, lockUntil = 0;
async function kdf(pass, salt) {
  const e = new TextEncoder(), k = await crypto.subtle.importKey("raw", e.encode(pass), "PBKDF2", false, ["deriveBits"]);
  const b = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: e.encode(salt), iterations: 31e4 }, k, 256);
  return "p$" + [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
async function checkPass(o, pass) {
  if (o.hash.startsWith("p$")) return await kdf(pass, o.salt) === o.hash;
  if (await sha(o.salt + pass) !== o.hash) return false;
  o.hash = await kdf(pass, o.salt);
  localStorage.setItem("elfilo_db", JSON.stringify(db));
  return true;
}
async function sha(x) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(x));
  return [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
function unlockAdmin() {
  if (sessionStorage.getItem("ef_admin") === "1") return Promise.resolve(true);
  const first = !db.security?.hash;
  openModal(`<h2>${first ? "Creá tu clave de administrador" : "Acceso de administración"}</h2><p>${first ? "Mínimo 8 caracteres. Se guarda cifrada en este navegador." : "Ingresá tu clave para continuar."}</p><form id="pinForm"><div class="form-field"><label for="pin">Clave</label><input id="pin" type="password" minlength="${first ? 8 : 1}" required autocomplete="${first ? "new-password" : "current-password"}"></div><button class="primary-btn modal-submit">${first ? "Crear clave" : "Ingresar"}</button></form>`);
  return new Promise((res) => {
    $("#pinForm").onsubmit = async (e) => {
      e.preventDefault();
      if (Date.now() < lockUntil) return toast("Demasiados intentos. Esperá un minuto.");
      const salt = db.security?.salt || crypto.randomUUID(), pass = $("#pin").value;
      if (first) {
        db.security = { salt, hash: await kdf(pass, salt) };
        localStorage.setItem("elfilo_db", JSON.stringify(db));
      } else if (!await checkPass(db.security, pass)) {
        if (++tries >= 5) {
          lockUntil = Date.now() + 6e4;
          tries = 0;
        }
        return toast("Clave incorrecta.");
      }
      sessionStorage.setItem("ef_admin", "1");
      closeModal();
      res(true);
    };
  });
}
const applyTheme = (x) => {
  document.documentElement.dataset.theme = x;
  localStorage.setItem("ef_theme", x);
};
applyTheme(localStorage.getItem("ef_theme") || "dark");
$("#themeBtn").onclick = () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
const flip = () => $("#stampCard").classList.toggle("open");
$("#stampCard").onclick = flip;
$("#stampCard").onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    flip();
  }
};
document.addEventListener("click", (e) => {
  const r = e.target.closest("[data-redeem]");
  if (r) {
    const c2 = clientById(Number(r.dataset.id));
    if (c2 && c2.stamps >= db.card.goal) {
      c2.stamps -= db.card.goal;
      (c2.redeemed = c2.redeemed || []).push({ date: todayISO(), prize: r.dataset.redeem === "1" ? db.card.r1 : db.card.r2 });
      save();
      closeModal();
      toast("Premio canjeado");
    }
    return;
  }
  const b = e.target.closest("[data-action]");
  if (!b) return;
  const c = clientById(Number(b.dataset.id)), a = b.dataset.action;
  if (!c) return;
  if (a === "stampPlus") {
    c.stamps++;
    save();
  }
  if (a === "stampMinus" && c.stamps > 0) {
    c.stamps--;
    save();
  }
  if (a === "redeem") openModal(`<h2>Canjear premio</h2><p>${safe(c.name)} tiene ${c.stamps} sellos. Elegí el premio.</p><div class="service-actions"><button class="primary-btn" data-redeem="1" data-id="${c.id}">${safe(db.card.r1)}</button><button class="outline-btn" data-redeem="2" data-id="${c.id}">${safe(db.card.r2)}</button></div>`);
});
db.users = db.users || [];
const curUser = () => db.users.find((u) => u.id === Number(localStorage.getItem("ef_uid")));
const startSession = (u) => {
  localStorage.setItem("ef_uid", u.id);
  localStorage.setItem("ef_me", u.phone);
};
let lTries = 0, lLock = 0;
function authModal(mode, after) {
  const reg = mode === "register";
  openModal(`<h2>${reg ? "Crear cuenta" : "Ingresar"}</h2><p>${reg ? "Con tu cuenta ves tus turnos y si el barbero los confirmó." : "Entrá para reservar y ver tus turnos."}</p><form id="authForm">${reg ? `<div class="form-field"><label for="aName">Nombre y apellido</label><input id="aName" name="name" required maxlength="60" autocomplete="name"></div><div class="form-field"><label for="aPhone">Teléfono / WhatsApp</label><input id="aPhone" name="phone" required inputmode="tel" pattern="[0-9+ ()\\-]{8,20}" autocomplete="tel"></div>` : ""}<div class="form-field"><label for="aMail">Email</label><input id="aMail" name="email" type="email" required maxlength="80" autocomplete="email"></div><div class="form-field"><label for="aPass">Contraseña</label><input id="aPass" name="pass" type="password" required minlength="${reg ? 8 : 1}" autocomplete="${reg ? "new-password" : "current-password"}"></div><button class="primary-btn modal-submit">${reg ? "Crear cuenta" : "Ingresar"}</button></form><p style="margin-top:14px">${reg ? "¿Ya tenés cuenta?" : "¿Primera vez?"} <button class="text-btn" id="authSwap" type="button">${reg ? "Ingresar" : "Crear cuenta"}</button></p>`);
  $("#authSwap").onclick = () => authModal(reg ? "login" : "register", after);
  $("#authForm").onsubmit = async (e) => {
    e.preventDefault();
    const d = new FormData(e.target), email = d.get("email").trim().toLowerCase();
    if (reg) {
      const phone = d.get("phone").trim();
      if (!/^[0-9+ ()-]{8,20}$/.test(phone)) return toast("Revisá el teléfono.");
      if (db.users.some((u2) => u2.email === email)) return toast("Ese email ya tiene cuenta. Ingresá.");
      const salt = crypto.randomUUID(), u = { id: Date.now(), name: d.get("name").trim().slice(0, 60), phone, email, salt, hash: await kdf(d.get("pass"), salt), created: todayISO() };
      db.users.push(u);
      startSession(u);
      save();
      closeModal();
      toast("Cuenta creada");
      if (after) after();
    } else {
      if (Date.now() < lLock) return toast("Demasiados intentos. Esperá un minuto.");
      const u = db.users.find((x) => x.email === email);
      if (!u || !await checkPass(u, d.get("pass"))) {
        if (++lTries >= 5) {
          lLock = Date.now() + 6e4;
          lTries = 0;
        }
        return toast("Email o contraseña incorrectos.");
      }
      startSession(u);
      renderAll();
      closeModal();
      toast("Hola, " + u.name.split(" ")[0]);
      if (after) after();
    }
  };
}
function customerBooking(pre, pbar) {
  const u = curUser();
  if (!u) return authModal("register", () => customerBooking(pre, pbar));
  appointmentForm(pre, pbar);
  $("#fName").value = u.name;
  $("#fPhone").value = u.phone;
  $("#fName").readOnly = $("#fPhone").readOnly = true;
}
function renderMine() {
  const u = curUser(), box = $("#myAppts");
  $("#accountBar").innerHTML = u ? `<span>Hola, <b>${safe(u.name.split(" ")[0])}</b></span><button class="text-btn" id="logoutBtn">Salir</button>` : '<button class="outline-btn" id="loginBtn">Ingresar</button><button class="primary-btn" id="registerBtn">Crear cuenta</button>';
  if (!u) {
    box.innerHTML = '<div class="empty-state">Ingresá o creá tu cuenta para reservar y seguir el estado de tu turno.</div>';
    return;
  }
  const info = { Pendiente: "Esperando que el barbero lo confirme", Confirmado: "¡Listo! El barbero confirmó tu turno ✓", Rechazado: "El barbero no pudo tomar este turno. Podés reservar otro horario.", "En proceso": "Tu turno está en curso" };
  const arr = db.appointments.filter((a) => a.userId === u.id && info[a.status] && !a.hidden).sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));
  box.innerHTML = arr.length ? arr.map((a) => `<article class="service-card turn-card ${statusClass(a.status).replace("status-", "turn-")}"><p class="eyebrow"><span class="status ${statusClass(a.status)}">${safe(a.status)}</span></p><h3>${safe(serviceById(a.serviceId)?.name || "Servicio")}</h3><small>${fmtDate(a.date)} · ${safe(a.time)} hs · con ${safe(barberName(a))}</small><div class="service-price">${money(a.price)}</div><div class="service-duration">${info[a.status]}</div><div class="service-actions">${["Pendiente", "Confirmado"].includes(a.status) ? `<button class="small-btn" data-mycancel="${a.id}">Cancelar turno</button>` : ""}${a.status === "Rechazado" ? `<button class="small-btn" data-mydismiss="${a.id}">Entendido</button>` : ""}</div></article>`).join("") : '<div class="empty-state">No tenés turnos activos. Reservá el tuyo desde el botón de arriba.</div>';
}
document.addEventListener("click", (e) => {
  const t = e.target;
  if (t.id === "loginBtn") authModal("login");
  if (t.id === "registerBtn") authModal("register");
  if (t.id === "logoutBtn") {
    localStorage.removeItem("ef_uid");
    localStorage.removeItem("ef_me");
    renderAll();
    toast("Sesión cerrada");
  }
  const c = t.closest("[data-mycancel]");
  if (c) {
    const a = db.appointments.find((x) => x.id === Number(c.dataset.mycancel));
    if (a && curUser() && a.userId === curUser().id && confirm("¿Cancelar este turno?")) {
      a.status = "Cancelado";
      save();
      toast("Turno cancelado");
    }
  }
  const k = t.closest('[data-action="confirm"]');
  if (k) {
    const a = db.appointments.find((x) => x.id === Number(k.dataset.id));
    if (a) {
      a.status = "Confirmado";
      save();
      toast("Turno confirmado");
    }
  }
});
document.addEventListener("click", (e) => {
  const x = e.target.closest('[data-action="reject"]');
  if (x) {
    const a = db.appointments.find((v) => v.id === Number(x.dataset.id));
    if (a && confirm("¿Rechazar este turno?")) {
      a.status = "Rechazado";
      save();
      toast("Turno rechazado");
    }
  }
  const d = e.target.closest("[data-mydismiss]");
  if (d) {
    const a = db.appointments.find((v) => v.id === Number(d.dataset.mydismiss));
    if (a) {
      a.hidden = true;
      save();
    }
  }
});
const barberById = (id) => db.barbers.find((b) => b.id === id);
const barberName = (a) => barberById(a.barberId)?.name || "Sin asignar";
const barberOptions = () => db.barbers.map((b) => `<option value="${b.id}">${safe(b.name)}</option>`).join("");
function renderBarbers() {
  $("#barberStrip").innerHTML = db.barbers.map((b) => `<button class="barber-card" data-barber="${b.id}"><span class="barber-ini">${safe(initials(b.name))}</span><b>${safe(b.name)}</b><small>Reservar con ${safe(b.name.split(" ")[0])} →</small></button>`).join("");
}
$("#barberStrip").onclick = (e) => {
  const b = e.target.closest("[data-barber]");
  if (b) customerBooking(undefined, Number(b.dataset.barber));
};
$("#appointmentBarber").onchange = renderAppointments;
$("#adminBtn").onclick = () => {
  if (location.hash === "#admin") switchMode(false);
  else location.hash = "#admin";
};
switchMode(true).then(() => {
  renderAll();
  if (location.hash === "#admin") switchMode(false);
});
