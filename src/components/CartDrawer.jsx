export default function CartDrawer({ open, onClose, items, total, updateQty, remove, clear, onCheckout }) {
  return (
    <div className={`cart-drawer ${open ? "open" : ""}`}>
      <div className="cart-header">
        <h3>Your Cart</h3>
        <button className="close" onClick={onClose}>✕</button>
      </div>

      <div className="cart-items">
        {items.length === 0 && <div className="cart-empty">Your cart is empty</div>}
        {items.map((it) => (
          <div className="cart-item" key={it.id}>
            <div>
              <div className="cart-item-name">{it.name}</div>
              <div className="cart-item-price">₦{Number(it.price).toLocaleString()}</div>
            </div>

            <div className="cart-item-controls">
              <input type="number" min="1" value={it.qty} onChange={(e)=>updateQty(it.id, Number(e.target.value))} />
              <button className="btn-danger" onClick={()=>remove(it.id)}>Remove</button>
            </div>
          </div>
        ))}
      </div>

      <div className="cart-footer">
        <div className="cart-total">Total: ₦{Number(total).toLocaleString()}</div>
        <div className="cart-actions">
          <button className="ghost" onClick={clear}>Clear</button>
          <button className="primary" onClick={onCheckout} disabled={items.length===0}>Checkout</button>
        </div>
      </div>
    </div>
  );
}
