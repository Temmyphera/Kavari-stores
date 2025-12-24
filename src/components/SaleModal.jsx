import { useState } from "react";

export default function SaleModal({ onClose, product, saveSales, saveProducts, products, sales }) {
  const [quantity, setQuantity] = useState("");

  const handleSale = () => {
    const q = Number(quantity);
    if (!q || q > product.quantity) return alert("Invalid quantity");
    const amount = q * product.price;

    const newSale = { id: Date.now(), productId: product.id, name: product.name, qty: q, amount, date: new Date().toISOString().slice(0,10) };
    saveSales([newSale, ...sales]);

    saveProducts(products.map(p => p.id === product.id ? { ...p, quantity: p.quantity - q } : p));
    onClose();
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <h3>Sell Product: {product.name}</h3>
        <input placeholder="Quantity" type="number" value={quantity} onChange={e => setQuantity(e.target.value)} />
        <div className="modal-actions">
          <button className="cancel" onClick={onClose}>Cancel</button>
          <button className="save" onClick={handleSale}>Sell</button>
        </div>
      </div>
    </div>
  );
}
