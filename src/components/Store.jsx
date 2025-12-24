// src/components/Store.jsx
import { useEffect, useMemo, useState, useRef } from "react";
import logo from "../assets/logo.png";
import "../styles.css";
import db from "../lib/supabaseHelpers";

/**
 * Store.jsx (updated)
 * - product images
 * - nicer product cards
 * - cart drawer with thumbnails & qty editing
 * - checkout modal
 * - whatsapp support floating button
 * - automatic reconciliation: when orders are marked Delivered (from Dashboard),
 *   this component will reduce stock for delivered orders that haven't had stock applied yet
 */

export default function Store() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  // cart persisted in Supabase per sessionKey (small local sessionKey stored locally)
  const [cart, setCart] = useState([]);
  const CART_SESSION_KEY = "cartSession";

  function getOrCreateSession() {
    let s = localStorage.getItem(CART_SESSION_KEY);
    if (!s) {
      s = `sess-${Date.now()}-${Math.floor(Math.random()*9999)}`;
      localStorage.setItem(CART_SESSION_KEY, s);
    }
    return s;
  }
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState("");
  const reconcileIntervalRef = useRef(null);

  // load products and cart on mount (prefer Supabase; fallback to localStorage)
  useEffect(() => {
    (async () => {
      try {
        const p = await db.fetchProducts();
        setProducts(p.map((x) => ({ ...x, quantity: Number(x.quantity || 0) })));
      } catch (err) {
        console.error("Load products error", err);
        const p = JSON.parse(localStorage.getItem("products") || "[]");
        setProducts(p.map((x) => ({ ...x, quantity: Number(x.quantity || 0) })));
      }

      // load cart
      try {
        const session = getOrCreateSession();
        const items = await db.fetchCart(session);
        setCart(items || []);
      } catch (err) {
        console.error("Load cart error", err);
        try {
          setCart(JSON.parse(localStorage.getItem("cart") || "[]"));
        } catch {
          setCart([]);
        }
      }
      // finish loading indicator
      setLoading(false);
    })();
  }, []);

  // persist cart to Supabase (and keep a small local cache for immediate UI)
  useEffect(() => {
    const session = getOrCreateSession();
    (async () => {
      try {
        await db.upsertCart(session, cart);
      } catch (err) {
        console.error("Failed to save cart to Supabase", err);
      }
    })();
    localStorage.setItem("cart", JSON.stringify(cart));
  }, [cart]);

  // Poll for orders changes and reconcile delivered orders (apply stock if needed)
  useEffect(() => {
    // run once immediately and then every 1.5s
    reconcileDeliveredOrders();
    reconcileIntervalRef.current = setInterval(reconcileDeliveredOrders, 1500);
    // also reconcile on visibility change (when user comes back)
    const onVis = () => reconcileDeliveredOrders();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(reconcileIntervalRef.current);
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);

  // derived visible products by search
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        (p.quantity || 0) > 0 &&
        (!term ||
          p.name.toLowerCase().includes(term) ||
          (p.description || "").toLowerCase().includes(term))
    );
  }, [products, search]);

  function showToast(msg, t = 1500) {
    setToast(msg);
    setTimeout(() => setToast(null), t);
  }

  // add to cart with basic stock check
  const addToCart = (product, qty = 1) => {
    const inStock = products.find((p) => p.id === product.id)?.quantity || 0;
    const existing = cart.find((c) => c.id === product.id);
    const currentQty = existing ? existing.qty : 0;
    if (currentQty + qty > inStock) {
      showToast("Not enough stock");
      return;
    }
    let next;
    if (existing) next = cart.map((c) => (c.id === product.id ? { ...c, qty: c.qty + qty } : c));
    else next = [...cart, { id: product.id, name: product.name, price: product.sale_per_unit || product.salePerUnit || product.price || 0, image: product.cover_url || product.image || "", qty }];
    setCart(next);
    setCartOpen(true);
    showToast("Added to cart");
  };

  const updateQty = (id, qty) => {
    if (!qty || qty <= 0) return setCart(cart.filter((c) => c.id !== id));
    const inStock = products.find((p) => p.id === id)?.quantity || 0;
    if (qty > inStock) {
      showToast("Quantity exceeds stock");
      return;
    }
    setCart(cart.map((c) => (c.id === id ? { ...c, qty } : c)));
  };

  const removeFromCart = (id) => setCart(cart.filter((c) => c.id !== id));
  const clearCart = async () => {
    const session = getOrCreateSession();
    setCart([]);
    localStorage.removeItem("cart");
    try {
      await db.clearCart(session);
    } catch (err) {
      console.error("Failed to clear cart in Supabase", err);
    }
  };

  const cartTotal = cart.reduce((s, it) => s + Number(it.price || 0) * Number(it.qty || 0), 0);

  // placeOrder: creates an order in localStorage.orders, reduces stock immediately
  const placeOrder = async (customer) => {
    if (!cart.length) return showToast("Cart is empty");
    if (!customer || !customer.name || !customer.phone || !customer.address) return showToast("Complete checkout form");

    // reload latest products
    const current = JSON.parse(localStorage.getItem("products") || "[]").map((x) => ({ ...x, quantity: Number(x.quantity || 0) }));

    // validate stock
    for (const item of cart) {
      const prod = current.find((p) => p.id === item.id);
      if (!prod || prod.quantity < item.qty) {
        showToast(`Insufficient stock for ${item.name}`);
        return;
      }
    }

    try {
      // create order in Supabase
      const orderPayload = {
        date: new Date().toISOString().slice(0, 10),
        customer: { name: customer.name, phone: customer.phone, address: customer.address },
        items: cart,
        total: cartTotal,
        status: "Pending",
        stock_adjusted: true
      };

      const created = await db.createOrder(orderPayload);

      // reduce stock locally and in DB
      for (const it of cart) {
        const prod = current.find((p) => p.id === it.id);
        if (prod) {
          prod.quantity = Math.max(0, prod.quantity - it.qty);
          // persist update to DB if product has id
          if (prod.id != null) {
            await db.updateProduct(prod.id, { quantity: prod.quantity });
          }
        }
      }

      try {
        const minimal = current.map(p => ({ id: p.id, name: p.name, quantity: p.quantity, cover_url: p.cover_url || p.image || null }));
        localStorage.setItem("products", JSON.stringify(minimal));
      } catch (e) {
        console.warn('Failed to persist products to localStorage', e);
        try { sessionStorage.setItem('products', JSON.stringify(current)); showToast('Local storage full; using session storage'); } catch (s) { console.warn('Session storage failed', s); showToast('Storage full; some local data may not be saved'); }
      }
      setProducts(current);

      // clear cart and UI
      setCart([]);
      localStorage.removeItem("cart");
      setCheckoutOpen(false);
      setCartOpen(false);
      showToast("Order placed — admin will see it in Orders");
    } catch (err) {
      console.error("Place order error", err);
      showToast("Failed to place order");
    }
  };

  // reconcile delivered orders written by Dashboard (or other admin UI).
  // For any order with status === "Delivered" and stockAdjusted !== true, apply stock reduction and mark stockAdjusted.
  function reconcileDeliveredOrders() {
    try {
      const rawOrders = JSON.parse(localStorage.getItem("orders") || "[]");
      if (!rawOrders || !rawOrders.length) return;
      const ordersToAdjust = rawOrders.filter((o) => o.status === "Delivered" && !o.stockAdjusted);
      if (!ordersToAdjust.length) return;

      const currentProducts = JSON.parse(localStorage.getItem("products") || "[]").map((x) => ({ ...x, quantity: Number(x.quantity || 0) }));

      let changed = false;
      for (const ord of ordersToAdjust) {
        for (const it of ord.items || []) {
          const prod = currentProducts.find((p) => p.id === it.id);
          if (prod) {
            // subtract qty (if not already below 0)
            const newQty = Math.max(0, Number(prod.quantity || 0) - Number(it.qty || 0));
            if (newQty !== prod.quantity) {
              prod.quantity = newQty;
              changed = true;
            }
          }
        }
        ord.stockAdjusted = true; // mark so we don't double-apply
      }

      if (changed) {
        try {
          const minimal = currentProducts.map(p => ({ id: p.id, name: p.name, quantity: p.quantity, cover_url: p.cover_url || p.image || null }));
          localStorage.setItem("products", JSON.stringify(minimal));
        } catch (e) {
          console.warn('Failed to persist products to localStorage', e);
          try { sessionStorage.setItem('products', JSON.stringify(currentProducts)); showToast('Local storage full; using session storage'); } catch (s) { console.warn('Session storage failed', s); }
        }
        setProducts(currentProducts);
      }
      // always persist updated orders array (marks stockAdjusted)
      localStorage.setItem("orders", JSON.stringify(rawOrders));
    } catch (err) {
      // silent fail — but don't break store experience
      // console.warn("Reconcile error", err);
    }
  }

  /* ---------- Small UI components ---------- */

  function ProductCard({ p }) {
    const [qty, setQty] = useState(1);
    const inc = () => setQty((q) => Math.min(q + 1, Number(p.quantity || 0)));
    const dec = () => setQty((q) => Math.max(1, q - 1));
    return (
      <div className="card" role="article" aria-label={p.name}>
        <div className="card-media">
          {(p.cover_url || p.image) ? (
            <>
              <img className="card-img" src={p.cover_url || p.image} alt={p.name} />
              <div className="view-overlay">
                <button className="view-overlay-btn" onClick={() => setViewProduct(p)} aria-label={`View ${p.name}`}>View</button>
              </div>
            </>
          ) : (
            <div className="img-placeholder">{p.name.split(" ").slice(0, 2).join(" ")}</div>
          )}

          {Number(p.sale_per_unit || p.salePerUnit || 0) > 0 && <div className="badge">₦{Number(p.sale_per_unit || p.salePerUnit).toLocaleString()}</div>}
          {Number(p.quantity || 0) === 0 && <div className="oos-overlay">SOLD OUT</div>}
        </div>

        <div className="card-body">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 className="card-title">{p.name}</h3>
            <div style={{ fontSize: 12, color: "#666" }}>{(p.colors || []).slice(0,1).join(", ")}</div>
          </div>

          <div className="card-desc" style={{ minHeight: 44 }}>{p.description || ""}</div>

          <div className="card-meta">
            <div className="price">₦{Number(p.sale_per_unit || p.salePerUnit || 0).toLocaleString()}</div>
            <div className="stock">Stock: {p.quantity}</div>
          </div>

          <div className="card-actions" style={{ marginTop: 8 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button aria-label="decrease qty" onClick={dec} className="qty-btn">-</button>
                <input className="qty-input" type="number" value={qty} min="1" max={p.quantity || 1} onChange={(e) => setQty(Math.max(1, Number(e.target.value || 1)))} />
                <button aria-label="increase qty" onClick={inc} className="qty-btn">+</button>
              </div>
              <button className="primary" onClick={() => addToCart(p, qty)} disabled={Number(p.quantity || 0) === 0}>Add to cart</button>
            </div>
            <button className="ghost" onClick={() => setViewProduct(p)}>View</button>
          </div>
        </div>
      </div>
    );
  }

  function CartDrawer({ open }) {
    return (
      <div className={`cart-drawer ${open ? "open" : ""}`} aria-hidden={!open}>
        <div className="cart-header">
          <strong>Cart ({cart.reduce((s, i) => s + i.qty, 0)})</strong>
          <div>
            <button className="ghost" onClick={() => { setCartOpen(false); }}>Close</button>
          </div>
        </div>

        <div className="cart-items">
          {cart.length === 0 ? (
            <p style={{ padding: 12 }}>Your cart is empty.</p>
          ) : (
            cart.map((it, idx) => (
              <div key={idx} className="cart-item">
                <div style={{ display: "flex", gap: 10, alignItems: "center", flex: 1 }}>
                  {it.image ? <img src={it.image} alt={it.name} style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 8 }} /> : <div className="table-thumb placeholder" style={{ width: 56, height: 56 }} />}
                  <div>
                    <div style={{ fontWeight: 700 }}>{it.name}</div>
                    <div style={{ fontSize: 12 }}>₦{Number(it.price || 0).toLocaleString()}</div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input
                    className="qty-input"
                    type="number"
                    value={it.qty}
                    min="1"
                    onChange={(e) => updateQty(it.id, Number(e.target.value))}
                    aria-label={`Quantity for ${it.name}`}
                  />
                  <button className="btn-danger" onClick={() => removeFromCart(it.id)}>Remove</button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="cart-footer">
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div><b>Total</b></div>
            <div><b>₦{Number(cartTotal).toLocaleString()}</b></div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="ghost" onClick={() => { clearCart(); setCartOpen(false); }}>Clear</button>
            <button className="primary" onClick={() => { if (!cart.length) { showToast("Cart empty"); return; } setCheckoutOpen(true); }}>Checkout</button>
          </div>
        </div>
      </div>
    );
  }

  function CheckoutModal({ open }) {
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [address, setAddress] = useState("");

    useEffect(() => {
      if (!open) { setName(""); setPhone(""); setAddress(""); }
    }, [open]);

  // when opening the product modal, reset main image and image index
  useEffect(() => {
    if (!viewProduct) return;
    const gallery = [(viewProduct.cover_url || viewProduct.image), ...((viewProduct.gallery || []).slice(0,5))].filter(Boolean);
    setViewMainImage(gallery[0] || null);
    setViewImageIndex(0);
    setViewQty(1);
    setViewSelectedColor(null);
    setViewSelectedSize(null);
  }, [viewProduct]);

    if (!open) return null;
    return (
      <div className="modal-overlay" onClick={() => setCheckoutOpen(false)}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <h3>Checkout</h3>
          <input placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
          <input placeholder="Phone (e.g. 0803...)" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <textarea placeholder="Delivery address" value={address} onChange={(e) => setAddress(e.target.value)} />
          <div className="modal-actions">
            <button className="cancel" onClick={() => setCheckoutOpen(false)}>Cancel</button>
            <button className="save" onClick={() => { placeOrder({ name, phone, address }); }}>Place Order</button>
          </div>
        </div>
      </div>
    );
  }

  // product view modal (cover + gallery + description)
  const [viewProduct, setViewProduct] = useState(null);
  const closeViewProduct = () => setViewProduct(null);
  const [viewQty, setViewQty] = useState(1);
  const [viewMainImage, setViewMainImage] = useState(null);
  const [viewSelectedColor, setViewSelectedColor] = useState(null);
  const [viewSelectedSize, setViewSelectedSize] = useState(null);
  const [viewImageIndex, setViewImageIndex] = useState(0);
  const touchStartX = useRef(null);

  {/** Render modal later in JSX below */}

  // Whatsapp link for support (07062262036 -> international format)
  const supportNumber = "2347062262036";
  const whatsappHref = `https://wa.me/${supportNumber}`;

  return (
    <div className="store-wrap">
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
        <img src={logo} alt="logo" style={{ width: 44, height: 44, objectFit: "contain", borderRadius: 8 }} />
        <div style={{ flex: 1 }}>
          <h1 style={{ margin: 0 }}>Kavari Store</h1>
          <div className="brand-sub">Handpicked fashion — order online and pickup/delivery</div>
        </div>

        <div style={{ minWidth: 220 }}>
          <input className="search-input" placeholder="Search products or description..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="store-grid">
        {loading ? (
          <div style={{ padding: 20 }}>Loading products…</div>
        ) : visible.length === 0 ? (
          products.length === 0 ? (
            <div style={{ padding: 20 }}>No products available.</div>
          ) : (
            <div style={{ padding: 20 }}>
              No results for "{search}". <button className="ghost" onClick={() => setSearch("")}>Clear search</button>
            </div>
          )
        ) : visible.map((p) => <ProductCard key={p.id} p={p} />)}
      </div>

      <CartDrawer open={cartOpen} />
      <CheckoutModal open={checkoutOpen} />

      {/* product view modal */}
      {viewProduct && (
        <div className="modal-overlay" onClick={closeViewProduct}>
          <div className="modal product-modal" onClick={(e) => e.stopPropagation()}>
            <div className="product-modal-grid">
              <div className="product-gallery">
                <div className="product-main-image"
                  onTouchStart={(e) => { touchStartX.current = e.touches && e.touches[0] && e.touches[0].clientX; }}
                  onTouchEnd={(e) => {
                    const endX = e.changedTouches && e.changedTouches[0] && e.changedTouches[0].clientX;
                    const startX = touchStartX.current;
                    if (typeof startX !== 'number' || typeof endX !== 'number') return;
                    const dx = endX - startX;
                    const threshold = 40;
                    const gallery = [(viewProduct.cover_url || viewProduct.image), ...((viewProduct.gallery || []).slice(0,5))].filter(Boolean);
                    if (dx > threshold) {
                      // swipe right -> previous
                      const prev = (viewImageIndex - 1 + gallery.length) % gallery.length;
                      setViewImageIndex(prev);
                      setViewMainImage(gallery[prev]);
                    } else if (dx < -threshold) {
                      // swipe left -> next
                      const next = (viewImageIndex + 1) % gallery.length;
                      setViewImageIndex(next);
                      setViewMainImage(gallery[next]);
                    }
                  }}
                >
                  <img loading="lazy" src={viewMainImage || viewProduct.cover_url || viewProduct.image} alt={viewProduct.name} />
                </div>
                <div className="product-thumbs">
                  {[(viewProduct.cover_url || viewProduct.image), ...((viewProduct.gallery || []).slice(0,5))].filter(Boolean).map((g, i) => (
                    <button key={i} className={`product-thumb ${ viewImageIndex === i ? 'active' : '' }`} onClick={() => { setViewImageIndex(i); setViewMainImage(g); }} aria-label={`View image ${i+1}`}>
                      <img loading="lazy" src={g} alt={`${viewProduct.name} ${i+1}`} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="product-details">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                  <h2 style={{ margin: 0 }}>{viewProduct.name}</h2>
                  <div style={{ textAlign: 'right' }}>
                    {viewProduct.is_discount ? (
                      <div>
                        <div className="price-old">₦{Number(viewProduct.bulk_cost || viewProduct.bulkCost || 0).toLocaleString()}</div>
                        <div className="price-large">₦{Number(viewProduct.sale_per_unit || viewProduct.salePerUnit || 0).toLocaleString()}</div>
                      </div>
                    ) : (
                      <div className="price-large">₦{Number(viewProduct.sale_per_unit || viewProduct.salePerUnit || 0).toLocaleString()}</div>
                    )}
                  </div>
                </div>

                <p style={{ color: '#444' }}>{viewProduct.description}</p>

                {Array.isArray(viewProduct.colors) && viewProduct.colors.length > 0 && (
                  <div style={{ marginTop: 8 }}>
                    <div style={{ fontSize: 13, color: '#666', marginBottom: 6 }}>Colors</div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {viewProduct.colors.map((c, i) => (
                        <button key={i} className={`swatch ${viewSelectedColor === c ? 'selected' : ''}`} onClick={() => setViewSelectedColor(c)} title={c} aria-label={`Select color ${c}`}></button>
                      ))}
                    </div>
                  </div>
                )}

                {Array.isArray(viewProduct.sizes) && viewProduct.sizes.length > 0 && (
                  <div style={{ marginTop: 12 }}>
                    <div style={{ fontSize: 13, color: '#666', marginBottom: 6 }}>Size</div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {viewProduct.sizes.map((s, i) => (
                        <button key={i} className={`size-btn ${viewSelectedSize === s ? 'selected' : ''}`} onClick={() => setViewSelectedSize(s)}>{s}</button>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button className="qty-btn" onClick={() => setViewQty(q => Math.max(1, q-1))}>-</button>
                    <input className="qty-input" type="number" value={viewQty} min="1" max={viewProduct.quantity || 1} onChange={(e) => setViewQty(Math.max(1, Number(e.target.value || 1)))} />
                    <button className="qty-btn" onClick={() => setViewQty(q => Math.min((viewProduct.quantity||1), q+1))}>+</button>
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
                    <button className="primary" onClick={() => { addToCart(viewProduct, viewQty); setViewProduct(null); setViewQty(1); }}>Add to cart</button>
                    <button className="buy-now" onClick={() => { addToCart(viewProduct, viewQty); setCheckoutOpen(true); setViewProduct(null); }}>Buy now</button>
                  </div>
                </div>

                <div style={{ marginTop: 12, color: '#666', fontSize: 13 }}>
                  <div>Stock: {viewProduct.quantity}</div>
                  {viewProduct.metadata && <div>SKU: {viewProduct.metadata.sku || '—'}</div>}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* floating cart button */}
      <div style={{ position: "fixed", right: 20, bottom: 20 }}>
        <button className="primary" onClick={() => setCartOpen(true)}>Cart ({cart.reduce((s, i) => s + i.qty, 0)})</button>
      </div>

      {/* WhatsApp support floating button (left-bottom) */}
      <a
        title="Contact support on WhatsApp"
        href={whatsappHref}
        target="_blank"
        rel="noreferrer"
        style={{
          position: "fixed",
          left: 20,
          bottom: 20,
          zIndex: 4000,
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "10px 12px",
          borderRadius: 12,
          background: "#25D366",
          color: "white",
          textDecoration: "none",
          boxShadow: "0 8px 30px rgba(2,6,23,0.12)"
        }}
      >
        {/* small inline WhatsApp SVG */}
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path fill="white" d="M20.5 3.5A11 11 0 1 0 7.14 20.9L3 21.5l.6-4.14A11 11 0 0 0 20.5 3.5z"/>
          <path fill="#25D366" d="M20.5 3.5A11 11 0 1 0 7.14 20.9L3 21.5l.6-4.14A11 11 0 0 0 20.5 3.5z" opacity="0.0"/>
          <path d="M17.6 14.2c-.3-.2-1.7-.9-2-.9-.3 0-.6 0-.9.3-.3.3-1 0-1.7-.5-.8-.6-1.4-1.6-1.6-2-.2-.3 0-.5.2-.7.2-.2.3-.6.4-1 .1-.3 0-.6-.1-.8-.2-.3-.9-2-1.2-2.7-.3-.7-.6-.6-.9-.6H7.5C7.2 4 6.9 4 6.6 4c-.2 0-.6.1-.9.6-.3.6-1 2.4-1.2 2.7-.2.3-.3.6-.2.9.1.3.6 1.2 1.2 1.9.8 1 1.8 2.4 3.2 3.2 1.4.8 2.3.7 2.5.7.3 0 .8-.1 1.2-.3.4-.2.7-.3 1-.1.3.2 1 1.2 1.2 1.4.2.2.5.3.9.1.3-.1 1.7-.9 1.9-1.6.3-.6.3-.9.1-1.1-.2-.2-.6-.3-.9-.4z" fill="white"/>
        </svg>

        <span style={{ fontWeight: 700, fontSize: 14 }}>Support</span>
      </a>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
