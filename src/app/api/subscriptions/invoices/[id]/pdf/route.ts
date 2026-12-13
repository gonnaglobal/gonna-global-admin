import { NextResponse } from "next/server";
import PDFDocument from "pdfkit";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";


type RouteContext = {
  params: Promise<{ id: string }>;
};

function formatDate(value: unknown): string {
  if (!value) return "Not available";

  const date =
    typeof (value as { toDate?: () => Date }).toDate === "function"
      ? (value as { toDate: () => Date }).toDate()
      : new Date(value as string);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function money(amount: unknown, currency: string): string {
  const value = Number(amount || 0) / 100;
  return `${currency} ${value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    await verifyAdminOrEmployee(request, "subscriptions");

    const { id } = await context.params;

    if (!id || id.length > 200 || id.includes("/")) {
      return NextResponse.json(
        { error: "Invalid receipt ID." },
        { status: 400 }
      );
    }

    const snapshot = await adminDb.collection("invoices").doc(id).get();

    if (!snapshot.exists) {
      return NextResponse.json(
        { error: "Receipt not found." },
        { status: 404 }
      );
    }

    const invoice = snapshot.data()!;
    const customer = invoice.customer || {};
    const seller = invoice.seller || {};
    const payment = invoice.payment || {};
    const currency = String(payment.currency || "INR").toUpperCase();

    if (invoice.documentType !== "payment_receipt") {
      return NextResponse.json(
        { error: "Unsupported document type." },
        { status: 400 }
      );
    }

    const chunks: Buffer[] = [];
    const pdf = new PDFDocument({
      size: "A4",
      margins: { top: 52, bottom: 52, left: 55, right: 55 },
      info: {
        Title: `Payment Receipt ${invoice.receiptNumber}`,
        Author: "Gonn'a Global",
        Subject: "Payment receipt",
      },
    });

    const pdfBuffer = new Promise<Buffer>((resolve, reject) => {
      pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
      pdf.on("end", () => resolve(Buffer.concat(chunks)));
      pdf.on("error", reject);
    });

    const left = 55;
    const right = 540;

    pdf
      .font("Helvetica-Bold")
      .fontSize(23)
      .fillColor("#163A63")
      .text("GONN'A GLOBAL", left, 55);

    pdf
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#64748b")
      .text("GLOBAL OPPORTUNITIES. GLOBAL POSSIBILITIES.", left, 84);

    pdf
      .font("Helvetica-Bold")
      .fontSize(19)
      .fillColor("#111827")
      .text("PAYMENT RECEIPT", left, 132);

    pdf
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#475569")
      .text(`Receipt No: ${invoice.receiptNumber || "Not available"}`, left, 166);

    pdf.text(`Issued: ${formatDate(invoice.issuedAt)}`, left, 182);

    pdf
      .moveTo(left, 211)
      .lineTo(right, 211)
      .strokeColor("#dbe3ec")
      .stroke();

    pdf
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor("#163A63")
      .text("ISSUED BY", left, 235);

    pdf
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#334155")
      .text(seller.legalName || "Gonn'a Global", left, 256, {
        width: 220,
      });

    pdf.text(seller.address || "Seller address not configured", left, 273, {
      width: 220,
    });

    pdf.text(
      seller.gstin ? `GSTIN: ${seller.gstin}` : "GSTIN: Not provided",
      left,
      310
    );

    pdf
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor("#163A63")
      .text("BILLED TO", 320, 235);

    pdf
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#334155")
      .text(customer.name || "Customer name not available", 320, 256, {
        width: 220,
      });

    pdf.text(customer.email || "Email not available", 320, 273, {
      width: 220,
    });

    pdf.text(
      customer.companyName || "Company: Not provided",
      320,
      290,
      { width: 220 }
    );

    pdf.text(
      customer.billingAddress || "Billing address not provided",
      320,
      307,
      { width: 220 }
    );

    pdf.text(
      customer.gstin ? `GSTIN: ${customer.gstin}` : "GSTIN: Not provided",
      320,
      341
    );

    pdf
      .moveTo(left, 380)
      .lineTo(right, 380)
      .strokeColor("#dbe3ec")
      .stroke();

    pdf
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor("#163A63")
      .text("PAYMENT DETAILS", left, 402);

    const rows: Array<[string, string]> = [
      ["Description", `${payment.plan || "Subscription"} - ${payment.billingCycle || "Plan"}`],
      ["Account type", String(payment.accountType || "Not available")],
      ["Payment ID", String(payment.razorpayPaymentId || invoice.paymentId || "Not available")],
      ["Order ID", String(payment.razorpayOrderId || "Not available")],
      ["Payment date", formatDate(payment.paidAt)],
      ["Payment status", "Captured"],
    ];

    let y = 430;

    for (const [label, value] of rows) {
      pdf
        .font("Helvetica")
        .fontSize(9)
        .fillColor("#64748b")
        .text(label, left, y, { width: 130 });

      pdf
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor("#1e293b")
        .text(value, 190, y, { width: 345 });

      y += 27;
    }

    y += 5;

    pdf
      .moveTo(left, y)
      .lineTo(right, y)
      .strokeColor("#dbe3ec")
      .stroke();

    y += 22;

    pdf
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor("#163A63")
      .text("PAYMENT SUMMARY", left, y);

    y += 27;

    pdf
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#475569")
      .text("Amount received", left, y);

    pdf
      .font("Helvetica-Bold")
      .fontSize(15)
      .fillColor("#111827")
      .text(money(payment.amount, currency), 340, y - 4, {
        width: 200,
        align: "right",
      });

    y += 35;

    pdf
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#64748b")
      .text(
        invoice.tax?.status === "configured"
          ? "Tax details are recorded in the invoice."
          : "GST details are not configured. This document is a payment receipt, not a GST tax invoice.",
        left,
        y,
        { width: 485 }
      );

    pdf
      .moveTo(left, 730)
      .lineTo(right, 730)
      .strokeColor("#dbe3ec")
      .stroke();

    pdf
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#64748b")
      .text(
        "Thank you for choosing Gonn'a Global.",
        left,
        746,
        { width: 485, align: "center" }
      );

    pdf.end();

    const buffer = await pdfBuffer;

    const safeNumber = String(invoice.receiptNumber || id).replace(
      /[^a-zA-Z0-9_-]/g,
      "_"
    );

    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeNumber}.pdf"`,
        "Content-Length": String(buffer.length),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Receipt PDF generation failed:", error);

    return NextResponse.json(
      { error: "Unable to generate receipt PDF." },
      { status: 500 }
    );
  }
}
