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

function readNumberEnv(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function getPricingConfig() {
  return {
    currency: process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || "₹",
    bwPerPage: readNumberEnv(process.env.NEXT_PUBLIC_PRICE_BW_A4, 2),
    colorPerPage: readNumberEnv(process.env.NEXT_PUBLIC_PRICE_COLOR_A4, 10),
    taxPercent: readNumberEnv(process.env.NEXT_PUBLIC_TAX_PERCENT, 18),
  };
}

export function calculateItemPrice(input: PricingInput): number {
  const config = getPricingConfig();
  const baseRate = input.colorMode === "COLOR" ? config.colorPerPage : config.bwPerPage;
  const sizeMultiplier = input.paperSize === "A3" ? 2 : 1;
  const totalPages = Math.max(1, input.pages) * Math.max(1, input.copies);
  return Number((totalPages * baseRate * sizeMultiplier).toFixed(2));
}

export function calculateOrderPricing(items: PricingInput[]): PricingSummary {
  const config = getPricingConfig();
  const subtotal = Number(items.reduce((sum, item) => sum + calculateItemPrice(item), 0).toFixed(2));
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
