import React, { useEffect, useRef, useState } from "react";
import '../../assets/styles/pos.css';
import { useAuth } from '@/auth'
import appConfig from '@/configs/app.config'
import ApiService from '@/services/ApiService'
import Button from '@/components/ui/Button'
import Notification from '@/components/ui/Notification'
import toast from '@/components/ui/toast'

async function pushData(data) {
    return ApiService.fetchDataWithAxios({
        url: '/create-pos-sales',
        method: 'post',
        data,
    })
}

const STORE_NAMES = ["Spot Benefit"];
const STORAGE_KEY = "mallpos8";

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
    const { signOut, user } = useAuth()

    const savedData = readSavedData();

    const [items, setItems] = useState([]);
    const [productsLoading, setProductsLoading] = useState(true);
    const [productsError, setProductsError] = useState("");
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
    const [customerResults, setCustomerResults] = useState([]);
    const [customerLookupStatus, setCustomerLookupStatus] = useState("idle");
    const [customerForm, setCustomerForm] = useState({
        name: "",
        phone: "",
        address: "",
    });
    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [receipt, setReceipt] = useState(null);
    const [heldBillsModalOpen, setHeldBillsModalOpen] = useState(false);

    const [gstRate, setGstRate] = useState(18);
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("cash");
    const [paymentAmounts, setPaymentAmounts] = useState(createEmptyPayments);

    const [currentTime, setCurrentTime] = useState(new Date());

    const searchInputRef = useRef(null);
    const discountInputRef = useRef(null);
    const [isSubmiting, setIsSubmiting] = useState(false)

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

    const SHOP_ID = user.skuId

    useEffect(() => {
        let ignore = false;

        async function fetchProducts() {
            setProductsLoading(true);
            setProductsError("");

            try {
            const response = await fetch(
                `${appConfig.apiPrefix}/get-shop-product-list/${SHOP_ID}`
            );

            if (!response.ok) {
                throw new Error("Unable to fetch products");
            }

            const result = await response.json();

            if (!ignore) {
                const products = Array.isArray(result)
                ? result
                : result.products || result.items || [];

                setItems(products);
            }
            } catch (error) {
            if (!ignore) {
                setProductsError(error.message);
            }
            } finally {
            if (!ignore) {
                setProductsLoading(false);
            }
            }
        }

        fetchProducts();

        return () => {
            ignore = true;
        };
    }, []);

  async function searchCustomer() {
    const query = customerId.trim();
  
    if (!query) {
      showMessage("Enter phone number or User ID");
      return;
    }
  
    setCustomerLookupStatus("loading");
  
    try {
      const response = await fetch(
        `${appConfig.apiPrefix}/cust-get?q=${encodeURIComponent(query)}`
      );
  
      if (!response.ok) throw new Error("Search failed");
  
      const result = await response.json();
  
      const customers = Array.isArray(result.customer)
        ? result.customer
        : result.customer
            ? [result.customer]
            : [];
  
      setCustomerResults(customers);
      setCustomerRecord(null);
  
      if (customers.length === 0) {
        const isPhone = /^\d{10}$/.test(query);
  
        const newCustomer = {
          name: "",
          phone: isPhone ? query : "",
          address: ""
        };
  
        setCustomerForm(newCustomer);
        setCustomerRecord(newCustomer);
        setCustomerLookupStatus("not-found");
      } else {
        setCustomerLookupStatus("found");
      }
  
    } catch (error) {
      setCustomerLookupStatus("error");
    }
  }

  function updateCustomerField(field, value) {
    setCustomerForm(previous => {
      const updated = {
        ...previous,
        [field]: value,
      };
  
      setCustomerRecord(updated);
      return updated;
    });
  }

  const storeItems = items.filter((item) => item.store === selectedStore);
  const normalizedSearch = searchText.trim().toLowerCase();

  const matchingItems = normalizedSearch
    ? storeItems
        .filter(
          (item) =>
            item.variety.includes(normalizedSearch) ||
            item.name.toLowerCase().includes(normalizedSearch)
        )
        .slice(0, 6)
    : [];

  const cartLines = cart.map((cartItem) => ({
    ...items.find((item) => item.variety === cartItem.variety),
    qty: cartItem.qty,
  }));

  const grossSubtotal = cartLines.reduce(
    (sum, line) => sum + line.price * line.qty,
    0
);

const enteredDiscount = Number(discountValue) || 0;

const discountAmount = Math.min(
    grossSubtotal,
    discountType === "%"
        ? (grossSubtotal * enteredDiscount) / 100
        : enteredDiscount
);

const discountedGross = grossSubtotal - discountAmount;

const gstAmount = cartLines.reduce((total, line) => {
    const lineTotal = line.price * line.qty;

    const lineDiscount = grossSubtotal > 0
        ? (discountAmount * lineTotal) / grossSubtotal
        : 0;

    const discountedLineTotal = lineTotal - lineDiscount;
    const rate = Number(line.gst) || 0;

    return total + (
        discountedLineTotal * rate / (100 + rate)
    );
}, 0);

const subtotal = discountedGross - gstAmount;

const grandTotal = discountedGross;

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
      (cartItem) => cartItem.variety === item.variety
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
          cartItem.variety === item.variety
            ? { ...cartItem, qty: currentQuantity + 1 }
            : cartItem
        )
      );
    } else {
      setCart((currentCart) => [
        ...currentCart,
        { variety: item.variety, qty: 1 },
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
          cartItem.variety === line.variety
            ? { ...cartItem, qty: newQuantity }
            : cartItem
        )
        .filter((cartItem) => cartItem.qty > 0)
    );
  }

  function handleProductSearchKeyDown(event) {
    if (event.key !== "Enter" || !normalizedSearch) return;

    const exactMatch =
      storeItems.find((item) => item.variety === searchText.trim()) ||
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

  async function completeSale() {
    setIsSubmiting(true)
    const newSale = {
      id: `R${1000 + sales.length + 1}`,
      skuId: SHOP_ID,
      time: new Date().toLocaleString("en-IN"),
      store: selectedStore,
      lines: cartLines.map((line) => ({
        variety: line.variety,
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
        wallet: Number(paymentAmounts.wallet) || 0,
        other: Number(paymentAmounts.other) || 0,
      },
      phone: customerRecord?.phone || customerId,
      customer: customerRecord,
      cashier: user.userName,
      refunded: false,
    };

    try{
        const resp = await pushData(newSale)
        
        if (resp) {
            sessionStorage.setItem('invoiceData', JSON.stringify(resp.invoice.original[0]));
            toast.push(
                <Notification type="success">Order Placed!</Notification>,
                { placement: 'top-center' },
            )
            setSales((currentSales) => [newSale, ...currentSales]);

            setItems((currentItems) =>
            currentItems.map((item) => {
                const soldLine = cartLines.find((line) => line.variety === item.variety);
                return soldLine
                ? { ...item, stock: item.stock - soldLine.qty }
                : item;
            })
            );

            setPaymentModalOpen(false);
            setReceipt(newSale);
            resetSale();
            // navigate(`/user/invoice2`, {
            //     state: resp.invoice.original[0],
            // })
            
        }
    }catch (e) {
        toast.push(
            <Notification type="danger">
                {e?.response?.data?.message || e.message.toString() || e.toString()}
            </Notification>,
            { placement: 'top-center' },
        )
    }
    setIsSubmiting(false)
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
          (line) => line.variety === item.variety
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
            {productsLoading ? (
            <p>Loading products...</p>
            ) : productsError ? (
            <p>{productsError}</p>
            ) : (
                <div></div>
            )}

            <div className="sug">
            {matchingItems.map((item) => (
                <button
                key={item.variety}
                onClick={() => {
                    addItemToCart(item);
                    setSearchText("");
                }}
                >
                {/* {item.name} · {formatCurrency(item.price)} · {item.stock} left */}
                {item.name} · {formatCurrency(item.price)}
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
                <div className="row" key={line.variety}>
                  <span>
                    {line.name}
                    <div className="mut">{line.variety}</div>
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
                          (cartItem) => cartItem.variety !== line.variety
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
            <div style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            width: "100%"
            }}>
            <input
                type="text"
                placeholder="Enter phone number or User ID"
                value={customerId}
                onChange={(event) => {
                setCustomerId(event.target.value);
                setCustomerRecord(null);
                setCustomerLookupStatus("idle");
                }}
                style={{
                flex: 1,
                minWidth: 0,
                padding: "10px 12px"
                }}
            />

            <button
                type="button"
                onClick={searchCustomer}
                disabled={customerLookupStatus === "loading"}
                style={{
                whiteSpace: "nowrap",
                padding: "10px 18px",
                backgroundColor: "#007bff",
                color: "#fff",
                border: "none",
                }}
            >
                {customerLookupStatus === "loading"
                ? "Searching..."
                : "Search Customer"}
            </button>
            </div>
            {customerLookupStatus === "loading" && (
              <div className="mut" style={{ marginTop: 8 }}>
                Searching customer...
              </div>
            )}

            {customerResults.length > 0 && (
  <div style={{ marginTop: "15px" }}>
    <h4>Select Customer</h4>

    <div style={{
      display: "flex",
      flexWrap: "wrap",
      gap: "12px"
    }}>
      {customerResults.map(customer => {
        const isSelected =
          customerRecord?.id === customer.id;

        return (
          <div
            key={customer.id}
            onClick={() => {
              setCustomerRecord(customer);

              setCustomerForm({
                name: customer.name || "",
                phone: customer.phone || "",
                address: customer.address || ""
              });

              setCustomerLookupStatus("selected");
            }}
            style={{
              flex: "1 1 220px",
              maxWidth: "320px",
              padding: "14px",
              border: isSelected
                ? "2px solid #2563eb"
                : "1px solid #ddd",
              background: isSelected
                ? "#eff6ff"
                : "#fff",
              borderRadius: "8px",
              cursor: "pointer",
              position: "relative",
              color: isSelected ? "#2563eb" : "#000"
            }}
          >
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "8px",
              color: isSelected ? "#2563eb" : "#000"
            }}>
              <strong>{customer.user_id}</strong>

              <span style={{
                color: isSelected ? "#2563eb" : "#999",
                fontWeight: "bold"
              }}>
                {isSelected ? "✓ Selected" : "○ Select"}
              </span>
            </div>

            <div>Name: {customer.name || "-"}</div>
            <div>Phone: {customer.phone || "-"}</div>
            <div>Address: {customer.address || "-"}</div>
          </div>
        );
      })}
    </div>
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
                    updateCustomerField("name", event.target.value)
                  }
                />
                <input
                  style={{ marginTop: 8 }}
                  placeholder="Phone number"
                  inputMode="tel"
                  value={customerForm.phone}
                  onChange={(event) =>
                    updateCustomerField("phone", event.target.value)
                  }
                />
                <input
                  style={{ marginTop: 8 }}
                  placeholder="Address"
                  value={customerForm.address}
                  onChange={(event) =>
                    updateCustomerField("address", event.target.value)
                  }
                />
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
                    disabled={true}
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
                <span>GST</span>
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
            key={item.variety}
            style={{ padding: "6px 0" }}
          >
            <span>
              {item.name}
              <div className="mut">{item.variety}</div>
            </span>

            <span className={item.stock <= 3 ? "bad" : ""}>
              {item.stock} in stock
            </span>

            <button
              onClick={() =>
                setItems((currentItems) =>
                  currentItems.map((currentItem) =>
                    currentItem.variety === item.variety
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
          Spot Benefit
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
              placeholder="Scan barcode or type name then Enter"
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

          <span className="mut">Cashier: {user.userName}</span>
            <button onClick={() => {
                signOut({authority: user.authority[0]})
            }}>
                Log Out
            </button>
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

          {/* <div className="tt">
            Total Sales Today: {formatCurrency(totalSalesToday)}
          </div> */}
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
                  value={Math.round(paymentAmounts[method])}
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

          <Button
                className="go"
                disabled={totalPaid < grandTotal}
                style={{ opacity: totalPaid < grandTotal ? 0.5 : 1 }}
                loading={isSubmiting}
                onClick={completeSale}
                variant="solid"
                type="submit"
            >
                Complete sale
            </Button>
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
              <div className="fl" key={line.variety}>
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
            <button onClick={() => window.open(`/pos/receipt`, '_blank')}>Print</button>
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
