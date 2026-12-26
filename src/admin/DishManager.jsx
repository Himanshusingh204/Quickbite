/**
 * DishManager.jsx — list, search, filter, and edit dishes.
 * Actions: add, edit, toggle popular, toggle sold out, delete.
 */
import { useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { useApp } from "../store/AppStore.jsx";
import { categories, placeholderFor, labelFor } from "../constants.js";

/** Sort orders for the dish table, keyed by the sort menu value. */
const SORTERS = {
  name:      (a, b) => a.name.localeCompare(b.name),
  priceAsc:  (a, b) => a.price - b.price,
  priceDesc: (a, b) => b.price - a.price,
  popular:   (a, b) => Number(Boolean(b.popular)) - Number(Boolean(a.popular)) || a.name.localeCompare(b.name),
};

export function DishManager({ canWrite }) {
  const { menu, reload } = useApp();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState("name");
  const [state, setState] = useState("any");
  const [picked, setPicked] = useState(() => new Set()); // ids selected for a bulk action
  const [editing, setEditing] = useState(null); // null | "new" | dish object
  const [notice, setNotice] = useState({ type: "", text: "" });

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return menu
      .filter(i => cat === "all" || i.category === cat)
      .filter(i => state === "any" || (state === "soldout" ? i.available === false : state === "available" ? i.available !== false : i.popular))
      .filter(i => !q || i.name.toLowerCase().includes(q) || i.description.toLowerCase().includes(q))
      .slice()
      .sort(SORTERS[sort]);
  }, [menu, query, cat, sort, state]);

  function flash(type, text) {
    setNotice({ type, text });
    setTimeout(() => setNotice({ type: "", text: "" }), 4000);
  }

  // Runs an action, shows any error, and refreshes the list afterwards
  async function run(action, successText) {
    try {
      await action();
      await reload();
      if (successText) flash("ok", successText);
    } catch (err) {
      flash("error", err.message);
    }
  }

  const toggleAvailable = dish =>
    run(() => api(`/menu/${dish.id}/availability`, { method: "PATCH", body: { available: dish.available === false } }),
      dish.available === false ? `${dish.name} is back on the menu.` : `${dish.name} is marked sold out.`);

  const togglePopular = dish =>
    run(() => api("/menu", { method: "POST", body: { ...dish, popular: !dish.popular } }),
      `${dish.name} ${dish.popular ? "removed from" : "added to"} popular.`);

  const togglePick = id => setPicked(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const allShownPicked = rows.length > 0 && rows.every(r => picked.has(r.id));
  const toggleAllShown = () => setPicked(allShownPicked ? new Set() : new Set(rows.map(r => r.id)));

  // Applies one change to every selected dish, one request each, then refreshes once
  const bulk = (label, change) => {
    const chosen = menu.filter(d => picked.has(d.id));
    return run(async () => {
      await Promise.all(chosen.map(d => change(d)));
      setPicked(new Set());
    }, `${chosen.length} dish${chosen.length === 1 ? "" : "es"} ${label}.`);
  };

  const remove = dish => {
    if (!window.confirm(`Delete "${dish.name}"? This cannot be undone.`)) return;
    run(() => api(`/menu/${dish.id}`, { method: "DELETE", body: {} }), `${dish.name} was deleted.`);
  };

  if (editing) {
    return (
      <DishForm
        initial={editing === "new" ? null : editing}
        onCancel={() => setEditing(null)}
        onSaved={name => {
          setEditing(null);
          reload();
          flash("ok", `${name} was saved.`);
        }}
      />
    );
  }

  return (
    <section aria-label="Dishes" className="admin-panel">
      <div className="admin-toolbar">
        <label htmlFor="dish-search" className="sr-only">Search dishes</label>
        <input id="dish-search" className="input" type="search" placeholder="Search dishes" value={query} onChange={e => setQuery(e.target.value)} />
        <label htmlFor="dish-cat" className="sr-only">Filter by category</label>
        <select id="dish-cat" className="input" value={cat} onChange={e => setCat(e.target.value)}>
          {categories.map(c => <option key={c} value={c}>{c === "all" ? "All cuisines" : labelFor(c)}</option>)}
        </select>
        <label htmlFor="dish-state" className="sr-only">Filter by status</label>
        <select id="dish-state" className="input" value={state} onChange={e => setState(e.target.value)}>
          <option value="any">Any status</option>
          <option value="available">Available</option>
          <option value="soldout">Sold out</option>
          <option value="popular">Popular</option>
        </select>
        <label htmlFor="dish-sort" className="sr-only">Sort dishes</label>
        <select id="dish-sort" className="input" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="name">Sort: name A–Z</option>
          <option value="priceAsc">Sort: price low to high</option>
          <option value="priceDesc">Sort: price high to low</option>
          <option value="popular">Sort: popular first</option>
        </select>
        {canWrite && <button className="btn" onClick={() => setEditing("new")}>Add dish</button>}
      </div>

      {picked.size > 0 && (
        <div className="admin-toolbar bulk-bar" role="group" aria-label="Bulk actions">
          <span><strong>{picked.size}</strong> selected</span>
          <button className="btn ghost small" onClick={() => bulk("marked sold out", d => api(`/menu/${d.id}/availability`, { method: "PATCH", body: { available: false } }))}>Mark sold out</button>
          <button className="btn ghost small" onClick={() => bulk("marked available", d => api(`/menu/${d.id}/availability`, { method: "PATCH", body: { available: true } }))}>Mark available</button>
          {canWrite && <button className="btn ghost small" onClick={() => bulk("set as popular", d => api("/menu", { method: "POST", body: { ...d, popular: true } }))}>Set popular</button>}
          <button className="btn ghost small" onClick={() => setPicked(new Set())}>Clear selection</button>
        </div>
      )}

      {notice.text && <div className={`notice ${notice.type === "ok" ? "good" : "bad"}`} role="status">{notice.text}</div>}

      <p className="result-count">Showing <strong>{rows.length}</strong> of {menu.length} dishes</p>

      <div className="table-wrap" tabIndex={0} role="region" aria-label="Table">
        <table className="admin-table dish-table">
          <thead>
            <tr>
              <th scope="col">
                <input type="checkbox" checked={allShownPicked} onChange={toggleAllShown} aria-label="Select all dishes shown" />
              </th>
              <th scope="col">Dish</th>
              <th scope="col">Category</th>
              <th scope="col">Price</th>
              <th scope="col">Popular</th>
              <th scope="col">Status</th>
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(dish => (
              <tr key={dish.id} className={dish.available === false ? "is-unavailable" : ""}>
                <td>
                  <input type="checkbox" checked={picked.has(dish.id)} onChange={() => togglePick(dish.id)} aria-label={`Select ${dish.name}`} />
                </td>
                <td>
                  <div className="dish-cell">
                    <img src={dish.image || placeholderFor(dish.category)} alt="" width="48" height="48" onError={e => { e.currentTarget.src = "/placeholders/dish-default.svg"; }} />
                    <span>{dish.name}</span>
                  </div>
                </td>
                <td>{labelFor(dish.category)}</td>
                <td>₹{dish.price}</td>
                <td>
                  <input type="checkbox" checked={Boolean(dish.popular)} disabled={!canWrite} onChange={() => togglePopular(dish)} aria-label={`Popular: ${dish.name}`} />
                </td>
                <td>
                  <button className={`pill ${dish.available === false ? "pill-off" : "pill-on"}`} onClick={() => toggleAvailable(dish)}>
                    {dish.available === false ? "Sold out" : "Available"}
                  </button>
                </td>
                <td>{canWrite && <div className="row-actions">
                  <button className="btn ghost small" onClick={() => setEditing(dish)}>Edit</button>
                  <button className="btn ghost small" onClick={() => setEditing({ ...dish, id: "", popular: false })}>Duplicate</button>
                  <button className="btn ghost small danger" onClick={() => remove(dish)}>Delete</button></div>}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={7} className="empty-cell">No dishes match this search.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Add or edit one dish. Validation mirrors the server rules. */
function DishForm({ initial, onCancel, onSaved }) {
  const [form, setForm] = useState({
    id: initial?.id || "",
    name: initial?.name || "",
    category: initial?.category || "snacks",
    price: initial?.price ?? "",
    description: initial?.description || "",
    image: initial?.image && !initial.image.startsWith("/placeholders/") ? initial.image : "",
    popular: Boolean(initial?.popular),
    available: initial ? initial.available !== false : true,
    veg: initial ? initial.veg !== false : true,
    spice: initial?.spice ?? 1,
    story: initial?.story || "",
    ingredients: initial?.ingredients || "",
    allergens: initial?.allergens || "",
    serving: initial?.serving || "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = key => e => {
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm(f => ({ ...f, [key]: value }));
  };

  function validate() {
    if (!form.name.trim()) return "Name is required.";
    const price = Number(form.price);
    if (form.price === "" || !Number.isInteger(price) || price < 0 || price > 100000) {
      return "Price must be a whole number between 0 and 100000.";
    }
    if (!form.description.trim()) return "Description is required.";
    if (form.image && !/^(https:\/\/|\/photos\/)/.test(form.image)) return "Image must start with https://, or leave it empty for the placeholder.";
    return "";
  }

  async function submit(e) {
    e.preventDefault();
    const problem = validate();
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError("");
    try {
      const body = {
        ...(form.id ? { id: form.id } : {}),
        name: form.name.trim(),
        category: form.category,
        price: Number(form.price),
        description: form.description.trim(),
        popular: form.popular,
        available: form.available,
        veg: form.veg,
        spice: Number(form.spice),
        story: form.story,
        ingredients: form.ingredients,
        allergens: form.allergens,
        serving: form.serving,
        ...(form.image ? { image: form.image.trim() } : { image: placeholderFor(form.category) }),
      };
      await api("/menu", { method: "POST", body });
      onSaved(body.name);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label={initial ? "Edit dish" : "Add dish"} className="admin-panel">
      <form className="card dish-form" onSubmit={submit} noValidate>
        <h3 className="form-title">{initial ? (initial.id ? `Edit ${initial.name}` : `Copy of ${initial.name}`) : "Add a dish"}</h3>
        {error && <div className="notice bad" role="alert">{error}</div>}

        <div className="field">
          <label htmlFor="dish-name">Name</label>
          <input id="dish-name" className="input" maxLength={80} value={form.name} onChange={set("name")} />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="dish-category">Category</label>
            <select id="dish-category" className="input" value={form.category} onChange={set("category")}>
              {categories.filter(c => c !== "all").map(c => <option key={c} value={c}>{labelFor(c)}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="dish-price">Price (₹)</label>
            <input id="dish-price" className="input" type="number" min="0" max="100000" step="1" value={form.price} onChange={set("price")} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="dish-desc">Description</label>
          <textarea id="dish-desc" className="input" rows={3} maxLength={400} value={form.description} onChange={set("description")} />
          <small className="hint">{form.description.length}/400</small>
        </div>
        {[["story", "Story (shown on the dish page)"], ["ingredients", "Ingredients, separated by commas"], ["allergens", "Allergens"], ["serving", "Serving"]].map(([key, label]) => (
          <div className="field" key={key}>
            <label htmlFor={`dish-${key}`}>{label}</label>
            <textarea id={`dish-${key}`} className="input" rows={2} maxLength={400} value={form[key]} onChange={set(key)} />
          </div>
        ))}
        <div className="field">
          <label htmlFor="dish-image">Photo link (optional, https)</label>
          <input id="dish-image" className="input" type="text" placeholder="Leave empty to use the category placeholder" value={form.image} onChange={set("image")} />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="dish-spice">Spice level</label>
            <select id="dish-spice" className="input" value={form.spice} onChange={set("spice")}>
              <option value={0}>Not spicy</option>
              <option value={1}>Mild</option>
              <option value={2}>Medium</option>
              <option value={3}>Very hot</option>
            </select>
          </div>
        </div>
        <div className="check-row">
          <label><input type="checkbox" checked={form.veg} onChange={set("veg")} /> Vegetarian</label>
          <label><input type="checkbox" checked={form.popular} onChange={set("popular")} /> Popular</label>
          <label><input type="checkbox" checked={form.available} onChange={set("available")} /> Available today</label>
        </div>

        <div className="form-actions">
          <button className="btn ghost" type="button" onClick={onCancel}>Cancel</button>
          <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Save dish"}</button>
        </div>
      </form>
    </section>
  );
}
