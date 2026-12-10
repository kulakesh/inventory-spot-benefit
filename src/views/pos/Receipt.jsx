import React, {useEffect} from "react";
import '../../assets/styles/receipt.css';
import dayjs from 'dayjs'

// Edit these with your real shop details.
export const DEFAULT_SHOP = {
  name: "Spot Benefit Shopping Mart",
  sub: "Moran",
  address: ["AT Road, Moran", "-"],
  phone: "919954364004",
  pin: "785670",
  email: "spotbenefitmkt@gmail.com",
  gstin: "18AFYFS2414P1Z2",
  terms: [
    "Customers are permitted to exchange or return products within 3 days from the date of purchase. The original purchase bill must be presented at the time of exchange or return. All products must be returned in their original condition, with price tags intact.",
    "Please check the items before leaving the counter.",
  ],
};

export const money = (n) =>
  Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// 1350 -> "Rs. One Thousand Three Hundred Fifty Only" (Indian numbering)
export function amountInWords(n) {
  const ones = "One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen".split(" ");
  const tens = "Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety".split(" ");
  const below100 = (x) => (x < 20 ? ones[x - 1] || "" : tens[Math.floor(x / 10) - 2] + (x % 10 ? " " + ones[(x % 10) - 1] : ""));
  const below1000 = (x) =>
    x > 99 ? ones[Math.floor(x / 100) - 1] + " Hundred" + (x % 100 ? " " + below100(x % 100) : "") : below100(x);
  const parts = [];
  for (const [unit, label] of [[10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"]]) {
    if (n >= unit) {
      parts.push(below1000(Math.floor(n / unit)) + " " + label);
      n %= unit;
    }
  }
  if (n) parts.push(below1000(n));
  return "Rs. " + (parts.join(" ") || "Zero") + " Only";
}

const pad = (n) => String(n).padStart(2, "0");

function Row({ left, right, className = "" }) {
  return (
    <div className={`rr ${className}`}>
      <span>{left}</span>
      <span>{right}</span>
    </div>
  );
}

/**
 * sale = {
 *   id, ts (ms), phone?, lines: [{sku, name, price, qty, hsn?}],
 *   sub, disc, gst, total,           // total is the rounded net payable
 *   pay: {cash, card, upi, other},   // cash = net of change given
 *   paid, balance                    // amount handed over, change returned
 * }
 */
export default function Receipt() {

  const sale = JSON.parse(sessionStorage.getItem('invoiceData'));
  const shop = DEFAULT_SHOP
  const cashier = sale.cashier || "N/A"
//   console.log('sale', sale);
  
  
  const totalQty = sale.items.reduce((a, l) => a + l.quantity, 0);

  useEffect(() => {
    const timer = setTimeout(() => {
      window.print();
    }, 500);
  
    return () => clearTimeout(timer);
  }, []);
  const toNumber = (value) =>
    Number(String(value).replace(/,/g, "")) || 0;
  const gstSummary = Object.values(
    sale.items.reduce((acc, item) => {
      const gst = toNumber(item.tax);
      const taxable = toNumber(item.gross);
      
      const taxAmount = toNumber(item.igst);
  
      if (!acc[gst]) {
        acc[gst] = {
          gst: gst,
          taxable: 0,
          cgst: 0,
          sgst: 0,
          cess: 0
        };
      }
  
      acc[gst].taxable += taxable;
  
      // Assuming intra-state GST
      acc[gst].cgst += taxAmount / 2;
      acc[gst].sgst += taxAmount / 2;
  
      return acc;
    }, {})
  ).map(item => ({
    GST: item.gst + "%",
    Taxable: item.taxable.toFixed(2),
    CGST: item.cgst.toFixed(2),
    SGST: item.sgst.toFixed(2),
    CESS: item.cess.toFixed(2)
  }));
  
  console.log(gstSummary);
  
  return (
    <div className="rcpt">
        <div className="w-full px-4 print:hidden flex justify-between items-center mt-3 mb-4">
        <button
            type="button"
            className="bg-green-600 hover:bg-green-700 text-white text-sm font-medium py-2 px-5 rounded shadow-sm transition cursor-pointer"
            onClick={() => window.print()}
        >
            🖨 Print
        </button>

        <button
            type="button"
            className="bg-red-600 hover:bg-red-700 text-white text-sm font-medium py-2 px-5 rounded shadow-sm transition cursor-pointer"
            onClick={() => window.close()}
        >
            ✕ Close
        </button>
        </div>
      <div className="ctr">
        <b>{shop.name}</b>
        <div>{shop.sub}</div>
        {shop.address.map((line) => <div key={line}>{line}</div>)}
        <div>PIN No.: {shop.pin}</div>
        <div>PH: {shop.phone}</div>
        <div>E-Mail: {shop.email}</div>
        <div>{shop.cin}</div>
        <div>GSTIN No: {shop.gstin}</div>
      </div>
      <hr />
      <div className="ctr tt">Tax Invoice</div>
      <hr />
      <Row left={`Invoice No : Pos/${sale.id}`} right="Original" className="b" />
      <div>Date : {dayjs.unix(sale.created_at).format('D MMM, YYYY h:mm a')}</div>
      <div>Cashier: {cashier}</div>
      <div>Tax Invoice No: {sale.id}</div>
      {/* <hr /> */}
      {sale.phone ? <div>Customer Mobile: {sale.phone}</div> : null}
      {/* <div>Payment Ref Details: N/A</div> */}
      <hr />

      <div className="rg hd">
        <span>SI</span><span>Item</span><span>Qty</span><span>Mrp</span><span>Rate</span><span>Amount</span>
      </div>
      {sale.items.map((l, i) => (
        <div className="it" key={l.id}>
          <div className="rg">
            <span>{i + 1}</span>
            <span>{l.name.toUpperCase()}</span>
            <span>{l.quantity}</span>
            <span>{l.mrp}</span>
            <span>{l.rate}</span>
            <span>{l.amount}</span>
          </div>
          <div className="rg sub">
            <span />
            <span>{l.id}</span>
            <span style={{ gridColumn: "3 / 6" }}>{l.hsn}</span>
            {/* <span>SM:0</span> */}
          </div>
        </div>
      ))}
      {/* <hr /> */}
      <Row left={`Total : ${totalQty.toFixed(2)}`} right={sale.amount} className="b" />
      <div className="mut2">{amountInWords(Math.round(sale.amount))}</div>

      {/* <div className="box">
        {payments.map(([name, amt]) => <Row key={name} left={name} right={money(amt)} />)}
        <Row left={`Customer Paid : ${money(sale.paid || sale.total)}`} right="" />
        <Row left={`Balance Refund : ${money(balance)}`} right="" />
      </div> */}

      {sale.disc > 0 && <Row left="Discount" right={money(-sale.disc)} />}
      <Row left="Before TAX Amount :" right={sale.gross_total} className="b" />
      <Row left="GST:" right={money(sale.igst_total)} className="b" />
      <Row left="Net Payable :" right={money(Math.round(sale.amount))} className="b t2" />

      <div className="box">
        <div>GST Summary</div>
        <table>
          <thead>
            <tr><th>Description</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>CESS</th></tr>
          </thead>
          <tbody>
            {gstSummary.map((g) => (
                <tr><td>GST {g.GST}</td><td>{money(g.Taxable)}</td><td>{money(g.CGST)}</td><td>{money(g.SGST)}</td><td>0.00</td></tr>
            ))}
            <tr className="b"><td>Totals:</td><td>{sale.gross_total}</td><td>{money(toNumber(sale.igst_total) / 2)}</td><td>{money(toNumber(sale.igst_total) / 2)}</td><td>0.00</td></tr>
          </tbody>
        </table>
      </div>

      <div className="terms">
        <b>*TERMS &amp; CONDITIONS.</b>
        {shop.terms.map((t) => <div key={t}>• {t}</div>)}
      </div>
      <div className="ctr" style={{ marginTop: 8 }}>Thank You Please Visit Again</div>
    </div>
  );
}