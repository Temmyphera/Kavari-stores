// src/components/ReceiptModal.jsx
import React from "react";
import logo from "../assets/logo.png"; // your logo

export default function ReceiptModal({ isOpen, sale, onClose }) {
  if (!isOpen || !sale) return null;

  const printReceipt = () => {
    const html = `
      <html>
        <head>
          <title>Receipt</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              padding: 20px;
              text-align: center;
              color: #111;
            }
            .logo {
              width: 80px;
              margin-bottom: 8px;
            }
            h2 {
              margin: 4px 0;
              font-size: 20px;
              font-weight: 700;
            }
            .sub {
              font-size: 12px;
              color: #666;
              margin-bottom: 15px;
            }
            .line {
              margin: 15px 0;
              border-top: 1px dashed #999;
            }
            .row {
              text-align: left;
              font-size: 14px;
              margin: 6px 0;
            }
            .footer {
              margin-top: 18px;
              font-size: 12px;
              color: #444;
            }
          </style>
        </head>

        <body>
          <img class="logo" src="${window.location.origin}/logo.png"/>
          <h2>Kavari Store</h2>
          <div class="sub">Fashion • Accessories • Online Sales<br/>Tel: 07062262036</div>

          <div class="row"><b>Receipt No:</b> ${sale.id}</div>
          <div class="row"><b>Date:</b> ${sale.date}</div>

          <div class="line"></div>

          <div class="row"><b>Item:</b> ${sale.name}</div>
          <div class="row"><b>Quantity:</b> ${sale.qty}</div>
          <div class="row"><b>Total Amount:</b> ₦${Number(sale.amount).toLocaleString()}</div>

          ${
            sale.customer
              ? `<div class="row"><b>Customer:</b> ${sale.customer.name} (${sale.customer.phone})</div>`
              : ""
          }

          <div class="line"></div>

          <div class="footer">
            Thank you for shopping with Kavari Store.<br/>
            No refunds after 24 hours. Exchange allowed only if item is unused.
          </div>
        </body>
      </html>
    `;

    const w = window.open("", "_blank");
    w.document.write(html);
    w.document.close();
    w.print();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal receipt-modal" onClick={(e) => e.stopPropagation()}>
        <img src={logo} alt="logo" style={{ width: 70, margin: "0 auto", display: "block" }} />

        <h2 style={{ textAlign: "center", marginBottom: 6 }}>Kavari Store</h2>
        <p style={{ textAlign: "center", fontSize: 12, marginTop: 0 }}>
          Fashion • Accessories • Online Sales<br />Tel: 07062262036
        </p>

        <hr />

        <p><b>Receipt No:</b> {sale.id}</p>
        <p><b>Date:</b> {sale.date}</p>

        <hr />

        <p><b>Item:</b> {sale.name}</p>
        <p><b>Quantity:</b> {sale.qty}</p>
        <p><b>Total Amount:</b> ₦{Number(sale.amount).toLocaleString()}</p>

        {sale.customer && (
          <p><b>Customer:</b> {sale.customer.name} ({sale.customer.phone})</p>
        )}

        <hr />

        <p style={{ fontSize: 12 }}>
          Thank you for shopping with Kavari Store.<br />
          No refunds after 24 hours. Exchange allowed only if unused.
        </p>

        <div className="receipt-actions">
          <button className="primary" onClick={printReceipt}>Print</button>
          <button className="ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
