export type StructuredPriceInput = {
  salePriceAmount?: number;
  originalPriceAmount?: number;
  promotionText?: string;
};

export function normalizeMoneyAmount(value: unknown) {
  if (typeof value !== "number" && typeof value !== "string") {
    return undefined;
  }

  const text = String(value).trim();

  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)) {
    return undefined;
  }

  const amount = Number(text.replaceAll(",", ""));

  return Number.isSafeInteger(amount) &&
    amount > 0 &&
    amount <= 2147483647
      ? amount
      : undefined;
}

export function extractPrimaryMoneyAmount(value: string | undefined | null) {
  if (typeof value !== "string") return undefined;

  const match = value.trim().match(
    /^(?:原價|產地價|售價|活動價)?\s*(?:NT\$|\$)?\s*(\d+|\d{1,3}(?:,\d{3})+)$/
  );

  return match ? normalizeMoneyAmount(match[1]) : undefined;
}

export function formatMoneyAmount(amount: number) {
  return amount.toLocaleString("en-US");
}

export function formatOriginalPriceText(amount: number | undefined) {
  return amount ? `原價 $ ${formatMoneyAmount(amount)}` : undefined;
}

export function formatStandardPriceText(
  amount: number,
  category: string
) {
  const label = category === "外部廠商" ? "售價" : "產地價";
  return `${label} $ ${formatMoneyAmount(amount)}`;
}
