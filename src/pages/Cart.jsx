import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

export default function Cart() {
  const [cart, setCart] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const session = localStorage.getItem("cartSession");
        if (session) {
          const items = await db.fetchCart(session);
          setCart(items || []);
        } else {
          setCart(JSON.parse(localStorage.getItem("cart")) || []);
        }
      } catch (err) {
        console.error("Cart load error", err);
        setCart(JSON.parse(localStorage.getItem("cart")) || []);
      }
    })();
  }, []);

  const total = cart.reduce((sum, item) => sum + (Number(item.price || 0) * Number(item.qty || 1)), 0);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Shopping Cart</h1>

      {cart.length === 0 ? (
        <p>Your cart is empty.</p>
      ) : (
        <div>
          {cart.map((item, index) => (
            <div key={index} className="flex justify-between items-center p-3 border-b">
              <span>{item.name}</span>
              <span>₦{item.price.toLocaleString()}</span>
            </div>
          ))}

          <h2 className="text-xl font-bold mt-4">Total: ₦{total.toLocaleString()}</h2>

          <Link
            to="/checkout"
            className="block mt-6 bg-black text-white p-3 text-center rounded-lg"
          >
            Proceed to Checkout
          </Link>
        </div>
      )}
    </div>
  );
}
