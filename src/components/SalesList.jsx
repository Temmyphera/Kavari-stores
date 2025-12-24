import { formatNGN, shortDate } from "../utils/helpers";

export default function SalesList({ sales }) {
  return (
    <div className="side-card">
      <h3>Recent Sales</h3>
      <div className="sales-list">
        {sales.map((s) => (
          <div key={s.id} className="sale-item">
            <div>{s.name} x{s.qty}</div>
            <div>
              {formatNGN(s.amount)} <small>{shortDate(s.date)}</small>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
