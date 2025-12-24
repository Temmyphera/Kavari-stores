// src/components/ProductCard.jsx
import { useState } from "react";

export default function ProductCard({ product, onAdd }) {
  const [qty, setQty] = useState(1);
  const [quickOpen, setQuickOpen] = useState(false);

  const add = () => {
    const q = Math.max(1, Math.floor(Number(qty) || 1));
    onAdd(q);
  };

  return (
    <>
      <div className="card product-card">
        <div className="card-media">
          {product.image ? (
            <img src={product.image} alt={product.name} className="card-img" />
          ) : (
            <div className="img-placeholder">{product.name.split(" ").slice(0, 2).join(" ")}</div>
          )}
          {product.badge && <div className="badge">{product.badge}</div>}
          {product.salePerUnit < (product.price || product.salePerUnit) && (
            <div className="sale-tag">Sale</div>
          )}
          {product.quantity === 0 && <div className="oos-overlay">Sold out</div>}
        </div>

        <div className="card-body">
          <h3 className="card-title">{product.name}</h3>
          <div className="card-meta">
            <div className="price">₦{Number(product.salePerUnit || product.price || 0).toLocaleString()}</div>
            <div className="stock">Stock: {product.quantity}</div>
          </div>

          <p className="card-desc">{product.desc ? product.desc.slice(0, 80) + (product.desc.length > 80 ? "…" : "") : ""}</p>

          <div className="card-actions">
            <div style={{display:"flex", gap:8, alignItems:"center"}}>
              <input
                type="number"
                min="1"
                max={product.quantity}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value || 1)))}
                className="qty-input"
              />
              <button className="primary" onClick={add} disabled={product.quantity === 0}>
                Add
              </button>
            </div>

            <div style={{marginLeft:"auto"}}>
              <button className="ghost" onClick={() => setQuickOpen(true)}>View</button>
            </div>
          </div>
        </div>
      </div>

      {quickOpen && (
        <div className="modal-overlay" onClick={() => setQuickOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div style={{display:"flex", gap:16}}>
              <div style={{flex:"0 0 220px"}}>
                {product.image ? (
                  <img src={product.image} alt={product.name} style={{width:"220px", height: "220px", objectFit:"cover", borderRadius:8}} />
                ) : (
                  <div style={{width:220, height:220, borderRadius:8, background:"#f3f3f3", display:"flex", alignItems:"center", justifyContent:"center"}}>{product.name}</div>
                )}
              </div>

              <div style={{flex:1}}>
                <h2 style={{marginTop:0}}>{product.name}</h2>
                <p style={{color:"#555"}}>{product.desc || "No description provided."}</p>
                <div style={{marginTop:8, display:"flex", gap:12, alignItems:"center"}}>
                  <div style={{fontWeight:700, fontSize:18}}>₦{Number(product.salePerUnit || product.price || 0).toLocaleString()}</div>
                  <div style={{color:"#888"}}>Stock: {product.quantity}</div>
                </div>

                <div style={{marginTop:12, display:"flex", gap:8}}>
                  <input type="number" min="1" max={product.quantity} value={qty} onChange={e=>setQty(Math.max(1, Number(e.target.value || 1)))} className="qty-input" />
                  <button className="primary" onClick={() => { onAdd(product, qty); setQuickOpen(false); }}>Add to cart</button>
                  <button className="cancel" onClick={() => setQuickOpen(false)}>Close</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
