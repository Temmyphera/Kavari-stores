import { useState, useEffect } from "react";

export default function Orders() {
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    fetch("http://localhost:5000/orders")
      .then(res => res.json())
      .then(data => setOrders(data))
      .catch(err => console.log("Error loading orders:", err));
  }, []);

  return (
    <div className="orders-container">
      <h2>Customer Orders</h2>

      {orders.length === 0 ? (
        <p>No orders yet.</p>
      ) : (
        orders.map((order, i) => (
          <div key={i} className="order-card">
            <h3>Order #{order.id}</h3>

            <p><strong>Customer:</strong> {order.customerName}</p>
            <p><strong>Date:</strong> {new Date(order.createdAt).toLocaleString()}</p>

            <ul>
              {order.items.map((item, j) => (
                <li key={j}>
                  {item.name} × {item.quantity} — ₦{item.price.toLocaleString()}
                </li>
              ))}
            </ul>

            <p><strong>Total:</strong> ₦{order.total.toLocaleString()}</p>
            <p><strong>Status:</strong> {order.status}</p>
          </div>
        ))
      )}
    </div>
  );
}
