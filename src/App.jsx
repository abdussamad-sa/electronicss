import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";

const INITIAL_PRODUCTS = [
  {
    id: "p1",
    title: "OnePlus 13R 5G (12GB RAM, 256GB)",
    brand: "OnePlus",
    category: "Mobiles",
    price: 42999,
    mrp: 46999,
    stock: 25,
    rating: 4.6,
    reviewCount: 1240,
    image: "https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=600",
    specs: { RAM: "12GB", Storage: "256GB", Display: '6.78" AMOLED', Battery: "6000mAh" },
    description: "Flagship Snapdragon processor, 120Hz AMOLED display, fast charging."
  },
  {
    id: "p2",
    title: "Apple MacBook Air M2 (8GB, 256GB)",
    brand: "Apple",
    category: "Laptops",
    price: 82990,
    mrp: 99900,
    stock: 12,
    rating: 4.8,
    reviewCount: 980,
    image: "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=600",
    specs: { Processor: "Apple M2", RAM: "8GB", Storage: "256GB SSD", Display: '13.6"' },
    description: "Lightweight metal body, silent fanless design, all-day battery."
  },
  {
    id: "p3",
    title: "Sony WH-1000XM5 Headphones",
    brand: "Sony",
    category: "Audio",
    price: 26990,
    mrp: 34990,
    stock: 18,
    rating: 4.7,
    reviewCount: 650,
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600",
    specs: { Type: "Over-Ear", ANC: "Yes", Battery: "30 hrs", Bluetooth: "5.2" },
    description: "Adaptive noise cancellation with crystal-clear calling."
  },
  {
    id: "p4",
    title: "Samsung Galaxy Watch 6 Classic",
    brand: "Samsung",
    category: "Wearables",
    price: 21999,
    mrp: 36999,
    stock: 30,
    rating: 4.4,
    reviewCount: 410,
    image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600",
    specs: { Display: "Super AMOLED", Rating: "5ATM + IP68", OS: "Wear OS" },
    description: "Rotating bezel smartwatch with health and sleep tracking."
  },
  {
    id: "p5",
    title: "Logitech MX Master 3S Mouse",
    brand: "Logitech",
    category: "Accessories",
    price: 8495,
    mrp: 10995,
    stock: 40,
    rating: 4.8,
    reviewCount: 520,
    image: "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=600",
    specs: { DPI: "8000", Connectivity: "Bluetooth / Logi Bolt", Battery: "70 days" },
    description: "MagSpeed electromagnetic scrolling with quiet clicks."
  }
];

const COUPONS = {
  WELCOME10: 0.1,
  ELECTRO15: 0.15
};

const STORAGE_KEY = "electrokart_state_v1";

export default function App() {
  const [products, setProducts] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      return saved?.products?.length ? saved.products : INITIAL_PRODUCTS;
    } catch {
      return INITIAL_PRODUCTS;
    }
  });
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null")?.cart || [];
    } catch {
      return [];
    }
  });
  const [orders, setOrders] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null")?.orders || [];
    } catch {
      return [];
    }
  });

  const [view, setView] = useState("store"); // store | cart | orders | admin
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [couponInput, setCouponInput] = useState("");
  const [discountRate, setDiscountRate] = useState(0);
  const [address, setAddress] = useState({
    full_name: "",
    phone: "",
    pincode: "",
    address_line: "",
    city: "",
    state: ""
  });
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ products, cart, orders }));
  }, [products, cart, orders]);

  const categories = ["All", "Mobiles", "Laptops", "Audio", "Wearables", "Accessories"];

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = category === "All" || p.category === category;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, category, search]);

  const addToCart = (product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) => (i.id === product.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...product, qty: 1 }];
    });
    setStatusMsg(`${product.title} cart mein add ho gaya.`);
  };

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const discount = Math.round(subtotal * discountRate);
  const totalAmount = Math.max(0, subtotal - discount);

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (COUPONS[code]) {
      setDiscountRate(COUPONS[code]);
      setStatusMsg(`Coupon ${code} applied (${Math.round(COUPONS[code] * 100)}% off).`);
    } else {
      setDiscountRate(0);
      setStatusMsg("Invalid coupon. Try WELCOME10 or ELECTRO15.");
    }
  };

  const placeOrder = async (e) => {
    e.preventDefault();
    if (!cart.length) return;

    const orderPayload = {
      address_snapshot: address,
      subtotal,
      discount,
      total_amount: totalAmount,
      payment_method: paymentMethod,
      payment_status: paymentMethod === "COD" ? "Pending" : "Paid (Demo)",
      order_status: "Placed"
    };

    let savedOrder = {
      id: `ORD-${Date.now()}`,
      created_at: new Date().toISOString(),
      items: cart,
      ...orderPayload
    };

    if (supabase) {
      const { data, error } = await supabase
        .from("orders")
        .insert([orderPayload])
        .select()
        .single();
      if (!error && data) {
        savedOrder = { ...data, items: cart };
      }
    }

    setOrders((prev) => [savedOrder, ...prev]);
    setCart([]);
    setDiscountRate(0);
    setCouponInput("");
    setStatusMsg(`Order ${savedOrder.id} place ho gaya!`);
    setView("orders");
  };

  const updateOrderStatus = (id, nextStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, order_status: nextStatus } : o))
    );
  };

  return (
    <div>
      <header style={{ background: "#2874f0", color: "#fff", padding: "12px 20px", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <strong style={{ fontSize: 20, cursor: "pointer" }} onClick={() => setView("store")}>
          ElectroKart
        </strong>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search mobiles, laptops, headphones..."
          style={{ flex: 1, minWidth: 220, padding: "8px 12px", borderRadius: 4, border: "none" }}
        />
        <button onClick={() => setView("store")}>Store</button>
        <button onClick={() => setView("cart")}>Cart ({cart.reduce((s, i) => s + i.qty, 0)})</button>
        <button onClick={() => setView("orders")}>Orders ({orders.length})</button>
        <button onClick={() => setView("admin")}>Admin</button>
      </header>

      <div style={{ background: "#fff", padding: "8px 20px", display: "flex", gap: 10, overflowX: "auto", borderBottom: "1px solid #e5e7eb" }}>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => { setCategory(cat); setView("store"); }}
            style={{
              padding: "6px 14px",
              borderRadius: 999,
              border: "1px solid #d1d5db",
              background: category === cat ? "#2874f0" : "#fff",
              color: category === cat ? "#fff" : "#111",
              cursor: "pointer"
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div style={{ maxWidth: 1160, margin: "12px auto 0", padding: "10px 14px", background: "#dcfce7", color: "#166534", borderRadius: 6 }}>
          {statusMsg}
        </div>
      )}

      <main style={{ maxWidth: 1160, margin: "16px auto", padding: "0 16px" }}>
        {view === "store" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 16 }}>
            {filteredProducts.map((p) => {
              const disc = Math.round(((p.mrp - p.price) / p.mrp) * 100);
              return (
                <div key={p.id} style={{ background: "#fff", borderRadius: 8, padding: 14, display: "flex", flexDirection: "column", justifyContent: "space-between", boxShadow: "0 1px 4px rgba(0,0,0,0.08)" }}>
                  <div>
                    <img src={p.image} alt={p.title} style={{ width: "100%", height: 170, objectFit: "cover", borderRadius: 6 }} />
                    <div style={{ fontSize: 12, color: "#6b7280", marginTop: 8 }}>{p.brand} · {p.category}</div>
                    <h3 style={{ margin: "4px 0", fontSize: 15 }}>{p.title}</h3>
                    <div style={{ fontSize: 13, color: "#15803d", fontWeight: 600 }}>★ {p.rating} ({p.reviewCount})</div>
                    <div style={{ marginTop: 8, display: "flex", gap: 8, alignItems: "baseline" }}>
                      <strong style={{ fontSize: 18 }}>₹{p.price.toLocaleString("en-IN")}</strong>
                      <span style={{ textDecoration: "line-through", color: "#9ca3af", fontSize: 13 }}>₹{p.mrp.toLocaleString("en-IN")}</span>
                      <span style={{ color: "#15803d", fontSize: 13, fontWeight: 600 }}>{disc}% off</span>
                    </div>
                  </div>
                  <button
                    onClick={() => addToCart(p)}
                    style={{ marginTop: 12, padding: "10px", background: "#ff9f00", color: "#111", border: "none", borderRadius: 6, fontWeight: 700, cursor: "pointer" }}
                  >
                    Add to Cart
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {view === "cart" && (
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16 }}>
            <div style={{ background: "#fff", padding: 16, borderRadius: 8 }}>
              <h3>Shopping Cart</h3>
              {!cart.length ? <p>Cart khali hai.</p> : cart.map((item) => (
                <div key={item.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid #eee" }}>
                  <div>
                    <strong>{item.title}</strong>
                    <div style={{ fontSize: 13, color: "#6b7280" }}>Qty: {item.qty} × ₹{item.price.toLocaleString("en-IN")}</div>
                  </div>
                  <strong>₹{(item.qty * item.price).toLocaleString("en-IN")}</strong>
                </div>
              ))}

              {cart.length > 0 && (
                <form onSubmit={placeOrder} style={{ marginTop: 16, display: "grid", gap: 10 }}>
                  <h4>Delivery Address & Payment</h4>
                  <input required placeholder="Full Name" value={address.full_name} onChange={(e) => setAddress({ ...address, full_name: e.target.value })} />
                  <input required placeholder="Phone Number" value={address.phone} onChange={(e) => setAddress({ ...address, phone: e.target.value })} />
                  <input required placeholder="Pincode" value={address.pincode} onChange={(e) => setAddress({ ...address, pincode: e.target.value })} />
                  <input required placeholder="House / Street / Area" value={address.address_line} onChange={(e) => setAddress({ ...address, address_line: e.target.value })} />
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <input required placeholder="City" value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} />
                    <input required placeholder="State" value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })} />
                  </div>
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                    <option value="COD">Cash on Delivery (COD)</option>
                    <option value="UPI_DEMO">UPI / Card (Demo Paid)</option>
                  </select>
                  <button type="submit" style={{ padding: 12, background: "#fb641b", color: "#fff", border: "none", borderRadius: 6, fontWeight: 700, cursor: "pointer" }}>
                    Place Order (₹{totalAmount.toLocaleString("en-IN")})
                  </button>
                </form>
              )}
            </div>

            <div style={{ background: "#fff", padding: 16, borderRadius: 8, height: "fit-content" }}>
              <h3>Price Details</h3>
              <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                <input value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="WELCOME10 / ELECTRO15" style={{ flex: 1 }} />
                <button type="button" onClick={applyCoupon}>Apply</button>
              </div>
              <p>Subtotal: ₹{subtotal.toLocaleString("en-IN")}</p>
              <p>Discount: -₹{discount.toLocaleString("en-IN")}</p>
              <hr />
              <strong>Total: ₹{totalAmount.toLocaleString("en-IN")}</strong>
            </div>
          </div>
        )}

        {view === "orders" && (
          <div style={{ background: "#fff", padding: 16, borderRadius: 8 }}>
            <h3>My Orders</h3>
            {!orders.length ? <p>Abhi koi order nahi hai.</p> : orders.map((o) => (
              <div key={o.id} style={{ padding: 12, border: "1px solid #e5e7eb", borderRadius: 6, marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <strong>{o.id}</strong>
                  <span>Status: <strong>{o.order_status}</strong></span>
                </div>
                <div style={{ fontSize: 13, color: "#6b7280", marginTop: 4 }}>
                  {o.address_snapshot?.full_name} · {o.payment_method} · Total: ₹{Number(o.total_amount).toLocaleString("en-IN")}
                </div>
              </div>
            ))}
          </div>
        )}

        {view === "admin" && (
          <div style={{ background: "#fff", padding: 16, borderRadius: 8 }}>
            <h3>Admin — Orders Management</h3>
            {!orders.length ? <p>Orders aane par yahan manage kar sakte ho.</p> : orders.map((o) => (
              <div key={o.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: 10, borderBottom: "1px solid #eee", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <strong>{o.id}</strong> — ₹{Number(o.total_amount).toLocaleString("en-IN")} ({o.address_snapshot?.city})
                </div>
                <select value={o.order_status} onChange={(e) => updateOrderStatus(o.id, e.target.value)}>
                  <option value="Placed">Placed</option>
                  <option value="Packed">Packed</option>
                  <option value="Shipped">Shipped</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
