import React, { useEffect, useRef, useState } from "react";
import '../../assets/styles/pos.css';

const STORE_NAMES = ["Grand Plaza"];
const STORAGE_KEY = "mallpos8";

const DEFAULT_ITEMS = [
  ["Cotton Tee", 799],
  ["Denim Jacket", 2499],
  ["Hoodie", 1599],
  ["Cap", 499],
  ["Sneakers", 3299],
  ["Loafers", 2799],
  ["Sandals", 1199],
  ["Socks 3-pack", 349],
  ["Wrist Watch", 4999],
  ["Smart Band", 2599],
  ["Wall Clock", 999],
  ["Watch Strap", 449],
  ["Perfume 50ml", 2199],
  ["Lipstick", 699],
  ["Face Wash", 349],
  ["Hair Serum", 899],
].map(([name, price], index) => ({
  store: STORE_NAMES[0],
  sku: `89010${1000 + index}`,
  name,
  price,
  stock: 12,
}));

const PAYMENT_METHODS = ["cash", "card", "upi", "wallet", "other"];

const NAVIGATION_ITEMS = [
  ["sale", "Sales"],
  ["returns", "Returns"],
  ["reports", "Reports"],
  ["inventory", "Inventory"],
  ["settings", "Settings"],
];

const createEmptyPayments = () => ({
  cash: "",
  card: "",
  upi: "",
  wallet: "",
  other: "",
});

const formatCurrency = (amount) =>
  `₹${Math.round(amount).toLocaleString("en-IN")}`;

const capitalize = (value) =>
  value.charAt(0).toUpperCase() + value.slice(1);

function readSavedData() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function Modal({ children, onClose }) {
  return (
    <div className="ov" onClick={onClose}>
      <div className="md" onClick={(event) => event.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

function App() {
  const savedData = readSavedData();

  const [items, setItems] = useState(savedData.items || DEFAULT_ITEMS);
  const [sales, setSales] = useState(savedData.sales || []);
  const [heldBills, setHeldBills] = useState(savedData.held || []);

  const [selectedStore, setSelectedStore] = useState(STORE_NAMES[0]);
  const [activeView, setActiveView] = useState("sale");
  const [cart, setCart] = useState([]);
  const [searchText, setSearchText] = useState("");
  const [message, setMessage] = useState("");

  const [discountType, setDiscountType] = useState("%");
  const [discountValue, setDiscountValue] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [customerRecord, setCustomerRecord] = useState(null);
  const [customerLookupStatus, setCustomerLookupStatus] = useState("idle");
  const [customerForm, setCustomerForm] = useState({
    name: "",
    phone: "",
    address: "",
  });
  const [customerSaving, setCustomerSaving] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [heldBillsModalOpen, setHeldBillsModalOpen] = useState(false);

  const [gstRate, setGstRate] = useState(18);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("cash");
  const [paymentAmounts, setPaymentAmounts] = useState(createEmptyPayments);

  const [currentTime, setCurrentTime] = useState(new Date());

  const searchInputRef = useRef(null);
  const discountInputRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ items, sales, held: heldBills })
      );
    } catch {
      // Keep the app running if browser storage is unavailable.
    }
  }, [items, sales, heldBills]);

  useEffect(() => {
    const timerId = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000);

    return () => clearInterval(timerId);
  }, []);

  async function searchCustomer() {
    const query = customerId.trim();
  
    if (!query) {
      showMessage("Enter a phone number or user ID.");
      return;
    }
  
    setCustomerRecord(null);
    setCustomerLookupStatus("loading");
  
    try {
      const response = await fetch(
        `http://localhost:8000/api/cust-get?q=${encodeURIComponent(query)}`
      );
  
      if (!response.ok) throw new Error("Search failed");
  
      const result = await response.json();
  
      if (result?.customer) {
        setCustomerRecord(result.customer);
        setCustomerForm({
          name: result.customer.name || "",
          phone: result.customer.phone || "",
          address: result.customer.address || "",
        });
        setCustomerLookupStatus("found");
      } else {
        setCustomerLookupStatus("not-found");
      }
    } catch {
      setCustomerLookupStatus("error");
    }
  }

  async function registerCustomer() {
    const name = customerForm.name.trim();
    const phone = customerForm.phone.trim();
    const address = customerForm.address.trim();

    if (!name || !phone || !address) {
      showMessage("Enter customer name, phone and address.");
      return;
    }

    setCustomerSaving(true);

    try {
      const response = await fetch("http://localhost:8000/api/cust-post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, address }),
      });

      if (!response.ok) {
        throw new Error(`Customer registration failed (${response.status})`);
      }

      const result = await response.json().catch(() => ({}));
      const registeredCustomer = result?.customer || result;

      setCustomerRecord({
        ...registeredCustomer,
        name: registeredCustomer.name || name,
        phone: registeredCustomer.phone || phone,
        address: registeredCustomer.address || address,
      });
      setCustomerId(registeredCustomer.user_id || phone);
      setCustomerLookupStatus("found");
      showMessage("Customer registered successfully.");
    } catch (error) {
      showMessage(
        "Could not register customer. Check the API server and CORS settings."
      );
    } finally {
      setCustomerSaving(false);
    }
  }

  const storeItems = items.filter((item) => item.store === selectedStore);
  const normalizedSearch = searchText.trim().toLowerCase();

  const matchingItems = normalizedSearch
    ? storeItems
        .filter(
          (item) =>
            item.sku.includes(normalizedSearch) ||
            item.name.toLowerCase().includes(normalizedSearch)
        )
        .slice(0, 6)
    : [];

  const cartLines = cart.map((cartItem) => ({
    ...items.find((item) => item.sku === cartItem.sku),
    qty: cartItem.qty,
  }));

  const subtotal = cartLines.reduce(
    (sum, line) => sum + line.price * line.qty,
    0
  );

  const enteredDiscount = Number(discountValue) || 0;
  const discountAmount = Math.min(
    subtotal,
    discountType === "%"
      ? (subtotal * enteredDiscount) / 100
      : enteredDiscount
  );

  const taxableAmount = subtotal - discountAmount;
  const gstAmount = (taxableAmount * gstRate) / 100;
  const grandTotal = Math.round(taxableAmount + gstAmount);

  const billsForStore = sales.filter(
    (sale) => sale.store === selectedStore
  );

  const completedSales = sales.filter((sale) => !sale.refunded);
  const totalSalesToday = completedSales.reduce(
    (sum, sale) => sum + sale.total,
    0
  );

  const totalPaid = Object.values(paymentAmounts).reduce(
    (sum, amount) => sum + (Number(amount) || 0),
    0
  );

  const changeDue = Math.max(0, totalPaid - grandTotal);

  function showMessage(text) {
    setMessage(text);
  }

  function addItemToCart(item) {
    const existingCartItem = cart.find(
      (cartItem) => cartItem.sku === item.sku
    );
    const currentQuantity = existingCartItem ? existingCartItem.qty : 0;

    if (currentQuantity + 1 > item.stock) {
      showMessage(
        item.stock
          ? `Only ${item.stock} in stock`
          : `${item.name} is out of stock`
      );
      return;
    }

    setMessage("");

    if (existingCartItem) {
      setCart((currentCart) =>
        currentCart.map((cartItem) =>
          cartItem.sku === item.sku
            ? { ...cartItem, qty: currentQuantity + 1 }
            : cartItem
        )
      );
    } else {
      setCart((currentCart) => [
        ...currentCart,
        { sku: item.sku, qty: 1 },
      ]);
    }
  }

  function changeCartQuantity(line, amount) {
    const newQuantity = line.qty + amount;

    if (newQuantity > line.stock) {
      showMessage(`Only ${line.stock} in stock`);
      return;
    }

    setCart((currentCart) =>
      currentCart
        .map((cartItem) =>
          cartItem.sku === line.sku
            ? { ...cartItem, qty: newQuantity }
            : cartItem
        )
        .filter((cartItem) => cartItem.qty > 0)
    );
  }

  function handleProductSearchKeyDown(event) {
    if (event.key !== "Enter" || !normalizedSearch) return;

    const exactMatch =
      storeItems.find((item) => item.sku === searchText.trim()) ||
      (matchingItems.length === 1 ? matchingItems[0] : null);

    if (exactMatch) {
      addItemToCart(exactMatch);
      setSearchText("");
    } else {
      showMessage("No exact match. Tap an item below.");
    }
  }

  function resetSale() {
    setCart([]);
    setDiscountValue("");
    setCustomerId("");
    setCustomerRecord(null);
    setCustomerLookupStatus("idle");
    setCustomerForm({ name: "", phone: "", address: "" });
    setSearchText("");
    setMessage("");

    setTimeout(() => {
      if (searchInputRef.current) {
        searchInputRef.current.focus();
      }
    }, 50);
  }

  function holdCurrentSale() {
    if (!cart.length) return;

    setHeldBills((currentBills) => [
      ...currentBills,
      {
        id: Date.now(),
        store: selectedStore,
        cart,
        phone: customerRecord?.phone || customerId,
        customer: customerRecord,
      },
    ]);

    resetSale();
  }

  function resumeHeldBill(heldBill) {
    setSelectedStore(heldBill.store);
    setCart(heldBill.cart);
    setCustomerId(heldBill.phone);
    setCustomerRecord(heldBill.customer || null);
    setHeldBills((currentBills) =>
      currentBills.filter((bill) => bill.id !== heldBill.id)
    );
    setHeldBillsModalOpen(false);
  }

  function completeSale() {
    const newSale = {
      id: `R${1000 + sales.length + 1}`,
      time: new Date().toLocaleString("en-IN"),
      store: selectedStore,
      lines: cartLines.map((line) => ({
        sku: line.sku,
        name: line.name,
        price: line.price,
        qty: line.qty,
      })),
      sub: subtotal,
      disc: discountAmount,
      gst: gstAmount,
      total: grandTotal,
      pay: {
        card: Number(paymentAmounts.card) || 0,
        upi: Number(paymentAmounts.upi) || 0,
        cash: (Number(paymentAmounts.cash) || 0) - changeDue,
        other:
          (Number(paymentAmounts.wallet) || 0) +
          (Number(paymentAmounts.other) || 0),
      },
      phone: customerRecord?.phone || customerId,
      customer: customerRecord,
      refunded: false,
    };

    setSales((currentSales) => [newSale, ...currentSales]);

    setItems((currentItems) =>
      currentItems.map((item) => {
        const soldLine = cartLines.find((line) => line.sku === item.sku);
        return soldLine
          ? { ...item, stock: item.stock - soldLine.qty }
          : item;
      })
    );

    setPaymentModalOpen(false);
    setReceipt(newSale);
    resetSale();
  }

  function refundSale(saleToRefund) {
    setSales((currentSales) =>
      currentSales.map((sale) =>
        sale.id === saleToRefund.id
          ? { ...sale, refunded: true }
          : sale
      )
    );

    setItems((currentItems) =>
      currentItems.map((item) => {
        const refundedLine = saleToRefund.lines.find(
          (line) => line.sku === item.sku
        );

        return refundedLine
          ? { ...item, stock: item.stock + refundedLine.qty }
          : item;
      })
    );
  }

  function openPaymentModal() {
    setPaymentAmounts({
      ...createEmptyPayments(),
      [selectedPaymentMethod]: String(grandTotal),
    });
    setPaymentModalOpen(true);
  }

  function setFullPaymentForMethod(method) {
    setPaymentAmounts({
      ...createEmptyPayments(),
      [method]: String(grandTotal),
    });
  }

  function renderSaleView() {
    return (
      <div className="mid">
        <div className="c">
          <div className="msg">{message}</div>

          <div className="sug">
            {matchingItems.map((item) => (
              <button
                key={item.sku}
                onClick={() => {
                  addItemToCart(item);
                  setSearchText("");
                }}
              >
                {item.name} · {formatCurrency(item.price)} · {item.stock} left
              </button>
            ))}
          </div>

          <div className="card tb">
            <div className="row h">
              <span>ITEM</span>
              <span>RATE</span>
              <span>QTY</span>
              <span>AMOUNT</span>
              <span />
            </div>

            {cartLines.length ? (
              cartLines.map((line) => (
                <div className="row" key={line.sku}>
                  <span>
                    {line.name}
                    <div className="mut">{line.sku}</div>
                  </span>

                  <span>{formatCurrency(line.price)}</span>

                  <span className="q">
                    <button onClick={() => changeCartQuantity(line, -1)}>
                      −
                    </button>
                    {line.qty}
                    <button onClick={() => changeCartQuantity(line, 1)}>
                      +
                    </button>
                  </span>

                  <b>{formatCurrency(line.price * line.qty)}</b>

                  <button
                    className="x"
                    aria-label={`Remove ${line.name}`}
                    onClick={() =>
                      setCart((currentCart) =>
                        currentCart.filter(
                          (cartItem) => cartItem.sku !== line.sku
                        )
                      )
                    }
                  >
                    ×
                  </button>
                </div>
              ))
            ) : (
              <div className="row mut">
                Scan a barcode to add the first item.
              </div>
            )}
          </div>

          <div className="card">
            <b>Customer phone / user ID</b>
            <input
              style={{ marginTop: 8 }}
              placeholder="Enter phone number or user id"
              value={customerId}
              onChange={(event) => setCustomerId(event.target.value)}
            />
            <button
            onClick={searchCustomer}
            disabled={customerLookupStatus === "loading"}
            >
            {customerLookupStatus === "loading"
                ? "Searching..."
                : "Search Customer"}
            </button>
            {customerLookupStatus === "loading" && (
              <div className="mut" style={{ marginTop: 8 }}>
                Searching customer...
              </div>
            )}

            {customerLookupStatus === "found" && customerRecord && (
              <div className="mut" style={{ marginTop: 8 }}>
                <b>{customerRecord.name}</b>
                <div>{customerRecord.user_id || "Customer"} · {customerRecord.phone}</div>
                {customerRecord.address && <div>{customerRecord.address}</div>}
              </div>
            )}

            {customerLookupStatus === "not-found" && (
              <div style={{ marginTop: 12 }}>
                <div className="mut">Customer not found. Register a new customer:</div>
                <input
                  style={{ marginTop: 8 }}
                  placeholder="Customer name"
                  value={customerForm.name}
                  onChange={(event) =>
                    setCustomerForm((current) => ({ ...current, name: event.target.value }))
                  }
                />
                <input
                  style={{ marginTop: 8 }}
                  placeholder="Phone number"
                  inputMode="tel"
                  value={customerForm.phone}
                  onChange={(event) =>
                    setCustomerForm((current) => ({ ...current, phone: event.target.value }))
                  }
                />
                <input
                  style={{ marginTop: 8 }}
                  placeholder="Address"
                  value={customerForm.address}
                  onChange={(event) =>
                    setCustomerForm((current) => ({ ...current, address: event.target.value }))
                  }
                />
                <button
                  style={{ marginTop: 8 }}
                  disabled={customerSaving}
                  onClick={registerCustomer}
                >
                  {customerSaving ? "Registering..." : "Register customer"}
                </button>
              </div>
            )}

            {customerLookupStatus === "error" && (
              <div className="mut" style={{ marginTop: 8 }}>
                Could not search customer. Check that the API server is running and allows this app through CORS.
              </div>
            )}
          </div>
        </div>

        <div className="s">
          <div className="sp">
            <div className="t">
              <span>Current Sale</span>
              <button onClick={resetSale}>Clear All</button>
            </div>

            <div className="b">
              <div className="fl">
                <span>Items</span>
                <b>
                  {cartLines.reduce((sum, line) => sum + line.qty, 0)}
                </b>
              </div>

              <div className="fl">
                <span>Subtotal</span>
                <b>{formatCurrency(subtotal)}</b>
              </div>

              <div className="fl">
                <span>Discount</span>
                <span className="fl">
                  <input
                    ref={discountInputRef}
                    style={{ width: 90 }}
                    inputMode="decimal"
                    value={discountValue}
                    onChange={(event) =>
                      setDiscountValue(event.target.value)
                    }
                  />
                  <button
                    onClick={() =>
                      setDiscountType((currentType) =>
                        currentType === "%" ? "₹" : "%"
                      )
                    }
                  >
                    {discountType}
                  </button>
                  <b>− {formatCurrency(discountAmount)}</b>
                </span>
              </div>

              <div className="fl">
                <span>GST {gstRate}%</span>
                <b>{formatCurrency(gstAmount)}</b>
              </div>
            </div>

            <div className="gt fl">
              <span>Total</span>
              <span>{formatCurrency(grandTotal)}</span>
            </div>
          </div>

          <button
            className="go"
            disabled={!cart.length}
            style={{ opacity: cart.length ? 1 : 0.5 }}
            onClick={openPaymentModal}
          >
            Proceed to Payment →
          </button>

          <div className="pm">
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method}
                className={selectedPaymentMethod === method ? "on2" : ""}
                onClick={() => setSelectedPaymentMethod(method)}
              >
                {capitalize(method)}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  function renderContentRows(title, content) {
    return (
      <div className="mid">
        <div className="c">
          {title}
          {content}
        </div>
      </div>
    );
  }

  function renderReturnsView() {
    return renderContentRows(
      <div className="mut">Recent bills for {selectedStore}</div>,
      <div className="card tb">
        {billsForStore.length ? (
          billsForStore.map((sale) => (
            <div
              className="row"
              key={sale.id}
              style={{ gridTemplateColumns: "1fr 2fr 1fr 1fr" }}
            >
              <b>{sale.id}</b>
              <span className="mut">
                {sale.time} · {sale.lines.length} item(s)
              </span>
              <b>{formatCurrency(sale.total)}</b>
              {sale.refunded ? (
                <span className="bad">Refunded</span>
              ) : (
                <button onClick={() => refundSale(sale)}>Refund</button>
              )}
            </div>
          ))
        ) : (
          <div className="row mut">No bills yet.</div>
        )}
      </div>
    );
  }

  function renderInventoryView() {
    return renderContentRows(
      <div className="mut">
        Stock for {selectedStore} (red = low)
      </div>,
      <div className="card">
        {storeItems.map((item) => (
          <div
            className="fl"
            key={item.sku}
            style={{ padding: "6px 0" }}
          >
            <span>
              {item.name}
              <div className="mut">{item.sku}</div>
            </span>

            <span className={item.stock <= 3 ? "bad" : ""}>
              {item.stock} in stock
            </span>

            <button
              onClick={() =>
                setItems((currentItems) =>
                  currentItems.map((currentItem) =>
                    currentItem.sku === item.sku
                      ? { ...currentItem, stock: currentItem.stock + 10 }
                      : currentItem
                  )
                )
              }
            >
              +10
            </button>
          </div>
        ))}
      </div>
    );
  }

  function renderReportsView() {
    return (
      <div className="mid">
        <div className="c">
          <div className="g2">
            {STORE_NAMES.map((storeName) => {
              const storeSales = sales.filter(
                (sale) =>
                  sale.store === storeName && !sale.refunded
              );

              const getPaymentTotal = (method) =>
                formatCurrency(
                  storeSales.reduce(
                    (sum, sale) => sum + (sale.pay[method] || 0),
                    0
                  )
                );

              return (
                <div className="card" key={storeName}>
                  <b>{storeName}</b>
                  <div className="big">
                    {formatCurrency(
                      storeSales.reduce(
                        (sum, sale) => sum + sale.total,
                        0
                      )
                    )}
                  </div>
                  <div className="mut">
                    {storeSales.length} bills · Cash {getPaymentTotal("cash")}
                    {" · Card "}
                    {getPaymentTotal("card")} · UPI {getPaymentTotal("upi")}
                    {" · Other "}
                    {getPaymentTotal("other")}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  function renderSettingsView() {
    return renderContentRows(
      <div className="card fl">
        <span>GST rate (%)</span>
        <input
          style={{ width: 100 }}
          inputMode="decimal"
          value={gstRate}
          onChange={(event) =>
            setGstRate(Number(event.target.value) || 0)
          }
        />
      </div>,
      <div className="mut">
        Staff login, printer and database settings are not built yet.
      </div>
    );
  }

  const views = {
    sale: renderSaleView,
    returns: renderReturnsView,
    reports: renderReportsView,
    inventory: renderInventoryView,
    settings: renderSettingsView,
  };

  const activeNavigationItem = NAVIGATION_ITEMS.find(
    ([viewName]) => viewName === activeView
  );

  return (
    <div className="app">
      <div className="nav">
        <div className="br">
          Grand Plaza
          <br />
          Shopping Mall
        </div>

        {NAVIGATION_ITEMS.map(([viewName, label]) => (
          <button
            key={viewName}
            className={activeView === viewName ? "on" : ""}
            onClick={() => setActiveView(viewName)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="main">
        <div className="hd">
          {activeView === "sale" ? (
            <input
              ref={searchInputRef}
              className="scan"
              autoFocus
              value={searchText}
              placeholder="Scan barcode or type name / SKU, then Enter"
              onChange={(event) => setSearchText(event.target.value)}
              onKeyDown={handleProductSearchKeyDown}
            />
          ) : (
            <b style={{ flex: 1, fontSize: 22 }}>
              {activeNavigationItem[1]}
            </b>
          )}

          <span className="mut">
            {currentTime.toLocaleString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </span>

          <span className="mut">Cashier: John</span>
        </div>

        {views[activeView]()}

        <div className="ft">
          <button onClick={holdCurrentSale}>Hold</button>
          <button onClick={resetSale}>Void</button>

          <button
            onClick={() => {
              setActiveView("sale");
              setTimeout(() => {
                if (discountInputRef.current) {
                  discountInputRef.current.focus();
                }
              }, 50);
            }}
          >
            Discount
          </button>

          <button onClick={() => setHeldBillsModalOpen(true)}>
            More · Held ({heldBills.length})
          </button>

          <div className="tt">
            Total Sales Today: {formatCurrency(totalSalesToday)}
          </div>
        </div>
      </div>

      {heldBillsModalOpen && (
        <Modal onClose={() => setHeldBillsModalOpen(false)}>
          <b>Held bills</b>

          {heldBills.length ? (
            heldBills.map((heldBill) => (
              <div className="fl" key={heldBill.id}>
                <span>
                  {heldBill.store} · {heldBill.cart.length} line(s)
                </span>
                <button onClick={() => resumeHeldBill(heldBill)}>
                  Resume
                </button>
              </div>
            ))
          ) : (
            <div className="mut">Nothing on hold.</div>
          )}
        </Modal>
      )}

      {paymentModalOpen && (
        <Modal onClose={() => setPaymentModalOpen(false)}>
          <b>Payment · {formatCurrency(grandTotal)}</b>

          {PAYMENT_METHODS.map((method) => (
            <div className="fl" key={method}>
              <span>{capitalize(method)}</span>

              <span className="fl">
                <input
                  style={{ width: 120 }}
                  inputMode="decimal"
                  value={paymentAmounts[method]}
                  onChange={(event) =>
                    setPaymentAmounts((currentAmounts) => ({
                      ...currentAmounts,
                      [method]: event.target.value,
                    }))
                  }
                />

                <button onClick={() => setFullPaymentForMethod(method)}>
                  Full
                </button>
              </span>
            </div>
          ))}

          <div className="fl">
            <span>
              {totalPaid >= grandTotal ? "Change due" : "Still to pay"}
            </span>
            <b className={totalPaid >= grandTotal ? "ok" : "bad"}>
              {formatCurrency(
                totalPaid >= grandTotal
                  ? changeDue
                  : grandTotal - totalPaid
              )}
            </b>
          </div>

          <button
            className="go"
            disabled={totalPaid < grandTotal}
            style={{ opacity: totalPaid < grandTotal ? 0.5 : 1 }}
            onClick={completeSale}
          >
            Complete sale
          </button>
        </Modal>
      )}

      {receipt && (
        <Modal onClose={() => setReceipt(null)}>
          <div className="rc">
            <b>
              Receipt {receipt.id} · {receipt.store}
            </b>
            <div className="mut">{receipt.time}</div>

            {receipt.lines.map((line) => (
              <div className="fl" key={line.sku}>
                <span>
                  {line.qty} × {line.name}
                </span>
                <span>
                  {formatCurrency(line.price * line.qty)}
                </span>
              </div>
            ))}

            <div className="fl">
              <span>GST</span>
              <span>{formatCurrency(receipt.gst)}</span>
            </div>

            <div className="fl big">
              <span>Total</span>
              <span>{formatCurrency(receipt.total)}</span>
            </div>
          </div>

          <div className="g2">
            <button onClick={() => window.print()}>Print</button>
            <button
              className="go"
              style={{ minHeight: 48, fontSize: 16 }}
              onClick={() => setReceipt(null)}
            >
              New sale
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export default App;
