import { NextResponse } from "next/server";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";


function toIso(value: any): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  return null;
}

export async function GET(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "subscriptions");

    const snapshot = await adminDb
      .collection("invoices")
      .orderBy("issuedAt", "desc")
      .limit(500)
      .get();

    const invoices = snapshot.docs.map((doc) => {
      const item = doc.data();

      return {
        id: doc.id,
        ...item,
        issuedAt: toIso(item.issuedAt),
      };
    });

    return NextResponse.json({
      invoices,
      recordsReturned: invoices.length,
      recordsLimit: 500,
    });
  } catch (error) {
    console.error("Invoice history fetch failed:", error);
    return NextResponse.json(
      { error: "Unable to fetch invoice history." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "subscriptions");

    const body = await request.json();
    const paymentId = String(body.paymentId || "").trim();

    if (!paymentId || paymentId.length > 200) {
      return NextResponse.json(
        { error: "A valid payment ID is required." },
        { status: 400 }
      );
    }

    const paymentRef = adminDb.collection("payments").doc(paymentId);
    const invoiceRef = adminDb.collection("invoices").doc(paymentId);

    const paymentSnapshot = await paymentRef.get();

    if (!paymentSnapshot.exists) {
      return NextResponse.json(
        { error: "Payment record not found." },
        { status: 404 }
      );
    }

    const payment = paymentSnapshot.data()!;

    if (String(payment.status || "").toLowerCase() !== "captured") {
      return NextResponse.json(
        { error: "Documents can only be generated for captured payments." },
        { status: 400 }
      );
    }

    const userId = String(payment.userId || "");

    if (!userId) {
      return NextResponse.json(
        { error: "Customer information is unavailable." },
        { status: 400 }
      );
    }

    const userSnapshot = await adminDb.collection("users").doc(userId).get();
    const user = userSnapshot.data() || {};

    const year = new Date().getFullYear();
    const counterRef = adminDb.collection("systemCounters").doc(`receipts-${year}`);

    const result = await adminDb.runTransaction(async (transaction) => {
      const [existingInvoice, counterSnapshot] = await Promise.all([
        transaction.get(invoiceRef),
        transaction.get(counterRef),
      ]);

      if (existingInvoice.exists) {
        return {
          created: false,
          invoice: { id: existingInvoice.id, ...existingInvoice.data() },
        };
      }

      const nextNumber = Number(counterSnapshot.data()?.value || 0) + 1;
      const receiptNumber = `GGR-${year}-${String(nextNumber).padStart(6, "0")}`;

      const invoice = {
        paymentId,
        userId,
        receiptNumber,
        documentType: "payment_receipt",
        documentStatus: "issued",
        customer: {
          name: String(user.fullName || user.displayName || ""),
          email: String(user.email || ""),
          companyName: String(user.companyName || ""),
          billingAddress: String(user.billingAddress || ""),
          gstin: String(user.gstin || user.GSTIN || ""),
        },
        seller: {
          legalName: process.env.BILLING_LEGAL_NAME || "",
          address: process.env.BILLING_ADDRESS || "",
          gstin: process.env.BILLING_GSTIN || "",
        },
        payment: {
          razorpayPaymentId: String(payment.razorpayPaymentId || paymentId),
          razorpayOrderId: String(payment.razorpayOrderId || ""),
          amount: Number(payment.amount || 0),
          currency: String(payment.currency || "").toUpperCase(),
          plan: String(payment.plan || ""),
          accountType: String(payment.accountType || ""),
          billingCycle: String(payment.billingCycle || ""),
          paidAt: toIso(payment.paidAt),
        },
        tax: {
          status: "not_configured",
          taxableAmount: null,
          taxRate: null,
          taxAmount: null,
          totalAmount: Number(payment.amount || 0),
        },
        issuedAt: Timestamp.now(),
        createdAt: FieldValue.serverTimestamp(),
        createdBy: "super-admin",
      };

      transaction.set(counterRef, {
        value: nextNumber,
        updatedAt: FieldValue.serverTimestamp(),
      });

      transaction.create(invoiceRef, invoice);

      return {
        created: true,
        invoice: { id: paymentId, ...invoice },
      };
    });

    return NextResponse.json(result, {
      status: result.created ? 201 : 200,
    });
  } catch (error) {
    console.error("Invoice generation failed:", error);
    return NextResponse.json(
      { error: "Unable to generate payment receipt." },
      { status: 500 }
    );
  }
}
