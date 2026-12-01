import React from "react";
import { useLocation } from 'react-router'
import '../../assets/styles/receipt.css';

// Edit these with your real shop details.
export const DEFAULT_SHOP = {
  name: "Spot Benefit",
  sub: "Moran Shopping Mall",
  address: ["Address 1,2,3", "Moran, Assam, India"],
  phone: "91XXXXXXXXXX",
  pin: "000000",
  email: "store@example.com",
  gstin: "7EXAMPLE1234X1Z5",
  terms: [
    "Goods once sold will not be taken back or exchanged without the bill.",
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

  const location = useLocation()
  const sale = location.state
  const shop = DEFAULT_SHOP
  const cashier = "Pulin"

  let total = 0, tax = 0
  sale.items.map((item) => {
      let current_total = (item.quantity * item.amount) / Number(`1.${Math.round(item?.tax)}`)
      total += current_total
      tax += (item.quantity * item.amount) - current_total
  })

  // Dummy data feeding
  sale.pay = { cash: sale.total, card: 0, upi: 0, other: 0 };

  const d = new Date(sale.created_at || Date.now());
  const date = `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${String(d.getFullYear()).slice(2)}`;
  const time = `${pad(d.getHours() % 12 || 12)}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${d.getHours() < 12 ? "AM" : "PM"}`;

  const taxable = sale.gross_total;
  const totalSale = taxable + sale.igst_total;
  const totalQty = sale.items.reduce((a, l) => a + l.qty, 0);
  const balance = sale.balance || 0;
  const half = sale.gst / 2;
  const rate = taxable ? Math.round((sale.gst / taxable) * 100) : 0;
  const payments = [
    ["Cash", (sale.pay.cash || 0) + balance],
    ["Card", sale.pay.card],
    ["UPI", sale.pay.upi],
    ["Other", sale.pay.other],
  ].filter(([, amt]) => amt > 0);

  return (
    <div className="rcpt">
      <div className="ctr">
        <b>{shop.name}</b>
        <div>{shop.sub}</div>
        {shop.address.map((line) => <div key={line}>{line}</div>)}
        <div>PH: {shop.phone}</div>
        <div>PIN No.: {shop.pin}</div>
        <div>E-Mail: {shop.email}</div>
        <div>{shop.cin}</div>
        <div>GSTIN No: {shop.gstin}</div>
      </div>
      <hr />
      <div className="ctr tt">Tax Invoice</div>
      <hr />
      <Row left={`Invoice No : Pos/${sale.id}`} right="Original" className="b" />
      <div>Date : {date} &nbsp; TIME : {time}</div>
      <div>Cashier: {cashier}</div>
      <div>Tax Invoice No: {sale.id}</div>
      <hr />
      {sale.phone ? <div>Customer Mobile: {sale.phone}</div> : null}
      <div>Payment Ref Details: N/A</div>
      <hr />

      <div className="rg hd">
        <span>SI</span><span>Product / Barcode</span><span>Qty</span><span>Rate</span><span>Disc.</span><span>Amount</span>
      </div>
      {sale.items.map((l, i) => (
        <div className="it" key={l.id}>
          <div className="rg">
            <span>{i + 1}</span>
            <span>{l.name.toUpperCase()}</span>
            <span>{money(l.quantity)}</span>
            <span>{money(l.gross)}</span>
            <span>0.00</span>
            <span>{money(l.gross * l.quantity)}</span>
          </div>
          <div className="rg sub">
            <span />
            <span>{l.id}</span>
            <span style={{ gridColumn: "3 / 6" }}>{l.hsn}</span>
            <span>SM:0</span>
          </div>
        </div>
      ))}
      <hr />
      <Row left={`Total : ${totalQty.toFixed(2)}`} right={money(sale.sub)} className="b" />
      <div className="mut2">{amountInWords(sale.total)}</div>

      <div className="box">
        {payments.map(([name, amt]) => <Row key={name} left={name} right={money(amt)} />)}
        <Row left={`Customer Paid : ${money(sale.paid || sale.total)}`} right="" />
        <Row left={`Balance Refund : ${money(balance)}`} right="" />
      </div>

      {sale.disc > 0 && <Row left="Discount" right={money(-sale.disc)} />}
      <Row left="Total Sale :" right={money(totalSale)} className="b" />
      <Row left="Round Off:" right={money(sale.total - totalSale)} className="b" />
      <Row left="Net Payable :" right={money(sale.total)} className="b t2" />

      <div className="box">
        <div>GST Summary</div>
        <table>
          <thead>
            <tr>{["Description", "Taxable", "CGST", "SGST", "ESS"].map((h) => <th key={h}>{h}</th>)}</tr>
          </thead>
          <tbody>
            <tr><td>GST {rate}%</td><td>{money(taxable)}</td><td>{money(half)}</td><td>{money(half)}</td><td>0.00</td></tr>
            <tr className="b"><td>Totals:</td><td>{money(taxable)}</td><td>{money(half)}</td><td>{money(half)}</td><td>0.00</td></tr>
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