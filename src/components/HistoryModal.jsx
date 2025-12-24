export default function HistoryModal({ onClose, history }) {
  return (
    <div className="modal-overlay">
      <div className="modal" style={{ maxHeight: "80vh", overflowY: "auto" }}>
        <h3>History</h3>
        {history.length === 0 ? <p>No history yet.</p> :
          history.map((h, i) => (
            <div key={i} style={{ marginBottom: 14, borderBottom: "1px solid #eee", paddingBottom: 8 }}>
              <strong>Date:</strong> {new Date(h.date).toLocaleString()}
              <p><strong>Products:</strong> {h.products.map(p=>p.name).join(", ") || "None"}</p>
              <p><strong>Sales Total:</strong> ₦{h.sales.reduce((s,x)=>s+x.amount,0).toLocaleString()}</p>
            </div>
          ))
        }
        <div className="modal-actions">
          <button className="cancel" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
