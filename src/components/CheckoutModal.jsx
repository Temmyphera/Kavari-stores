import { useState } from "react";

export default function CheckoutModal({ open, onClose, items, total, placeOrder }) {
  const [form, setForm] = useState({ name:"", phone:"", address:"" });

  // reset form when closed
  if (!open) {
    // no-op
  }

  const submit = (e) => {
    e.preventDefault();
    placeOrder(form);
    setForm({ name:"", phone:"", address:"" });
  };

  return !open ? null : (
    <div className="modal-overlay">
      <div className="modal checkout-modal" onClick={(e)=>e.stopPropagation()}>
        <h3>Checkout</h3>
        <form onSubmit={submit}>
          <input placeholder="Full name" value={form.name} onChange={(e)=>setForm({...form, name:e.target.value})} required />
          <input placeholder="Phone number" value={form.phone} onChange={(e)=>setForm({...form, phone:e.target.value})} required />
          <textarea placeholder="Delivery address" value={form.address} onChange={(e)=>setForm({...form, address:e.target.value})} required />
          <div style={{marginTop:12}}>
            <div style={{marginBottom:8}}>Order total: <b>₦{Number(total).toLocaleString()}</b></div>
            <div className="modal-actions" style={{justifyContent:"space-between"}}>
              <button type="button" className="cancel" onClick={onClose}>Cancel</button>
              <button type="submit" className="save">Place Order</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
