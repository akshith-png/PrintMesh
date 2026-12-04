import { NextResponse } from "next/server";
import { z } from "zod";
import { hasSupabaseConfig } from "@/lib/env";
import { getPricingConfig, normalizePricingConfig } from "@/lib/pricing";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const pricingSchema = z.object({
  bwPerPage: z.coerce.number().min(0).max(1000),
  colorPerPage: z.coerce.number().min(0).max(1000),
  a3Multiplier: z.coerce.number().min(1).max(10),
  taxPercent: z.coerce.number().min(0).max(100),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const merchantRef = searchParams.get("merchantId")?.trim();

  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ pricing: getPricingConfig() });
  }

  try {
    const admin = createSupabaseAdminClient();
    if (merchantRef) {
      const isUuid = z.string().uuid().safeParse(merchantRef).success;
      const query = admin.from("merchants").select("pricing");
      const { data, error } = isUuid
        ? await query.eq("id", merchantRef).maybeSingle()
        : await query.eq("public_id", merchantRef).maybeSingle();
      if (error) return NextResponse.json({ pricing: getPricingConfig() });
      return NextResponse.json({ pricing: normalizePricingConfig(data?.pricing) });
    }

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: membership } = await supabase
      .from("merchant_users")
      .select("merchant_id")
      .eq("auth_user_id", user.id)
      .maybeSingle();
    if (!membership) return NextResponse.json({ error: "Merchant assignment required." }, { status: 403 });

    const { data, error } = await admin
      .from("merchants")
      .select("pricing")
      .eq("id", membership.merchant_id)
      .maybeSingle();
    if (error) return NextResponse.json({ pricing: getPricingConfig() });
    return NextResponse.json({ pricing: normalizePricingConfig(data?.pricing) });
  } catch {
    return NextResponse.json({ pricing: getPricingConfig() });
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: membership } = await supabase
      .from("merchant_users")
      .select("merchant_id")
      .eq("auth_user_id", user.id)
      .maybeSingle();
    if (!membership) return NextResponse.json({ error: "Merchant assignment required." }, { status: 403 });

    const body = await request.json();
    const parsed = pricingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter valid non-negative pricing values." }, { status: 400 });
    }

    const nextPricing = normalizePricingConfig(parsed.data);
    const admin = createSupabaseAdminClient();
    const { error } = await admin
      .from("merchants")
      .update({ pricing: nextPricing })
      .eq("id", membership.merchant_id);

    if (error) {
      if (error.message.includes("pricing")) {
        return NextResponse.json({ error: "Run migration 013_merchant_pricing.sql in Supabase first." }, { status: 503 });
      }
      return NextResponse.json({ error: "Could not save store pricing." }, { status: 502 });
    }

    return NextResponse.json({ pricing: nextPricing });
  } catch {
    return NextResponse.json({ error: "Could not save store pricing." }, { status: 400 });
  }
}
