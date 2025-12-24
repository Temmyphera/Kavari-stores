import { useState, useMemo, useEffect } from "react";
import "../styles.css";
import ReceiptModal from "./ReceiptModal.jsx";
import Store from "./Store.jsx";
import logo from "../assets/logo.png"; // <-- ensure path is correct
import db, { supabase } from "../lib/supabaseHelpers";

/**
 * Dashboard.jsx
 * Full updated admin dashboard:
 * - Product supports: name, qty, bulkCost, salePerUnit, image (URL), colors (comma separated)
 * - Orders: mark delivered/pending, convert to sales (without double-reducing stock)
 * - WhatsApp contact link
 * - Uses localStorage for persistence
 */

export default function Dashboard({ onLogout, adminUser: adminUserProp }) {
  /* ---------- Persistence states ---------- */
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [history, setHistory] = useState([]);
  const [orders, setOrders] = useState([]);

  /* ---------- UI states ---------- */
  const [view, setView] = useState("dashboard"); // dashboard | store | orders
  const [showProductModal, setShowProductModal] = useState(false);
  const [showSaleModal, setShowSaleModal] = useState(false);
  const [viewOrder, setViewOrder] = useState(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [receiptSale, setReceiptSale] = useState(null);
  const [toast, setToast] = useState(null);
  const [adminUser, setAdminUser] = useState(adminUserProp || null); // current signed-in admin info
  // keep local adminUser in sync with prop updates from App
  useEffect(() => {
    setAdminUser(adminUserProp || null);
  }, [adminUserProp]);
  const [showMigrationsModal, setShowMigrationsModal] = useState(false);

  /* product form: added image, colors */
  const [productForm, setProductForm] = useState({
    id: null,
    name: "",
    quantity: "",
    bulkCost: "",
    salePerUnit: "",
    image: "",
    colors: "" // comma-separated
  });

  const [saleForm, setSaleForm] = useState({ productId: "", quantity: "" });
  const [categories, setCategories] = useState([]);

  /* ---------- Sync to localStorage ---------- */
  // Helper: sanitize product objects to avoid storing large binary/data URLs in localStorage
  const sanitizeProductsForStorage = (prods) => {
    return (prods || []).map(p => {
      const { cover_file, gallery_files, galleryPreviews, gallery, coverPreview, cover_url, image, metadata, ...rest } = p || {};
      // keep only lightweight fields for local cache; preserve a cover_url if available
      return {
        ...rest,
        cover_url: cover_url || image || null,
        // include basic metadata like sku if present but avoid embedding large objects
        metadata: metadata && metadata.sku ? { sku: metadata.sku } : undefined
      };
    });
  };

  function safeLocalSet(key, data, sanitizer) {
    try {
      const payload = sanitizer ? JSON.stringify(sanitizer(data)) : JSON.stringify(data);
      localStorage.setItem(key, payload);
    } catch (err) {
      console.warn('Failed to persist', key, err);
      try {
        // fallback to sessionStorage for this session
        const payload = sanitizer ? JSON.stringify(sanitizer(data)) : JSON.stringify(data);
        sessionStorage.setItem(key, payload);
        setToast('Local storage full — using session storage as fallback');
      } catch (e) {
        console.warn('Session storage fallback failed', e);
        setToast('Storage full — some local data may not be saved. Consider clearing local storage.');
      }
    }
  }

  useEffect(() => safeLocalSet('products', products, sanitizeProductsForStorage), [products]);
  useEffect(() => safeLocalSet('sales', sales), [sales]);
  useEffect(() => safeLocalSet('history', history), [history]);
  useEffect(() => safeLocalSet('orders', orders), [orders]);

  /* ---------- Stats ---------- */
  const totalStock = useMemo(() => products.reduce((s, p) => s + Number(p.quantity || 0), 0), [products]);
  const totalValue = useMemo(() => products.reduce((s, p) => s + Number(p.bulkCost || 0), 0), [products]);
  const totalRevenue = useMemo(() => sales.reduce((s, r) => s + Number(r.amount || 0), 0), [sales]);
  const totalProfit = useMemo(() => sales.reduce((s, r) => s + Number(r.profit || 0), 0), [sales]);

  const formatNGN = (n) => `₦${Number(n || 0).toLocaleString()}`;
  const today = () => new Date().toISOString().slice(0, 10);

  /* ---------- small helpers ---------- */
  function showToast(msg, t = 1800) {
    setToast(msg);
    setTimeout(() => setToast(null), t);
  }

  // Load products and categories from Supabase on mount
  useEffect(() => {
    let mounted = true;
    let unsub = null;

    (async () => {
      try {
        const [prods, cats, ords, sals, archives] = await Promise.all([
          db.fetchProducts(),
          db.fetchCategories(),
          db.fetchOrders(),
          db.fetchSales(),
          db.fetchArchives()
        ]);

        if (!mounted) return;
        setProducts((prods || []).map(p => ({ ...p, quantity: Number(p.quantity || 0) })));
        setCategories(cats || []);
        setOrders(ords || []);
        setSales(sals || []);
        setHistory(archives || []);
      } catch (err) {
        console.error("Supabase load error", err);
        try { console.error('Supabase error details:', JSON.stringify(err, Object.getOwnPropertyNames(err))); } catch (e) {}
        setToast("Failed to load data from Supabase: " + (err?.message || 'See console for details'));
      }

      // auth/session
      try {
        if (supabase?.auth?.getUser) {
          const { data } = await supabase.auth.getUser();
          if (mounted) setAdminUser(data?.user || null);
        }
        if (typeof db.onAuthChange === "function") {
          unsub = db.onAuthChange((user) => setAdminUser(user || null));
        }
      } catch (err) {
        console.warn("Auth check failed", err);
      }
    })();

    return () => {
      mounted = false;
      if (typeof unsub === "function") unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global error handlers: surface uncaught errors and unhandled promise rejections
  useEffect(() => {
    const onError = (event) => {
      try {
        console.error('Global error caught:', event.error || event.message || event);
        setToast('An unexpected error occurred; check console for details');
      } catch (e) {}
    };
    const onRejection = (ev) => {
      try {
        console.error('Unhandled rejection:', ev.reason || ev);
        setToast('An unexpected error occurred (promise rejection); check console for details');
      } catch (e) {}
    };

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  const normalizeOrder = (o) => {
    if (!o) return null;
    if (o.customer) {
      return {
        ...o,
        customerName: o.customer.name || "",
        customerPhone: o.customer.phone || "",
        customerAddress: o.customer.address || "",
        items: o.items || [],
        status: o.status || "Pending"
      };
    }
    return {
      ...o,
      customerName: o.customerName || "",
      customerPhone: o.customerPhone || "",
      customerAddress: o.customerAddress || "",
      items: o.items || [],
      status: o.status || "Pending"
    };
  };

  const formatPhoneForWA = (raw) => {
    const fallback = "2347062262036";
    if (!raw) return fallback;
    let phone = String(raw).replace(/\D/g, "");
    if (phone.startsWith("0")) phone = "234" + phone.slice(1);
    if (phone.length < 9) return fallback;
    return phone;
  };

  /* ---------- Product CRUD ---------- */
  const openAddProduct = () => {
    setProductForm({ id: null, name: "", quantity: "", bulkCost: "", salePerUnit: "", coverPreview: "", coverFile: null, galleryFiles: [], galleryPreviews: [], description: "", isDiscount: false, discountPercent: 0, categoryId: null, colors: "" });
    setShowProductModal(true);
  };

  const openEditProduct = (p) => {
    setProductForm({
      id: p.id,
      name: p.name || "",
      quantity: p.quantity || "",
      bulkCost: p.bulk_cost || p.bulkCost || "",
      salePerUnit: p.sale_per_unit || p.salePerUnit || "",
      coverPreview: p.cover_url || "",
      coverFile: null,
      galleryFiles: [],
      galleryPreviews: (p.gallery || []),
      description: p.description || "",
      isDiscount: Boolean(p.is_discount),
      discountPercent: p.discount_percent || 0,
      categoryId: p.category_id || null,
      colors: (p.colors || []).join(", ")
    });
    setShowProductModal(true);
  };

  const saveProduct = async () => {
    const { id, name, quantity, bulkCost, salePerUnit, colors, coverFile, coverPreview, galleryFiles, description, isDiscount, discountPercent, categoryId } = productForm;
    if (!name || quantity === "" || bulkCost === "" || salePerUnit === "") {
      alert("Fill all required fields (name, quantity, bulk cost, sale per unit).");
      return;
    }

    // verify auth session before attempting DB writes
    try {
      const { data } = await supabase.auth.getSession();
      if (!data || !data.session) {
        alert("You are not signed in as admin. Please sign in again.");
        return;
      }
    } catch (err) {
      console.warn("Auth check failed", err);
      alert("Auth check failed. Please sign in again.");
      return;
    }

    const payload = {
      name,
      description: description || "",
      quantity: Number(quantity),
      bulk_cost: Number(bulkCost),
      sale_per_unit: Number(salePerUnit),
      is_discount: Boolean(isDiscount),
      discount_percent: Number(discountPercent || 0),
      category_id: categoryId || null,
      colors: colors ? colors.split(",").map(c => c.trim()).filter(Boolean) : []
    };

    // include files if any
    if (coverFile) payload.cover_file = coverFile;
    else if (coverPreview && coverPreview.startsWith("data:")) payload.cover_file = coverPreview;

    if (galleryFiles && galleryFiles.length) payload.gallery_files = galleryFiles;

    try {
      if (id) {
        const res = await db.updateProduct(id, payload);
        if (res.error) throw res.error;
        // update local state (useEffect will persist safely)
        const nextProds = products.map(p => p.id === res.id ? res : p);
        setProducts(nextProds);
        showToast("Product updated");
      } else {
        const res = await db.createProduct(payload);
        if (res.error) throw res.error;
        const nextProds2 = [res, ...products];
        setProducts(nextProds2);
        showToast("Product created");
      }
    } catch (err) {
      console.error('saveProduct error', err);
      // provide clearer message for RLS/auth issues with more details
      const details = (err && (err.message || err.error || err.reason || err.details || JSON.stringify(err))) || String(err);
      const low = (details || '').toLowerCase();
      if (low.includes('row-level') || low.includes('row level') || low.includes('permission') || low.includes('not authorized') || low.includes('privacy')) {
        alert("Failed to save product: it looks like a Row-Level Security or permission error. Ensure you are signed in as an admin and that RLS policies allow authenticated inserts. Click 'Check connection' to run diagnostics and optional write tests; check console for full error details.");
      } else {
        alert("Failed to save product: " + details);
      }
      // always log full details
      try { console.error('Detailed error:', JSON.stringify(err, Object.getOwnPropertyNames(err))); } catch (e) { console.error(err); }
    }

    setShowProductModal(false);
  };

  const deleteProduct = async (id) => {
    if (!confirm("Delete this product?")) return;
    try {
      await db.deleteProduct(id);
      const next = products.filter(p => p.id !== id);
      setProducts(next);
      setSales(sales.filter(s => s.productId !== id));
      showToast("Product deleted");
    } catch (err) {
      console.error(err);
      alert("Failed to delete product: " + (err.message || err));
    }
  };

  const handleCoverFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setProductForm(prev => ({ ...prev, coverPreview: reader.result, coverFile: file }));
    };
    reader.readAsDataURL(file);
  };

  const handleGalleryFilesChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const previews = [];
    files.forEach(f => {
      const reader = new FileReader();
      reader.onload = () => {
        previews.push(reader.result);
        // update when all loaded
        if (previews.length === files.length) {
          setProductForm(prev => ({ ...prev, galleryFiles: files, galleryPreviews: previews }));
        }
      };
      reader.readAsDataURL(f);
    });
  };

  /* ---------- Manual sale ---------- */
  const openAddSale = () => {
    setSaleForm({ productId: "", quantity: "" });
    setShowSaleModal(true);
  };

  const saveSale = async () => {
    const pid = Number(saleForm.productId), qty = Number(saleForm.quantity);
    if (!pid || !qty) { alert("Select product and quantity"); return; }

    const prod = products.find(p => p.id === pid);
    if (!prod) { alert("Product not found"); return; }
    if (qty > prod.quantity) { alert("Not enough stock"); return; }

    const costPerUnit = (Number(prod.bulk_cost || prod.bulkCost || 0) / Math.max(Number(prod.quantity || 1), 1));
    const amount = qty * Number(prod.sale_per_unit || prod.salePerUnit || 0);
    const profit = qty * ((Number(prod.sale_per_unit || prod.salePerUnit || 0)) - costPerUnit);

    const saleRecord = { product_id: pid, name: prod.name, qty, amount, profit, date: today() };

    try {
      // persist sale to DB
      const created = await db.createSalesBulk([saleRecord]);
      // created is an array of created sales
      const createdSale = (created && created[0]) || { ...saleRecord, id: Date.now() };
      setSales([createdSale, ...sales]);
      const updated = products.map(p => p.id === pid ? { ...p, quantity: p.quantity - qty } : p);
      setProducts(updated);

      setReceiptSale(createdSale);
      setShowSaleModal(false);
      setShowReceipt(true);
      showToast("Sale recorded");

      // persist products locally for Store compatibility
      localStorage.setItem("products", JSON.stringify(products.map(p => p.id === pid ? { ...p, quantity: p.quantity - qty } : p)));

    } catch (err) {
      console.error("Save sale error", err);
      alert("Failed to record sale: " + (err.message || err));
    }
  };

  /* ---------- Archive ---------- */
  const archiveMonth = async () => {
    if (!confirm("Archive this month and clear sales?")) return;
    const monthSummary = {
      month: new Date().toLocaleString("default", { month: "long", year: "numeric" }),
      products: [...products],
      sales: [...sales],
      totalStock, totalValue, totalRevenue, totalProfit
    };

    try {
      const created = await db.createArchive({
        month: monthSummary.month,
        products: monthSummary.products,
        sales: monthSummary.sales,
        total_stock: monthSummary.totalStock,
        total_value: monthSummary.totalValue,
        total_revenue: monthSummary.totalRevenue,
        total_profit: monthSummary.totalProfit
      });

      if (created && created.error) {
        console.error('Create archive failed:', created.error);
        alert('Archive failed: ' + (created.error.message || created.error));
        return;
      }

      // clear sales (keep products intact to avoid deleting inventory)
      await db.deleteAllSales();
      setSales([]);

      // update history state
      const archives = await db.fetchArchives();
      setHistory(archives || []);

      showToast("Month archived");
    } catch (err) {
      console.error("Archive error", err);
      alert("Failed to archive month: " + (err.message || err));
    }
  };

  /* ---------- Orders ---------- */
  const markDelivered = async (orderId) => {
    const ord = orders.find(o => o.id === orderId);
    if (!ord) return;

    // avoid double-processing
    if (ord.status === "Delivered" && ord.stockAdjusted) {
      showToast("Order already processed");
      return;
    }

    const normalized = normalizeOrder(ord);

    // make a mutable copy of products so we can decrement stock immediately
    const updatedProducts = products.map(p => ({ ...p }));

    const saleRecords = (normalized.items || []).map(item => {
      const itemId = Number(item.id);
      const prod = updatedProducts.find(p => Number(p.id) === itemId) || updatedProducts.find(p => p.name === item.name) || {};

      const estimatedStockBefore = Math.max(Number(prod.quantity || 0) + Number(item.qty || 0), 1);
      const costPerUnit = Number(prod.bulk_cost || prod.bulkCost || 0) / estimatedStockBefore;
      const salePrice = Number(item.price || prod.sale_per_unit || prod.salePerUnit || 0);
      const amount = Number(item.qty || 0) * salePrice;
      const profit = (salePrice - costPerUnit) * Number(item.qty || 0);

      // reduce product quantity immediately if we matched a product
      if (prod && prod.id) {
        prod.quantity = Math.max(0, Number(prod.quantity || 0) - Number(item.qty || 0));
      }

      return {
        // DB fields
        order_id: normalized.id,
        date: normalized.date || today(),
        product_id: prod.id || (item.id ? Number(item.id) : null),
        name: item.name,
        qty: Number(item.qty || 0),
        amount,
        profit,
        customer: {
          name: normalized.customerName,
          phone: normalized.customerPhone,
          address: normalized.customerAddress
        },
        status: "Recorded"
      };
    });

    // optimistic UI update
    const newSales = [...saleRecords, ...sales];
    const updatedOrders = orders.map(o => o.id === orderId ? { ...o, status: "Delivered", stockAdjusted: true } : o);

    setProducts(updatedProducts);
    setSales(newSales);
    setOrders(updatedOrders);

    // persist changes to Supabase (products, sales, orders)
    try {
      // update products quantities (sequentially)
      for (const p of updatedProducts) {
        // update only if product existed in DB (has id)
        if (p.id != null) {
          await db.updateProduct(p.id, { quantity: p.quantity });
        }
      }

      // insert sales records to DB
      if (saleRecords.length) {
        await db.createSalesBulk(saleRecords);
      }

      // update order
      await db.updateOrder(orderId, { status: "Delivered", stock_adjusted: true });

      // keep compatibility in localStorage
      localStorage.setItem("products", JSON.stringify(updatedProducts));
      localStorage.setItem("sales", JSON.stringify(newSales));
      localStorage.setItem("orders", JSON.stringify(updatedOrders));

      setReceiptSale(saleRecords[0] || null);
      setShowReceipt(true);
      showToast("Order marked Delivered and moved to Sales");
    } catch (err) {
      console.error("Error persisting delivered order", err);
      showToast("Delivered: saved locally but failed to sync");
    }
  };

  const markPending = async (orderId) => {
    setOrders(orders.map(o => o.id === orderId ? { ...o, status: "Pending" } : o));
    try {
      await db.updateOrder(orderId, { status: "Pending" });
      showToast("Order marked Pending");
    } catch (err) {
      console.error(err);
      showToast("Failed to update order status");
    }
  };

  const removeOrder = async (orderId) => {
    if (!confirm("Delete this order?")) return;
    try {
      // soft-delete by setting status to Deleted
      await db.updateOrder(orderId, { status: "Deleted" });
      setOrders(orders.filter(o => o.id !== orderId));
      showToast("Order removed");
    } catch (err) {
      console.error(err);
      alert("Failed to remove order: " + (err.message || err));
    }
  };

  const openOrder = (o) => setViewOrder(normalizeOrder(o));
  const closeOrder = () => setViewOrder(null);

  /* ---------- JSX ---------- */
  return (
    <div className="container">
      {/* SIDEBAR */}
      <aside>
        <div className="sidebar-brand">
          <img src={logo} alt="logo" className="sidebar-logo" />
          <div style={{ marginLeft: 10 }}>
            <h1 style={{ margin: 0 }}>Kavari</h1>
            {adminUser ? <small style={{ color: '#cfd6db' }}>{adminUser.email}</small> : <small style={{ color: '#cfd6db' }}>Not signed in</small>}
          </div>
        </div>

        <div className="sidebar-buttons">
          <button className="sidebar-btn" onClick={() => setView("dashboard")}>Dashboard</button>
          <button className="sidebar-btn ghost-btn" onClick={() => setView("store")}>Customer Store</button>
          <button className="sidebar-btn ghost-btn" onClick={() => setView("orders")}>Orders</button>

          <div className="sidebar-spacer" />

          <button className="sidebar-action" onClick={openAddProduct}>+ Add Product</button>
          <button className="sidebar-action" onClick={openAddSale}>+ Record Sale</button>
          <button className="sidebar-action ghost" onClick={archiveMonth}>Archive Month</button>

          {/* Removed: 'Check connection' and 'Copy migration SQL' debug buttons per request */}
          <button className="sidebar-action ghost" onClick={() => {
            if (!confirm('Clear local cache (products, sales, orders, history, cart)? This will not affect server data.')) return;
            try {
              ['products','sales','orders','history','cart'].forEach(k => { localStorage.removeItem(k); sessionStorage.removeItem(k); });
              showToast('Local cache cleared');
              // also reload to ensure UI reflects cleared state
              setTimeout(() => window.location.reload(), 250);
            } catch (e) {
              console.warn('Clear cache failed', e);
              alert('Could not clear cache; check console.');
            }
          }}>Clear local cache</button>
          <button className="sidebar-action logout" onClick={() => onLogout && onLogout()}>Logout</button>
        </div>
      </aside>

      {/* MAIN */}
      <main className="main">
        {view === "store" && <Store />}

        {view === "orders" && (
          <div>
            <h2>Customer Orders</h2>
            {orders.length === 0 ? <p>No orders yet.</p> : (
              <div className="orders-list">
                {orders.map(o => {
                  const ord = normalizeOrder(o);
                  return (
                    <div key={ord.id} className="order-card">
                      <div className="order-head">
                        <h3>Order #{ord.id}</h3>
                        <span className={`status ${ord.status === "Delivered" ? "delivered" : "pending"}`}>{ord.status}</span>
                      </div>

                      <p><b>Name:</b> {ord.customerName || "—"}</p>
                      <p><b>Phone:</b> {ord.customerPhone || "—"}</p>
                      <p><b>Date:</b> {ord.date || "—"}</p>

                      <ul className="order-items">
                        {(ord.items || []).map((it, i) => (
                          <li key={i}>{it.name} × {it.qty} — ₦{Number(it.price || 0).toLocaleString()}</li>
                        ))}
                      </ul>

                      <p><b>Total:</b> ₦{Number(ord.total || 0).toLocaleString()}</p>

                      <div className="order-actions">
                        {ord.status !== "Delivered" ? (
                          <button className="primary" onClick={() => markDelivered(ord.id)}>Mark Delivered</button>
                        ) : (
                          <button className="ghost" onClick={() => markPending(ord.id)}>Mark Pending</button>
                        )}
                        <button className="ghost" onClick={() => openOrder(ord)}>View</button>
                        <a className="ghost" target="_blank" rel="noreferrer" href={`https://wa.me/${formatPhoneForWA(ord.customerPhone)}?text=${encodeURIComponent('Hello ' + (ord.customerName || '') + ', regarding your order #' + ord.id)}`}>WhatsApp</a>
                        <button className="delete-btn" onClick={() => removeOrder(ord.id)}>Delete</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {view === "dashboard" && (
          <>
            <h2>Products</h2>
            <div className="table-card">
              <table>
                <thead>
                  <tr><th>Product</th><th>Qty</th><th>Cost/Unit</th><th>Sale/Unit</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {products.map(p => (
                    <tr key={p.id}>
                      <td className="product-cell">
                        {(p.cover_url || p.image) ? <img src={p.cover_url || p.image} alt={p.name} className="table-thumb" /> : <div className="table-thumb placeholder" />}
                        <div>
                          <div className="product-name">{p.name}</div>
                          <div className="product-colors">
                            {(p.colors || []).slice(0,3).map((c,i) => <span key={i} className="color-chip">{c}</span>)}
                          </div>
                        </div>
                      </td>
                      <td>{p.quantity}</td>
                      <td>{formatNGN((Number(p.bulk_cost || p.bulkCost || 0) / Math.max(Number(p.quantity || 1),1)).toFixed(0))}</td>
                      <td>{formatNGN(p.sale_per_unit || p.salePerUnit)}</td>
                      <td>
                        <button className="edit-btn" onClick={() => openEditProduct(p)}>Edit</button>
                        <button className="delete-btn" onClick={() => deleteProduct(p.id)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                  {products.length === 0 && <tr><td colSpan="5">No products. Add one with "Add Product".</td></tr>}
                </tbody>
              </table>
            </div>

            <h2>Sales</h2>
            <div className="sales-list">
              {sales.map(s => (
                <div key={s.id} className="sale-item">
                  <div>{s.name} × {s.qty}</div>
                  <div>
                    {formatNGN(s.amount)} <small>{s.date}</small>
                    <div><b style={{color:"green"}}>Profit: {formatNGN(s.profit)}</b></div>
                  </div>
                </div>
              ))}
              {sales.length === 0 && <p>No sales recorded yet.</p>}
            </div>

            <h2>History</h2>
            <div className="sales-list">
              {history.map((h,i) => (
                <div key={i} className="sale-item" style={{flexDirection:"column", alignItems:"flex-start"}}>
                  <strong>{h.month}</strong>
                  <small>Stock: {h.totalStock} | Value: {formatNGN(h.totalValue)} | Revenue: {formatNGN(h.totalRevenue)} | Profit: {formatNGN(h.totalProfit)}</small>
                </div>
              ))}
            </div>
          </>
        )}
      </main>

      {/* Receipt modal */}
      <ReceiptModal isOpen={showReceipt} sale={receiptSale} onClose={() => setShowReceipt(false)} />

      {/* Product Modal */}
      {showProductModal && (
        <div className="modal-overlay" onClick={() => setShowProductModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{productForm.id ? "Edit Product" : "Add Product"}</h3>

            <input placeholder="Name (required)" value={productForm.name} onChange={e => setProductForm({...productForm, name: e.target.value})} />
            <input type="number" placeholder="Quantity (required)" value={productForm.quantity} onChange={e => setProductForm({...productForm, quantity: e.target.value})} />
            <input type="number" placeholder="Bulk Cost (required)" value={productForm.bulkCost} onChange={e => setProductForm({...productForm, bulkCost: e.target.value})} />
            <input type="number" placeholder="Sale Per Unit (required)" value={productForm.salePerUnit} onChange={e => setProductForm({...productForm, salePerUnit: e.target.value})} />

            {/* cover preview + upload */}
            {productForm.coverPreview && <img src={productForm.coverPreview} alt="preview" style={{ width: 80, height: 80, objectFit: "cover", borderRadius: 6, marginBottom: 8 }} />}
            <input type="file" accept="image/*" onChange={handleCoverFileChange} />

            {/* gallery upload (multiple) */}
            <div style={{ marginTop: 8 }}>
              <label style={{ fontSize: 12, color: '#666' }}>Gallery (optional)</label>
              <input type="file" accept="image/*" multiple onChange={handleGalleryFilesChange} />
              <div className="gallery-previews" style={{ marginTop: 8 }}>
                {(productForm.galleryPreviews || []).map((g, i) => <img key={i} src={g} alt={`g${i}`} style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6 }} />)}
              </div>
            </div>

            <textarea placeholder="Description (optional)" value={productForm.description} onChange={e => setProductForm({...productForm, description: e.target.value})} />

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="checkbox" checked={productForm.isDiscount} onChange={e => setProductForm({...productForm, isDiscount: e.target.checked})} /> Discount?
              </label>

              {productForm.isDiscount && (
                <input type="number" placeholder="Discount %" value={productForm.discountPercent} onChange={e => setProductForm({...productForm, discountPercent: e.target.value})} />
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
              <select value={productForm.categoryId || ''} onChange={e => setProductForm({...productForm, categoryId: e.target.value ? Number(e.target.value) : null})}>
                <option value="">Uncategorized</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input placeholder="Add category" onKeyDown={async (e) => { if (e.key === 'Enter') { const name = e.target.value.trim(); if (!name) return; const cat = await db.createCategory(name); setCategories([cat, ...categories]); e.target.value = ''; setProductForm(prev => ({...prev, categoryId: cat.id})); } }} />
            </div>

            <input placeholder="Colors (comma separated, optional)" value={productForm.colors} onChange={e => setProductForm({...productForm, colors: e.target.value})} />

            <div className="modal-actions">
              <button className="cancel" onClick={() => setShowProductModal(false)}>Cancel</button>
              <button className="save" onClick={saveProduct}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Sale modal */}
      {showSaleModal && (
        <div className="modal-overlay" onClick={() => setShowSaleModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Record Sale</h3>
            <select value={saleForm.productId} onChange={e => setSaleForm({...saleForm, productId: e.target.value})}>
              <option value="">Select product</option>
              {products.map(p => <option key={p.id} value={p.id}>{p.name} (Stock: {p.quantity})</option>)}
            </select>
            <input type="number" placeholder="Quantity" value={saleForm.quantity} onChange={e => setSaleForm({...saleForm, quantity: e.target.value})} />

            <div className="modal-actions">
              <button className="cancel" onClick={() => setShowSaleModal(false)}>Cancel</button>
              <button className="save" onClick={saveSale}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* View Order modal */}
      {viewOrder && (
        <div className="modal-overlay" onClick={closeOrder}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Order #{viewOrder.id}</h3>
            <p><b>Name:</b> {viewOrder.customerName}</p>
            <p><b>Phone:</b> {viewOrder.customerPhone}</p>
            <p><b>Address:</b> {viewOrder.customerAddress}</p>
            <p><b>Date:</b> {viewOrder.date}</p>
            <h4>Items</h4>
            <ul>{(viewOrder.items||[]).map((it,i) => <li key={i}>{it.name} × {it.qty} — ₦{Number(it.price||0).toLocaleString()}</li>)}</ul>
            <p><b>Total:</b> ₦{Number(viewOrder.total||0).toLocaleString()}</p>

            <div className="modal-actions">
              {viewOrder.status !== "Delivered" ? (
                <button className="primary" onClick={() => { markDelivered(viewOrder.id); closeOrder(); }}>Mark Delivered</button>
              ) : (
                <button className="ghost" onClick={() => { markPending(viewOrder.id); closeOrder(); }}>Mark Pending</button>
              )}
              <a className="ghost" target="_blank" rel="noreferrer" href={`https://wa.me/${formatPhoneForWA(viewOrder.customerPhone)}?text=${encodeURIComponent('Hello ' + (viewOrder.customerName || '') + ', regarding your order #' + viewOrder.id)}`}>WhatsApp</a>
              <button className="cancel" onClick={closeOrder}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Migrations modal removed per request */}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
