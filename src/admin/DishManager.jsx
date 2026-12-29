/**
 * DishManager.jsx — visual dish catalog & 2-column Dish Studio editor.
 * Supports: Grid/Table views, real JPG/PNG/WebP upload, built-in photo library picker,
 * multi-photo gallery (up to 6 total), live Menu Card preview, filters, bulk actions & toasts.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  PiPlus, PiMagnifyingGlass, PiSquaresFour, PiRows, PiStar, PiStarFill,
  PiPencilSimple, PiCopy, PiTrash, PiUploadSimple, PiImages, PiArrowLeft,
  PiX, PiFire, PiLeaf, PiCheckCircle, PiProhibit, PiForkKnife, PiCamera, PiClock, PiTag,
} from "react-icons/pi";
import { api } from "../lib/api.js";
import { useApp } from "../store/AppStore.jsx";
import { categories, placeholderFor, labelFor } from "../constants.js";
import { useToast } from "./toast.jsx";
import { ExportBar } from "./ExportBar.jsx";
import { ConfirmModal } from "./ConfirmModal.jsx";

const DISH_TAGS = ["Bestseller", "Chef Special", "Jain", "Vegan", "Gluten-Free", "New"];

const SORTERS = {
  name:      (a, b) => a.name.localeCompare(b.name),
  priceAsc:  (a, b) => a.price - b.price,
  priceDesc: (a, b) => b.price - a.price,
  popular:   (a, b) => Number(Boolean(b.popular)) - Number(Boolean(a.popular)) || a.name.localeCompare(b.name),
};

const PRICE_PRESETS = [99, 149, 199, 249, 299, 399];
const SPICE_OPTIONS = [[0, "None"], [1, "Mild"], [2, "Medium"], [3, "Hot"]];

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

const isValidPhotoUrl = url =>
  /^https:\/\//i.test(url) ||
  /^\/(photos|uploads|placeholders)\//.test(url);

export function DishManager({ canWrite, find = "" }) {
  const { menu, reload } = useApp();
  const toast = useToast();
  const [query, setQuery] = useState(find);
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState("name");
  const [state, setState] = useState("any");
  const [view, setView] = useState("grid");
  const [picked, setPicked] = useState(() => new Set());
  const [editing, setEditing] = useState(null); // null | "new" | { dish, focusPhoto? }
  const [confirmState, setConfirmState] = useState(null);

  const stats = useMemo(() => ({
    total: menu.length,
    available: menu.filter(d => d.available !== false).length,
    soldout: menu.filter(d => d.available === false).length,
    popular: menu.filter(d => d.popular).length,
  }), [menu]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return menu
      .filter(i => cat === "all" || i.category === cat)
      .filter(i => state === "any" || (state === "soldout" ? i.available === false : state === "available" ? i.available !== false : i.popular))
      .filter(i => !q || i.name.toLowerCase().includes(q) || i.description.toLowerCase().includes(q))
      .slice()
      .sort(SORTERS[sort]);
  }, [menu, query, cat, sort, state]);

  async function run(action, successText) {
    try {
      await action();
      await reload();
      if (successText) toast.success(successText);
    } catch (err) {
      toast.error(err.message || "Something went wrong.");
    }
  }

  const toggleAvailable = dish =>
    run(
      () => api(`/menu/${dish.id}/availability`, { method: "PATCH", body: { available: dish.available === false } }),
      dish.available === false ? `${dish.name} is back on the menu.` : `${dish.name} marked sold out.`
    );

  const togglePopular = dish =>
    run(
      () => api("/menu", { method: "POST", body: { ...dish, popular: !dish.popular } }),
      `${dish.name} ${dish.popular ? "removed from" : "added to"} popular.`
    );

  const togglePick = id => setPicked(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const allShownPicked = rows.length > 0 && rows.every(r => picked.has(r.id));
  const toggleAllShown = () => setPicked(allShownPicked ? new Set() : new Set(rows.map(r => r.id)));

  const bulk = (label, change) => {
    const chosen = menu.filter(d => picked.has(d.id));
    return run(async () => {
      await Promise.all(chosen.map(d => change(d)));
      setPicked(new Set());
    }, `${chosen.length} dish${chosen.length === 1 ? "" : "es"} ${label}.`);
  };

  const remove = dish => {
    setConfirmState({
      title: `Delete "${dish.name}"?`,
      message: "This removes the dish from your live website and QR menu. This cannot be undone.",
      confirmLabel: "Delete dish",
      onConfirm: () => {
        setConfirmState(null);
        run(() => api(`/menu/${dish.id}`, { method: "DELETE", body: {} }), `${dish.name} deleted.`);
      },
    });
  };

  if (editing) {
    const initial = editing === "new" ? null : (editing.dish || editing);
    const focusPhoto = Boolean(editing?.focusPhoto);
    return (
      <DishForm
        initial={initial}
        focusPhoto={focusPhoto}
        onCancel={() => setEditing(null)}
        onSaved={async name => {
          setEditing(null);
          await reload();
          toast.success(`${name} saved to your live menu.`, "Dish saved");
        }}
      />
    );
  }

  return (
    <section aria-label="Dishes" className="admin-panel">
      <div className="stat-row dish-kpis">
        <button type="button" className={`stat-card dish-kpi ${state === "any" ? "is-active" : ""}`} onClick={() => setState("any")}>
          <PiForkKnife aria-hidden="true" /><span>Total dishes</span><b>{stats.total}</b>
        </button>
        <button type="button" className={`stat-card dish-kpi kpi-ok ${state === "available" ? "is-active" : ""}`} onClick={() => setState("available")}>
          <PiCheckCircle aria-hidden="true" /><span>Available</span><b>{stats.available}</b>
        </button>
        <button type="button" className={`stat-card dish-kpi kpi-warn ${state === "soldout" ? "is-active" : ""}`} onClick={() => setState("soldout")}>
          <PiProhibit aria-hidden="true" /><span>Sold out</span><b>{stats.soldout}</b>
        </button>
        <button type="button" className={`stat-card dish-kpi kpi-star ${state === "popular" ? "is-active" : ""}`} onClick={() => setState("popular")}>
          <PiStarFill aria-hidden="true" /><span>Popular</span><b>{stats.popular}</b>
        </button>
      </div>

      <div className="admin-toolbar dish-toolbar">
        <a className="btn ghost" href="/print-menu" target="_blank" rel="noreferrer">Print menu</a>
        <div className="search-field">
          <PiMagnifyingGlass aria-hidden="true" />
          <label htmlFor="dish-search" className="sr-only">Search dishes</label>
          <input id="dish-search" className="input" type="search" placeholder="Search dishes or ingredients…" value={query} onChange={e => setQuery(e.target.value)} />
        </div>
        <select id="dish-cat" className="input" aria-label="Filter by category" value={cat} onChange={e => setCat(e.target.value)}>
          {categories.map(c => <option key={c} value={c}>{c === "all" ? "All cuisines" : labelFor(c)}</option>)}
        </select>
        <select id="dish-state" className="input" aria-label="Filter by status" value={state} onChange={e => setState(e.target.value)}>
          <option value="any">Any status</option>
          <option value="available">Available</option>
          <option value="soldout">Sold out</option>
          <option value="popular">Popular</option>
        </select>
        <select id="dish-sort" className="input" aria-label="Sort dishes" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="name">Name A–Z</option>
          <option value="priceAsc">Price: Low → High</option>
          <option value="priceDesc">Price: High → Low</option>
          <option value="popular">Popular first</option>
        </select>
        <div className="view-toggle" role="group" aria-label="Layout view">
          <button type="button" className={view === "grid" ? "on" : undefined} onClick={() => setView("grid")} title="Photo grid" aria-label="Grid view"><PiSquaresFour /></button>
          <button type="button" className={view === "table" ? "on" : undefined} onClick={() => setView("table")} title="Table list" aria-label="Table view"><PiRows /></button>
        </div>
        {canWrite && (
          <button className="btn dish-add-btn" onClick={() => setEditing("new")}>
            <PiPlus aria-hidden="true" /> Add dish
          </button>
        )}
      </div>

      {picked.size > 0 && (
        <div className="admin-toolbar bulk-bar" role="group" aria-label="Bulk actions">
          <span><strong>{picked.size}</strong> selected</span>
          <button className="btn ghost small" onClick={() => bulk("marked sold out", d => api(`/menu/${d.id}/availability`, { method: "PATCH", body: { available: false } }))}>Mark sold out</button>
          <button className="btn ghost small" onClick={() => bulk("marked available", d => api(`/menu/${d.id}/availability`, { method: "PATCH", body: { available: true } }))}>Mark available</button>
          {canWrite && <button className="btn ghost small" onClick={() => bulk("set as popular", d => api("/menu", { method: "POST", body: { ...d, popular: true } }))}>Set popular</button>}
          {canWrite && (
            <button
              className="btn danger small"
              onClick={() => setConfirmState({
                title: `Delete ${picked.size} dish${picked.size === 1 ? "" : "es"}?`,
                message: "Selected dishes will be removed permanently from your live menu.",
                confirmLabel: "Delete selected",
                onConfirm: () => {
                  setConfirmState(null);
                  bulk("deleted", d => api(`/menu/${d.id}`, { method: "DELETE", body: {} }));
                },
              })}
            >
              Delete selected
            </button>
          )}
          <button className="btn ghost small" onClick={() => setPicked(new Set())}>Clear</button>
        </div>
      )}

      <div className="result-row">
        <p className="result-count">Showing <strong>{rows.length}</strong> of {menu.length} dishes</p>
        <div className="row-actions" style={{ alignItems: "center" }}>
          {view === "grid" && rows.length > 0 && (
            <label className="check"><input type="checkbox" checked={allShownPicked} onChange={toggleAllShown} /> Select all shown</label>
          )}
          {rows.length > 0 && <ExportBar name="menu-dishes" rows={rows.map(d => ({ id: d.id, sku: d.sku || "", name: d.name, category: d.category, price: d.price, veg: d.veg !== false ? "yes" : "no", prep_mins: d.prep_mins || 0, calories: d.calories || 0, available: d.available !== false ? "yes" : "no", popular: d.popular ? "yes" : "no", tags: (d.tags || []).join("; ") }))} />}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="empty-state">
          <PiForkKnife aria-hidden="true" />
          <h3>No dishes match</h3>
          <p>Try clearing your search or filters, or add a brand new dish.</p>
          {canWrite && <button className="btn" onClick={() => setEditing("new")}><PiPlus aria-hidden="true" /> Add dish</button>}
        </div>
      ) : view === "grid" ? (
        <div className="dish-grid">
          {rows.map(dish => {
            const soldOut = dish.available === false;
            const photoCount = Array.isArray(dish.images) ? dish.images.length : 1;
            return (
              <article key={dish.id} className={`dish-card-admin${soldOut ? " is-unavailable" : ""}${picked.has(dish.id) ? " is-picked" : ""}`}>
                <div className="dca-media">
                  <img
                    src={dish.image || placeholderFor(dish.category)}
                    alt={dish.name}
                    loading="lazy"
                    onError={e => { e.currentTarget.src = "/placeholders/dish-default.svg"; }}
                  />
                  <label className="dca-check" aria-label={`Select ${dish.name}`}>
                    <input type="checkbox" checked={picked.has(dish.id)} onChange={() => togglePick(dish.id)} />
                  </label>
                  <button
                    type="button"
                    className={`dca-star${dish.popular ? " on" : ""}`}
                    disabled={!canWrite}
                    onClick={() => togglePopular(dish)}
                    aria-label={dish.popular ? `Remove ${dish.name} from popular` : `Mark ${dish.name} popular`}
                    title={dish.popular ? "Popular" : "Mark popular"}
                  >
                    {dish.popular ? <PiStarFill /> : <PiStar />}
                  </button>
                  {photoCount > 1 && <span className="dca-photos"><PiImages aria-hidden="true" /> {photoCount}</span>}
                  <span className={`dca-status ${soldOut ? "off" : "on"}`}>{soldOut ? "Sold out" : "Live"}</span>
                </div>
                <div className="dca-body">
                  <div className="dca-top">
                    <span className="dca-cat">{labelFor(dish.category)}</span>
                    <b className="dca-price">₹{dish.price}</b>
                  </div>
                  <h3>
                    <span className={`veg-dot ${dish.veg === false ? "nonveg" : "veg"}`} title={dish.veg === false ? "Non-veg" : "Vegetarian"} />
                    {dish.name}
                  </h3>
                  {(dish.prep_mins > 0 || dish.sku || (dish.tags && dish.tags.length > 0)) && (
                    <div className="dca-meta-chips">
                      {dish.prep_mins > 0 && <span className="meta-chip"><PiClock aria-hidden="true" /> {dish.prep_mins}m</span>}
                      {dish.sku && <span className="meta-chip">{dish.sku}</span>}
                      {(dish.tags || []).slice(0, 2).map(t => <span key={t} className="meta-chip tag">{t}</span>)}
                    </div>
                  )}
                  <p>{dish.description}</p>
                  <div className="dca-actions">
                    <button className={`pill ${soldOut ? "pill-off" : "pill-on"}`} onClick={() => toggleAvailable(dish)}>
                      {soldOut ? "Sold out" : "Available"}
                    </button>
                    {canWrite && (
                      <div className="dca-btns">
                        <button className="icon-chip" onClick={() => setEditing({ dish, focusPhoto: true })} title="Upload or change photo" aria-label={`Upload photo for ${dish.name}`}><PiCamera /></button>
                        <button className="icon-chip" onClick={() => setEditing(dish)} title="Edit dish" aria-label={`Edit ${dish.name}`}><PiPencilSimple /></button>
                        <button className="icon-chip" onClick={() => setEditing({ ...dish, id: "", popular: false })} title="Duplicate dish" aria-label={`Duplicate ${dish.name}`}><PiCopy /></button>
                        <button className="icon-chip danger" onClick={() => remove(dish)} title="Delete dish" aria-label={`Delete ${dish.name}`}><PiTrash /></button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Dishes table">
          <table className="admin-table dish-table">
            <thead>
              <tr>
                <th scope="col"><input type="checkbox" checked={allShownPicked} onChange={toggleAllShown} aria-label="Select all dishes shown" /></th>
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
                  <td><input type="checkbox" checked={picked.has(dish.id)} onChange={() => togglePick(dish.id)} aria-label={`Select ${dish.name}`} /></td>
                  <td>
                    <div className="dish-cell">
                      <img src={dish.image || placeholderFor(dish.category)} alt="" width="48" height="48" onError={e => { e.currentTarget.src = "/placeholders/dish-default.svg"; }} />
                      <div>
                        <strong>{dish.name}</strong>
                        <small className="cell-sub">{dish.veg === false ? "Non-veg" : "Veg"}{dish.images?.length > 1 ? ` · ${dish.images.length} photos` : ""}</small>
                      </div>
                    </div>
                  </td>
                  <td>{labelFor(dish.category)}</td>
                  <td><strong>₹{dish.price}</strong></td>
                  <td>
                    <input type="checkbox" checked={Boolean(dish.popular)} disabled={!canWrite} onChange={() => togglePopular(dish)} aria-label={`Popular: ${dish.name}`} />
                  </td>
                  <td>
                    <button className={`pill ${dish.available === false ? "pill-off" : "pill-on"}`} onClick={() => toggleAvailable(dish)}>
                      {dish.available === false ? "Sold out" : "Available"}
                    </button>
                  </td>
                  <td>
                    {canWrite && (
                      <div className="row-actions">
                        <button className="btn ghost small" onClick={() => setEditing(dish)}>Edit</button>
                        <button className="btn ghost small" onClick={() => setEditing({ ...dish, id: "", popular: false })}>Duplicate</button>
                        <button className="btn ghost small danger" onClick={() => remove(dish)}>Delete</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        danger
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </section>
  );
}

/** 2-column Dish Studio with real photo upload, built-in library picker, ERP metadata & live preview card. */
function DishForm({ initial, focusPhoto, onCancel, onSaved }) {
  const { settings } = useApp();
  const toast = useToast();
  const fileRef = useRef(null);
  const extraFileRef = useRef(null);
  const photoBoxRef = useRef(null);
  const [form, setForm] = useState({
    id: initial?.id || "",
    name: initial?.name || "",
    category: initial?.category || "snacks",
    price: initial?.price ?? "",
    description: initial?.description || "",
    image: initial?.image && !initial.image.startsWith("/placeholders/") ? initial.image : "",
    extras: Array.isArray(initial?.images)
      ? initial.images.filter(u => u && u !== initial.image && !u.startsWith("/placeholders/")).slice(0, 5)
      : [],
    popular: Boolean(initial?.popular),
    available: initial ? initial.available !== false : true,
    veg: initial ? initial.veg !== false : true,
    spice: initial?.spice ?? 1,
    sku: initial?.sku || "",
    prep_mins: initial?.prep_mins ? String(initial.prep_mins) : (!initial?.id && settings.default_prep_mins ? String(settings.default_prep_mins) : ""),
    calories: initial?.calories ? String(initial.calories) : "",
    tax_rate: initial?.tax_rate !== undefined && initial.tax_rate !== -1 ? String(initial.tax_rate) : "-1",
    tags: Array.isArray(initial?.tags) ? initial.tags : [],
    story: initial?.story || "",
    ingredients: initial?.ingredients || "",
    allergens: initial?.allergens || "",
    serving: initial?.serving || "",
  });
  const [extraUrl, setExtraUrl] = useState("");
  const [pickerTarget, setPickerTarget] = useState(null); // null | "main" | "extra"
  const [uploading, setUploading] = useState(false);
  const [dragOn, setDragOn] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (focusPhoto && photoBoxRef.current) {
      photoBoxRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [focusPhoto]);

  const toggleTag = tag => setForm(f => ({
    ...f,
    tags: f.tags.includes(tag) ? f.tags.filter(t => t !== tag) : [...f.tags, tag],
  }));

  const set = key => e => {
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm(f => ({ ...f, [key]: value }));
  };

  async function uploadPhoto(file, target) {
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      toast.error("Please select a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error("Image must be under 4 MB.");
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await api("/admin/upload", { method: "POST", body: { dataUrl } });
      if (target === "main") {
        setForm(f => ({ ...f, image: res.url }));
      } else {
        setForm(f => (f.extras.length >= 5 ? f : { ...f, extras: [...new Set([...f.extras, res.url])] }));
      }
      toast.success("Photo uploaded.");
    } catch (err) {
      toast.error(err.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function addExtraUrl() {
    const u = extraUrl.trim();
    if (!u) return;
    if (!isValidPhotoUrl(u)) {
      toast.error("Use an https:// link, /photos/..., or upload a photo.");
      return;
    }
    if (form.extras.length >= 5) {
      toast.warning("Maximum 5 extra photos per dish.");
      return;
    }
    setForm(f => ({ ...f, extras: [...new Set([...f.extras, u])] }));
    setExtraUrl("");
  }

  function validate() {
    if (!form.name.trim()) return "Dish name is required.";
    const price = Number(form.price);
    if (form.price === "" || !Number.isInteger(price) || price < 0 || price > 100000) {
      return "Price must be a whole number between 0 and 100000.";
    }
    if (!form.description.trim()) return "Short description is required.";
    if (form.image && !isValidPhotoUrl(form.image.trim())) {
      return "Main photo must be uploaded, chosen from library, or start with https://.";
    }
    if (form.extras.some(u => !isValidPhotoUrl(u))) {
      return "One of the extra photos has an invalid link.";
    }
    return "";
  }

  async function submit(e) {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      toast.error(problem, "Check dish details");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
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
        sku: form.sku.trim(),
        prep_mins: form.prep_mins === "" ? 0 : Math.max(0, Number(form.prep_mins) || 0),
        calories: form.calories === "" ? 0 : Math.max(0, Number(form.calories) || 0),
        tax_rate: Number(form.tax_rate),
        tags: form.tags,
        story: form.story.trim(),
        ingredients: form.ingredients.trim(),
        allergens: form.allergens.trim(),
        serving: form.serving.trim(),
        image: form.image.trim() || placeholderFor(form.category),
        images: form.extras.slice(0, 5),
      };
      await api("/menu", { method: "POST", body });
      await onSaved(body.name);
    } catch (err) {
      setError(err.message);
      toast.error(err.message, "Could not save dish");
    } finally {
      setBusy(false);
    }
  }

  const previewImg = form.image.trim() || placeholderFor(form.category);

  return (
    <section aria-label={initial ? "Edit dish" : "Add dish"} className="admin-panel dish-studio">
      <div className="studio-head">
        <button type="button" className="btn ghost small" onClick={onCancel}>
          <PiArrowLeft aria-hidden="true" /> Back to menu
        </button>
        <h2>{initial ? (initial.id ? `Edit ${initial.name}` : `Duplicate: ${initial.name}`) : "Add a new dish"}</h2>
      </div>

      {error && <div className="notice bad" role="alert">{error}</div>}

      <form onSubmit={submit} noValidate className="studio-grid">
        <div className="studio-main card">
          <h3>Basic details</h3>
          <div className="field">
            <label htmlFor="dish-name">Dish name *</label>
            <input id="dish-name" className="input" maxLength={80} placeholder="e.g. Paneer Tikka Masala" value={form.name} onChange={set("name")} required />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="dish-category">Cuisine / category *</label>
              <select id="dish-category" className="input" value={form.category} onChange={set("category")}>
                {categories.filter(c => c !== "all").map(c => <option key={c} value={c}>{labelFor(c)}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="dish-price">Price (₹) *</label>
              <input id="dish-price" className="input" type="number" min="0" max="100000" step="1" placeholder="199" value={form.price} onChange={set("price")} required />
              <div className="preset-row">
                {PRICE_PRESETS.map(p => (
                  <button type="button" key={p} className={Number(form.price) === p ? "on" : undefined} onClick={() => setForm(f => ({ ...f, price: String(p) }))}>₹{p}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="field">
            <label htmlFor="dish-desc">Description *</label>
            <textarea id="dish-desc" className="input" rows={3} maxLength={400} placeholder="Crisp, smoky, freshly cooked to order…" value={form.description} onChange={set("description")} required />
            <small className="hint">{form.description.length}/400 characters</small>
          </div>

          <div className="field-row">
            <div className="field">
              <label>Dietary type</label>
              <div className="seg-row" role="group" aria-label="Dietary type">
                <button type="button" className={form.veg ? "on veg" : undefined} onClick={() => setForm(f => ({ ...f, veg: true }))}><PiLeaf aria-hidden="true" /> Vegetarian</button>
                <button type="button" className={!form.veg ? "on nonveg" : undefined} onClick={() => setForm(f => ({ ...f, veg: false }))}>Non-veg</button>
              </div>
            </div>
            <div className="field">
              <label>Spice level</label>
              <div className="seg-row" role="group" aria-label="Spice level">
                {SPICE_OPTIONS.map(([val, lbl]) => (
                  <button type="button" key={val} className={Number(form.spice) === val ? "on spice" : undefined} onClick={() => setForm(f => ({ ...f, spice: val }))}>
                    {val > 0 && <PiFire aria-hidden="true" />}{lbl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="check-row toggle-pills">
            <label><input type="checkbox" checked={form.available} onChange={set("available")} /> Available today</label>
            <label><input type="checkbox" checked={form.popular} onChange={set("popular")} /> Featured / Popular</label>
          </div>

          <div className="studio-subhead"><PiTag aria-hidden="true" /> Dietary &amp; highlight tags</div>
          <div className="seg-row" role="group" aria-label="Dish tags" style={{ marginBottom: 14 }}>
            {DISH_TAGS.map(tag => (
              <button
                key={tag}
                type="button"
                className={form.tags.includes(tag) ? "on accent" : undefined}
                aria-pressed={form.tags.includes(tag)}
                onClick={() => toggleTag(tag)}
              >
                {tag}
              </button>
            ))}
          </div>

          <div className="field-row four-col">
            <div className="field">
              <label htmlFor="dish-sku">SKU / item code</label>
              <div className="url-row">
                <input id="dish-sku" className="input" maxLength={32} placeholder="e.g. PNR-01" value={form.sku} onChange={set("sku")} />
                <button
                  type="button"
                  className="btn ghost small"
                  style={{ flex: "none" }}
                  onClick={() => {
                    const prefix = (form.name || form.category || "DSH").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase().padEnd(3, "X");
                    setForm(f => ({ ...f, sku: `${prefix}-${Math.floor(100 + Math.random() * 899)}` }));
                  }}
                >
                  Auto
                </button>
              </div>
            </div>
            <div className="field">
              <label htmlFor="dish-prep">Prep time (mins)</label>
              <input id="dish-prep" className="input" type="number" min="0" max="240" step="1" placeholder="15" value={form.prep_mins} onChange={set("prep_mins")} />
            </div>
            <div className="field">
              <label htmlFor="dish-cal">Calories (kcal)</label>
              <input id="dish-cal" className="input" type="number" min="0" max="5000" step="1" placeholder="420" value={form.calories} onChange={set("calories")} />
            </div>
            <div className="field">
              <label htmlFor="dish-tax">GST slab override</label>
              <select id="dish-tax" className="input" value={form.tax_rate} onChange={set("tax_rate")}>
                <option value="-1">Store default</option>
                <option value="0">0% Exempt</option>
                <option value="5">5% GST</option>
                <option value="12">12% GST</option>
                <option value="18">18% GST</option>
              </select>
            </div>
          </div>

          <details className="studio-details" open={Boolean(form.story || form.ingredients || form.allergens || form.serving)}>
            <summary>Story, ingredients, allergens &amp; serving (optional)</summary>
            <div className="details-body">
              {[
                ["story", "Chef's story (shown on the dish page)"],
                ["ingredients", "Ingredients (comma separated)"],
                ["allergens", "Allergens (e.g. Dairy, Nuts, Gluten)"],
                ["serving", "Serving size / pairing"],
              ].map(([key, label]) => (
                <div className="field" key={key}>
                  <label htmlFor={`dish-${key}`}>{label}</label>
                  <textarea id={`dish-${key}`} className="input" rows={2} maxLength={400} value={form[key]} onChange={set(key)} />
                </div>
              ))}
            </div>
          </details>
        </div>

        <div className="studio-side">
          <div className="card preview-card">
            <h3>Live menu preview</h3>
            <div className="preview-dish">
              <div className="preview-media">
                <img src={previewImg} alt="" onError={e => { e.currentTarget.src = "/placeholders/dish-default.svg"; }} />
                {form.popular && <span className="preview-badge">Popular</span>}
                {!form.available && <span className="preview-badge sold">Sold out</span>}
              </div>
              <div className="preview-body">
                <div className="preview-top">
                  <span className={`veg-dot ${form.veg ? "veg" : "nonveg"}`} />
                  <span className="preview-cat">{labelFor(form.category)}</span>
                  <span className="preview-heat">{"🌶".repeat(Number(form.spice) || 0)}</span>
                </div>
                <h4>{form.name.trim() || "Your dish name"}</h4>
                {form.tags.length > 0 && (
                  <div className="dca-meta-chips" style={{ marginBottom: 6 }}>
                    {form.tags.slice(0, 3).map(t => <span key={t} className="meta-chip tag">{t}</span>)}
                    {Number(form.prep_mins) > 0 && <span className="meta-chip">{form.prep_mins}m</span>}
                  </div>
                )}
                <p>{form.description.trim() || "Your description will appear here for guests browsing the menu."}</p>
                <strong>₹{form.price !== "" ? form.price : "0"}</strong>
              </div>
            </div>
          </div>

          <div className={`card photo-card${focusPhoto ? " is-highlighted" : ""}`} ref={photoBoxRef}>
            <h3>Main photo (Upload JPG / PNG / WebP)</h3>
            <div
              className={`dropzone${dragOn ? " drag" : ""}`}
              onDragOver={e => { e.preventDefault(); setDragOn(true); }}
              onDragLeave={() => setDragOn(false)}
              onDrop={e => {
                e.preventDefault();
                setDragOn(false);
                uploadPhoto(e.dataTransfer.files?.[0], "main");
              }}
            >
              <PiUploadSimple aria-hidden="true" />
              <p>{uploading ? "Uploading photo…" : "Drag & drop JPG, PNG or WebP (max 4 MB)"}</p>
              <div className="row-actions" style={{ justifyContent: "center" }}>
                <button type="button" className="btn small" disabled={uploading} onClick={() => fileRef.current?.click()}>Upload photo</button>
                <button type="button" className="btn ghost small" onClick={() => setPickerTarget("main")}><PiImages aria-hidden="true" /> Choose from library</button>
              </div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => { uploadPhoto(e.target.files?.[0], "main"); e.target.value = ""; }} />
            </div>
            <div className="field" style={{ marginTop: 12, marginBottom: 0 }}>
              <label htmlFor="dish-image">Or paste photo link</label>
              <div className="url-row">
                <input id="dish-image" className="input" type="text" placeholder="https://... or /photos/..." value={form.image} onChange={set("image")} />
                {form.image && <button type="button" className="btn ghost small" onClick={() => setForm(f => ({ ...f, image: "" }))} aria-label="Clear main photo">Clear</button>}
              </div>
            </div>
          </div>

          <div className="card photo-card">
            <div className="section-head" style={{ marginBottom: 10 }}>
              <h3 style={{ margin: 0 }}>Extra gallery photos ({form.extras.length}/5)</h3>
            </div>
            {form.extras.length > 0 && (
              <div className="extras-strip">
                {form.extras.map(u => (
                  <div key={u} className="extra-thumb">
                    <img src={u} alt="" onError={e => { e.currentTarget.src = "/placeholders/dish-default.svg"; }} />
                    <button type="button" aria-label="Remove photo" onClick={() => setForm(f => ({ ...f, extras: f.extras.filter(x => x !== u) }))}><PiX /></button>
                  </div>
                ))}
              </div>
            )}
            <div className="row-actions" style={{ marginBottom: 10 }}>
              <button type="button" className="btn ghost small" disabled={uploading || form.extras.length >= 5} onClick={() => extraFileRef.current?.click()}><PiUploadSimple aria-hidden="true" /> Upload extra</button>
              <button type="button" className="btn ghost small" disabled={form.extras.length >= 5} onClick={() => setPickerTarget("extra")}><PiImages aria-hidden="true" /> From library</button>
              <input ref={extraFileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => { uploadPhoto(e.target.files?.[0], "extra"); e.target.value = ""; }} />
            </div>
            <div className="url-row">
              <input className="input" type="text" placeholder="Add https:// photo URL…" value={extraUrl} onChange={e => setExtraUrl(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addExtraUrl(); } }} />
              <button type="button" className="btn ghost small" onClick={addExtraUrl}>Add</button>
            </div>
          </div>
        </div>

        <div className="studio-sticky-bar">
          <button className="btn ghost" type="button" onClick={onCancel}>Cancel</button>
          <button className="btn dish-save-btn" type="submit" disabled={busy || uploading}>
            {busy ? "Saving dish…" : initial?.id ? "Save changes" : "Publish dish"}
          </button>
        </div>
      </form>

      {pickerTarget && (
        <PhotoPickerModal
          onClose={() => setPickerTarget(null)}
          onPick={url => {
            if (pickerTarget === "main") {
              setForm(f => ({ ...f, image: url }));
            } else {
              setForm(f => (f.extras.length >= 5 ? f : { ...f, extras: [...new Set([...f.extras, url])] }));
            }
            setPickerTarget(null);
            toast.success("Photo selected.");
          }}
        />
      )}
    </section>
  );
}

function PhotoPickerModal({ onPick, onClose }) {
  const [lib, setLib] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api("/admin/photos").then(setLib).catch(e => setErr(e.message));
  }, []);
  const all = lib ? [...lib.uploads, ...lib.main, ...lib.gallery] : [];

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Choose a dish photo" onClick={onClose}>
      <div className="picker-modal card" onClick={e => e.stopPropagation()}>
        <div className="picker-head">
          <h3>Photo library ({all.length})</h3>
          <button type="button" className="topbar-icon-btn" onClick={onClose} aria-label="Close picker"><PiX /></button>
        </div>
        {err && <p className="notice bad">{err}</p>}
        {!lib && !err && <p>Loading restaurant photos…</p>}
        {lib && (
          <div className="picker-grid">
            {all.map(url => (
              <button type="button" key={url} className="picker-item" onClick={() => onPick(url)}>
                <img src={url} alt="" loading="lazy" />
                <span>{url.split("/").pop()}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
