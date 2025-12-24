import { useState, useMemo } from "react";
import ProductModal from "./ProductModal.jsx";
import SaleModal from "./SaleModal.jsx";
import HistoryModal from "./HistoryModal.jsx";

export default function Dashboard({ onLogout }) {
  const [products, setProducts] = useState(JSON.parse(localStorage.getItem("products") || "[]"));
  const [sales, setSales] = useState(JSON.parse(localStorage.getItem("sales") || "[]"));
  const [history, setHistory] = useState(JSON.parse(localStorage.getItem("history") || "[]"));

  const [showProductModal, setShowProductModal] = useState(false);
  const [productToEdit, setProductToEdit] = useState(null);
  const [showSaleModal, setShowSaleModal] = useState(false);
  const [saleProduct, setSaleProduct] = useState(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const totalStock = useMemo(() => products.reduce((sum, p) => sum + Number(p.quantity), 0), [products]);
  const totalValue = useMemo(() => products.reduce((sum, p) => sum + p.quantity * p.price, 0), [products]);
  const totalRevenue = useMemo(() => sales.reduce((sum, s) => sum + s.amount, 0), [sales]);

  const saveProducts = (arr) => {
    setProducts(arr);
    try {
      const minimal = arr.map(p => ({ id: p.id, name: p.name, quantity: p.quantity, cover_url: p.cover_url || p.image || null }));
      localStorage.setItem("products", JSON.stringify(minimal));
    } catch (e) {
      console.warn('Failed to persist products to localStorage', e);
      try { sessionStorage.setItem('products', JSON.stringify(arr)); } catch (s) { console.warn('Session storage failed', s); }
    }
  };
  const saveSales = (arr) => { setSales(arr); localStorage.setItem("sales", JSON.stringify(arr)); };
  const saveHistory = (arr) => { setHistory(arr); localStorage.setItem("history", JSON.stringify(arr)); };

  const clearCapital = () => {
    if(!confirm("Clear all current products & sales? This will move them to history.")) return;
    const newHistory = [...history, { date: new Date().toISOString(), products, sales }];
    saveHistory(newHistory);
    saveProducts([]);
    saveSales([]);
    alert("Capital cleared and moved to history.");
  };

  return (
    <div className="dashboard">
      <header>
        <h1>Kavari Store Dashboard</h1>
        <button onClick={onLogout}>Logout</button>
      </header>

      <div className="cards">
        <div>Total Stock: {totalStock}</div>
        <div>Total Inventory Value: ₦{totalValue.toLocaleString()}</div>
        <div>Total Revenue: ₦{totalRevenue.toLocaleString()}</div>
      </div>

      <div className="actions">
        <button onClick={() => { setProductToEdit(null); setShowProductModal(true); }}>Add Product</button>
        <button onClick={() => setShowHistoryModal(true)}>View History</button>
        <button onClick={clearCapital}>Clear Capital</button>
      </div>

      <div className="inventory">
        <h2>Products</h2>
        <table>
          <thead>
            <tr>
              <th>Name</th><th>Qty</th><th>Price</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map(p => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td>{p.quantity}</td>
                <td>₦{p.price.toLocaleString()}</td>
                <td>
                  <button onClick={() => { setProductToEdit(p); setShowProductModal(true); }}>Edit</button>
                  <button onClick={() => saveProducts(products.filter(x=>x.id!==p.id))}>Delete</button>
                  <button onClick={() => { setSaleProduct(p); setShowSaleModal(true); }}>Sell</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showProductModal && <ProductModal onClose={()=>setShowProductModal(false)} product={productToEdit} saveProducts={saveProducts} products={products} />}
      {showSaleModal && <SaleModal onClose={()=>setShowSaleModal(false)} product={saleProduct} saveSales={saveSales} saveProducts={saveProducts} products={products} sales={sales} />}
      {showHistoryModal && <HistoryModal onClose={()=>setShowHistoryModal(false)} history={history} />}
    </div>
  );
}
