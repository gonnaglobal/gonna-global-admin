import { NextResponse } from "next/server";
import { adminDb, FieldValue } from "@/lib/firebase-admin";
import { verifyAdmin } from "@/lib/admin-auth";

const PRICING_REF = adminDb
  .collection("platformConfig")
  .doc("subscriptionPricing");

const DEFAULT_PRICING = {
  usdToInr: 91,
  studentPro: { monthlyUsd: 29, yearlyUsd: 299 },
  institution: { monthlyUsd: 199, yearlyUsd: 1999 },
  mentor: {
    starter: { monthlyUsd: 49, yearlyUsd: 499 },
    professional: { monthlyUsd: 99, yearlyUsd: 999 },
    premium: { monthlyUsd: 149, yearlyUsd: 1499 },
  },
};

function validSavedPrice(value: unknown, fallback: number) {
  const price = Number(value);
  return Number.isFinite(price) && price > 0 ? price : fallback;
}

function formatPlan(saved: any, defaults: { monthlyUsd: number; yearlyUsd: number }) {
  const monthlyUsd = validSavedPrice(saved?.monthlyUsd, defaults.monthlyUsd);
  const yearlyUsd = validSavedPrice(saved?.yearlyUsd, defaults.yearlyUsd);

  return {
    monthlyUsd,
    yearlyUsd,
    monthlyInr: Math.round(monthlyUsd * 91),
    yearlyInr: Math.round(yearlyUsd * 91),
  };
}

function formatPricing(saved?: FirebaseFirestore.DocumentData) {
  return {
    usdToInr: 91,
    studentPro: formatPlan(saved?.studentPro, DEFAULT_PRICING.studentPro),
    institution: formatPlan(saved?.institution, DEFAULT_PRICING.institution),
    mentor: {
      starter: formatPlan(saved?.mentor?.starter, DEFAULT_PRICING.mentor.starter),
      professional: formatPlan(saved?.mentor?.professional, DEFAULT_PRICING.mentor.professional),
      premium: formatPlan(saved?.mentor?.premium, DEFAULT_PRICING.mentor.premium),
    },
  };
}

export async function GET(request: Request) {
  try {
    await verifyAdmin(request);
    const snapshot = await PRICING_REF.get();
    return NextResponse.json(formatPricing(snapshot.data()));
  } catch {
    return NextResponse.json(
      { error: "Unauthorized or unable to load pricing." },
      { status: 401 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    await verifyAdmin(request);

    const body = await request.json();
    const category = body.category || "studentPro";
    const monthlyUsd = Number(body.monthlyUsd);
    const yearlyUsd = Number(body.yearlyUsd);

    const validPrice = (value: number) =>
      Number.isFinite(value) &&
      value > 0 &&
      value <= 100000 &&
      Math.round(value * 100) === value * 100;

    if (!validPrice(monthlyUsd) || !validPrice(yearlyUsd)) {
      return NextResponse.json(
        { error: "Enter valid prices with up to two decimal places." },
        { status: 400 }
      );
    }

    let update: Record<string, unknown>;

    if (category === "studentPro") {
      update = { studentPro: { monthlyUsd, yearlyUsd } };
    } else if (category === "institution") {
      update = { institution: { monthlyUsd, yearlyUsd } };
    } else if (
      category === "mentor" &&
      ["starter", "professional", "premium"].includes(body.plan)
    ) {
      update = {
        mentor: {
          [body.plan]: { monthlyUsd, yearlyUsd },
        },
      };
    } else {
      return NextResponse.json(
        { error: "Invalid pricing category or mentor plan." },
        { status: 400 }
      );
    }

    await PRICING_REF.set(
      {
        usdToInr: 91,
        ...update,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    const snapshot = await PRICING_REF.get();

    return NextResponse.json({
      success: true,
      ...formatPricing(snapshot.data()),
    });
  } catch {
    return NextResponse.json(
      { error: "Unauthorized or unable to save pricing." },
      { status: 500 }
    );
  }
}
