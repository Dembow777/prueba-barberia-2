// Tienda de bebidas. Usa db, save, money, etc. de app.js
let cart = {};
const defaultDrinks = [
  { id: 1, name: "Gaseosa", price: 1500 },
  { id: 2, name: "Agua", price: 1000 },
  { id: 3, name: "Cerveza", price: 2500 },
  { id: 4, name: "Energizante", price: 2500 }
];
function storeData() {
  db.drinks = db.drinks || defaultDrinks.map((d) => ({ ...d }));
  db.sales = db.sales || [];
}
const units = (sale) => sale.items.reduce((n, i) => n + i.qty, 0);
const total = (sales) => sales.reduce((n, s) => n + s.total, 0);
const cartItems = () => db.drinks.filter((d) => cart[d.id]).map((d) => ({ id: d.id, name: d.name, price: d.price, qty: cart[d.id] }));

function renderStore() {
  storeData();
  const today = db.sales.filter((s) => s.date === todayISO());
  $("#drinksToday").textContent = today.reduce((n, s) => n + units(s), 0);
  $("#drinksMoney").textContent = money(total(today));
  $("#drinksMonth").textContent = money(total(db.sales.filter((s) => s.date.startsWith(todayISO().slice(0, 7)))));
  $("#drinksGrid").innerHTML = db.drinks.length ? db.drinks.map((d) => {
    const sold = today.flatMap((s) => s.items).filter((i) => i.id === d.id).reduce((n, i) => n + i.qty, 0);
    return `<article class="panel drink"><button class="drink-add" data-add="${d.id}"><b>${safe(d.name)}</b><span>${money(d.price)}</span><small>Hoy: ${sold}</small></button><button class="small-btn" data-edit-drink="${d.id}">Editar</button></article>`;
  }).join("") : '<div class="empty-state">Agregá tu primera bebida.</div>';
  $("#salesTable").innerHTML = today.length ? [...today].reverse().map((s) => `<tr><td>${safe(s.time)}</td><td>${s.items.map((i) => `${i.qty} × ${safe(i.name)}`).join(", ")}</td><td>${safe(s.payment)}</td><td><b>${money(s.total)}</b></td><td><button class="small-btn" data-void="${s.id}">Anular</button></td></tr>`).join("") : '<tr><td colspan="5" class="empty-state">Todavía no hay ventas hoy.</td></tr>';
  renderCart();
}

function renderCart() {
  const items = cartItems();
  const sum = items.reduce((n, i) => n + i.price * i.qty, 0);
  $("#cartList").innerHTML = items.length ? items.map((i) => `<div class="loyalty-row"><div><b>${i.qty} × ${safe(i.name)}</b><small>${money(i.price * i.qty)}</small></div><button class="small-btn" data-remove="${i.id}" aria-label="Quitar una">−</button></div>`).join("") : '<div class="empty-state">Sin bebidas todavía.</div>';
  $("#chargeBtn").textContent = "Cobrar " + money(sum);
  $("#chargeBtn").disabled = !items.length;
}

function drinkForm(drink) {
  openModal(`<h2>${drink ? "Editar bebida" : "Nueva bebida"}</h2><form id="drinkForm"><div class="form-field"><label>Nombre</label><input name="name" required maxlength="40" value="${safe(drink?.name || "")}"></div><div class="form-field"><label>Precio</label><input name="price" type="number" min="1" required value="${drink?.price || ""}"></div><button class="primary-btn modal-submit">Guardar bebida</button>${drink ? '<button type="button" class="small-btn" id="deleteDrink">Eliminar bebida</button>' : ""}</form>`);
  $("#drinkForm").onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const data = { name: f.get("name").trim(), price: Number(f.get("price")) };
    if (drink) Object.assign(drink, data);
    else db.drinks.push({ id: Date.now(), ...data });
    closeModal();
    save();
    toast("Bebida guardada");
  };
  if (drink) $("#deleteDrink").onclick = () => {
    if (!confirm("¿Eliminar esta bebida?")) return;
    db.drinks = db.drinks.filter((d) => d.id !== drink.id);
    delete cart[drink.id];
    closeModal();
    save();
  };
}

$("#addDrink").onclick = () => drinkForm();
$("#chargeBtn").onclick = () => {
  const items = cartItems();
  if (!isAdmin() || !items.length) return;
  const sum = items.reduce((n, i) => n + i.price * i.qty, 0);
  db.sales.push({ id: Date.now(), date: todayISO(), time: new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" }), items, total: sum, payment: $("#payMethod").value });
  cart = {};
  save();
  toast("Venta registrada: " + money(sum));
};
$("#storeView").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || !isAdmin()) return;
  const { add, remove, editDrink, void: voidId } = b.dataset;
  if (add) { cart[add] = (cart[add] || 0) + 1; renderCart(); }
  if (remove) { if (--cart[remove] <= 0) delete cart[remove]; renderCart(); }
  if (editDrink) drinkForm(db.drinks.find((d) => d.id === Number(editDrink)));
  if (voidId && confirm("¿Anular esta venta?")) {
    db.sales = db.sales.filter((s) => s.id !== Number(voidId));
    save();
    toast("Venta anulada");
  }
});
if (isAdmin()) renderStore();
