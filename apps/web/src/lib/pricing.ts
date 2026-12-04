export type PricingConfig = {
  currency: string;
  bwPerPage: number;
  colorPerPage: number;
  a3Multiplier: number;
  taxPercent: number;
};

export type PricingInput = {
  pages: number;
  copies: number;
  colorMode: string;
  paperSize: string;
  duplex: boolean;
};

export type PricingSummary = {
  subtotal: number;
  taxAmount: number;
  total: number;
  taxPercent: number;
  currency: string;
};

function readNumber(value: unknown, fallback: number, min = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min ? parsed : fallback;
}

export function getPricingConfig(): PricingConfig {
  return {
    currency: process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || "₹",
    bwPerPage: readNumber(process.env.NEXT_PUBLIC_PRICE_BW_A4, 2),
    colorPerPage: readNumber(process.env.NEXT_PUBLIC_PRICE_COLOR_A4, 10),
    a3Multiplier: readNumber(process.env.NEXT_PUBLIC_PRICE_A3_MULTIPLIER, 2, 1),
    taxPercent: readNumber(process.env.NEXT_PUBLIC_TAX_PERCENT, 18),
  };
}

export function normalizePricingConfig(raw?: unknown): PricingConfig {
  const defaults = getPricingConfig();
  if (!raw || typeof raw !== "object") return defaults;
  const record = raw as Record<string, unknown>;
  return {
    currency: typeof record.currency === "string" && record.currency.trim() ? record.currency.trim().slice(0, 4) : defaults.currency,
    bwPerPage: readNumber(record.bwPerPage, defaults.bwPerPage),
    colorPerPage: readNumber(record.colorPerPage, defaults.colorPerPage),
    a3Multiplier: readNumber(record.a3Multiplier, defaults.a3Multiplier, 1),
    taxPercent: readNumber(record.taxPercent, defaults.taxPercent),
  };
}

export function calculateItemPrice(input: PricingInput, config: PricingConfig = getPricingConfig()): number {
  const baseRate = input.colorMode === "COLOR" ? config.colorPerPage : config.bwPerPage;
  const sizeMultiplier = input.paperSize === "A3" ? config.a3Multiplier : 1;
  const totalPages = Math.max(1, input.pages) * Math.max(1, input.copies);
  return Number((totalPages * baseRate * sizeMultiplier).toFixed(2));
}

export function calculateOrderPricing(items: PricingInput[], config: PricingConfig = getPricingConfig()): PricingSummary {
  const subtotal = Number(items.reduce((sum, item) => sum + calculateItemPrice(item, config), 0).toFixed(2));
  const taxAmount = Number(((subtotal * config.taxPercent) / 100).toFixed(2));
  const total = Number((subtotal + taxAmount).toFixed(2));
  return {
    subtotal,
    taxAmount,
    total,
    taxPercent: config.taxPercent,
    currency: config.currency,
  };
}

export function formatMoney(amount: number, currency = getPricingConfig().currency): string {
  return `${currency}${amount.toFixed(2)}`;
}
