import { useNavigate } from "react-router-dom";

export default function Checkout() {
  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e.preventDefault();

    localStorage.removeItem("cart");
    navigate("/success");
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 max-w-md mx-auto">
      <h1 className="text-2xl font-bold mb-4">Checkout</h1>

      <input className="w-full p-3 border rounded-lg mb-3" placeholder="Full Name" required />
      <input className="w-full p-3 border rounded-lg mb-3" placeholder="Phone Number" required />
      <input className="w-full p-3 border rounded-lg mb-3" placeholder="Delivery Address" required />

      <button className="w-full bg-black text-white p-3 rounded-lg">Place Order</button>
    </form>
  );
}
