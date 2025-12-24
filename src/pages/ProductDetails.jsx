// src/pages/ProductDetails.jsx
import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import "../styles.css";
import db from "../lib/supabaseHelpers";

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [qty, setQty] = useState(1);

  /* ---------------- Load product ---------------- */
  useEffect(() => {
    (async () => {
      try {
        const p = await db.fetchProductById(Number(id));
        setProduct(p || null);
      } catch (err) {
        console.error("Product load error", err);
        const products = JSON.parse(localStorage.getItem("products") || "[]");
        const found = products.find(p => String(p.id) === String(id));
        setProduct(found || null);
      }
    })();
  }, [id]);

  if (!product) {
    return <div style={{ padding: 20 }}>Product not found.</div>;
  }

  /* ---------------- Cart logic ---------------- */
  const addToCart = async () => {
    let cart = JSON.parse(localStorage.getItem("cart") || "[]");

    const existing = cart.find(c => c.id === product.id);
    if (existing) {
      if (existing.qty + qty > product.quantity) {
        alert("Not enough stock");
        return;
      }
      existing.qty += qty;
    } else {
      cart.push({
        id: product.id,
        name: product.name,
        price: product.sale_per_unit || product.salePerUnit,
        image: product.cover_url || product.image,
        qty
      });
    }

    // persist cart for session
    localStorage.setItem("cart", JSON.stringify(cart));
    try {
      const session = localStorage.getItem("cartSession") || `sess-${Date.now()}-${Math.floor(Math.random()*9999)}`;
      localStorage.setItem("cartSession", session);
      await db.upsertCart(session, cart);
    } catch (err) {
      console.error("Failed to persist cart", err);
    }

    alert("Added to cart");
  };

  const buyNow = () => {
    addToCart();
    navigate("/store");
  };

  /* ---------------- UI ---------------- */
  return (
    <div className="product-details-wrap">

      {/* Image section */}
      <div className="product-media">
        {product.image ? (
          <img src={product.image} alt={product.name} />
        ) : (
          <div className="img-placeholder">{product.name}</div>
        )}
      </div>

      {/* Info section */}
      <div className="product-info">
        <h1>{product.name}</h1>

        <div className="product-price">
          ₦{Number(product.salePerUnit).toLocaleString()}
        </div>

        <div className="product-stock">
          {product.quantity > 0
            ? `In stock (${product.quantity} available)`
            : "Out of stock"}
        </div>

        <p className="product-desc">
          {product.description || "No description provided."}
        </p>

        {/* Quantity */}
        <div className="qty-row">
          <span>Quantity</span>
          <input
            type="number"
            min="1"
            max={product.quantity}
            value={qty}
            onChange={e => setQty(Number(e.target.value))}
          />
        </div>

        {/* Actions */}
        <div className="product-actions">
          <button
            className="primary"
            disabled={product.quantity === 0}
            onClick={addToCart}
          >
            Add to Cart
          </button>

          <button
            className="ghost"
            disabled={product.quantity === 0}
            onClick={buyNow}
          >
            Buy Now
          </button>
        </div>

        {/* Extra info (Temu-style) */}
        <div className="product-extra">
          <p>🚚 Delivery in 1–3 business days</p>
          <p>🔄 7-day return policy</p>
          <p>💳 Pay on delivery available</p>
        </div>
      </div>
    </div>
  );
}
