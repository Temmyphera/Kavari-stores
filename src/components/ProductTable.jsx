import { formatNGN } from "../utils/helpers";

export default function ProductTable({ products, onEdit, onDelete }) {
  return (
    <div className="table-card">
      <h3>Inventory</h3>
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Qty</th>
            <th>Price</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td>{p.quantity}</td>
              <td>{formatNGN(p.price)}</td>
              <td>
                <button className="action-btn edit-btn" onClick={() => onEdit(p)}>Edit</button>
                <button className="action-btn delete-btn" onClick={() => onDelete(p.id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
