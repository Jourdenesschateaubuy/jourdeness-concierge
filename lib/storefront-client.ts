// Jourdeness storefront build: V3.8.6 — 龍血玫瑰皂改為自由配選項，不再單獨顯示商品卡。

export const categoryConfig = {
  本月優惠: ["全部", "組合優惠", "買一送一", "任選優惠"],
  臉部保養: ["全部", "龍血系列", "保濕修護", "亮白保養", "舒緩敏感", "面膜", "高級養護"],
  身體洗護: ["全部", "口腔護理", "手工皂", "洗髮沐浴", "身體保養", "身體舒壓"],
  健康補給: ["全部", "益生菌", "葉黃素", "膠原蛋白", "魚油"],
  精油香氛: ["全部", "單方精油", "複方精油", "七序精油", "精萃油", "美體精油保養", "精油配件", "擴香設備"],
  新品預告: ["全部"],

  // 以下舊分類保留為資料型別相容與內部搜尋用，不再顯示為前台主分類。
  本月精選: ["全部", "回購主打", "組合優惠", "高級養護"],
  保養美肌: ["全部", "龍血系列", "薰衣草系列", "水光肌能系列", "櫻の雪傳明酸美白系列", "玫瑰超微晶萃系列", "肌光緊緻速妍系列", "冰河淨化系列", "杏仁酸系列", "冷杉系列", "面膜"],
  健康保健: ["全部", "益生菌系列", "晶眸保健系列", "美妍飲品系列", "口腔保健", "魚油組合"],
  組合價: ["全部", "本月主打", "保健食品組合", "貼布組合", "牙膏組合", "保養套組", "肥皂組合", "護唇膏組合", "面膜組合"],
  全部: ["全部"],
  保養品: ["全部", "冷杉系列", "薰衣草系列", "龍血系列", "INSK乳酸平衡系列", "水光肌能系列", "晶淬雪系列", "玫瑰超微晶萃系列", "肌光緊緻速妍系列", "冰河淨化系列", "櫻の雪傳明酸美白系列", "茶樹控油系列", "杏仁酸系列", "膠原蛋白系列", "鳳梨酵素系列", "防曬", "特殊護理", "頂級養護", "面膜"],
  保健食品: ["全部", "益生菌系列", "晶眸保健系列", "美妍飲品系列"],
  洗沐: ["全部", "洗沐系列", "阿甘綠柔護髮系列"],
  精油: ["全部", "單方精油", "複方精油", "七序精油", "精萃油", "美體精油保養", "精油配件", "擴香設備"],
  牙膏: ["全部", "牙膏"],
  肥皂: ["全部", "肥皂"],
  護唇膏: ["全部", "護唇膏"],
  護手霜: ["全部", "護手霜"],
  香水: ["全部", "香水"],
  面膜: ["全部", "保濕面膜", "亮白面膜", "修護面膜", "面膜組合"],
  貼布: ["全部", "貼布"],
  外部廠商: ["全部"],
} as const;

export type MainCategory = keyof typeof categoryConfig;

export type Product = {
  spaPricePublic?: boolean;
  legacyContent?: Partial<Product>;
  salesMode?: import("./product-sales-mode").ProductSalesMode;
  id: number;
  displayCode?: string;
  name: string;
  category: MainCategory;
  series: string;
  storefrontCategory?: MainCategory;
  // 結構化價格欄位。舊 price/originalPrice 暫時保留作前台相容與回滾。
  salePriceAmount?: number;
  originalPriceAmount?: number;
  promotionText?: string;
  originalPrice?: string;
  price: string;
  image: string;
  description: string;

  // 正式商城欄位：首頁商品卡 / 商品資訊頁可分開維護
  cardName?: string;
  cardSubtitle?: string;
  spec?: string;
  intro?: string;
  priceNote?: string;
  expiryNote?: string;
  internalExpiryDate?: string; // 內部庫存管理用；前台可不顯示
  features?: string[];
  suitableFor?: string[];
  usage?: string;
  notice?: string;
  gallery?: string[];
  expandedInfo?: Array<{
    title: string;
    content: string;
  }>;
};

export type CartItem = {
  cartKey: string;
  product: Product;
  quantity: number;
};

export type CustomerForm = {
  customerName: string;
  lineId: string;
  phone: string;
  deliveryMethod: string;
  address: string;
  note: string;
};

export type LineProfile = {
  userId: string;
  displayName: string;
  pictureUrl?: string;
  statusMessage?: string;
};

type LiffProfile = {
  userId: string;
  displayName: string;
  pictureUrl?: string;
  statusMessage?: string;
};

type LiffApi = {
  init: (config: { liffId: string }) => Promise<void>;
  isLoggedIn: () => boolean;
  login: () => void;
  getProfile: () => Promise<LiffProfile>;
};

declare global {
  interface Window {
    liff?: LiffApi;
  }
}

// V3.3.0：主視覺改為單張滿版圖片，首頁主要區塊去卡片化，活動入口改為流動式橫列。
export const CART_STORAGE_KEY = "jourdeness_saved_cart_v2";
export const CUSTOMER_DRAFT_STORAGE_KEY = "jourdeness_customer_draft_v1";
export const LINE_PROFILE_STORAGE_KEY = "jourdeness_line_profile_v1";
export const LAST_ORDER_NUMBER_STORAGE_KEY = "jourdeness_last_order_number_v1";
export const LINE_LIFF_ID = process.env.NEXT_PUBLIC_LINE_LIFF_ID || "";
export const LIFF_SDK_SRC = "https://static.line-scdn.net/liff/edge/2/sdk.js";

export function buildSimpleCartKey(productId: number) {
  return `product-${productId}`;
}

export const MASK_BUCKET_PRODUCT_IDS_V361 = new Set<number>([]);
export const MASK_BUCKET_UNIT_PRICE_V361 = 599;

type MaskPromotionCountsV361 = {
  single: number;
  two: number;
  five: number;
};

type MaskPromotionV361 = {
  quantity: number;
  totalPrice: number;
  regularPrice: number;
  savings: number;
  giftSheetCount: number;
  counts: MaskPromotionCountsV361;
  label: string;
};

export function calculateMaskPromotionV361(quantity: number): MaskPromotionV361 {
  const safeQuantity = Math.max(0, Math.floor(quantity));
  const emptyCounts: MaskPromotionCountsV361 = { single: 0, two: 0, five: 0 };

  if (safeQuantity === 0) {
    return {
      quantity: 0,
      totalPrice: 0,
      regularPrice: 0,
      savings: 0,
      giftSheetCount: 0,
      counts: emptyCounts,
      label: "尚未選購",
    };
  }

  type PromotionState = {
    cost: number;
    counts: MaskPromotionCountsV361;
  };

  const plans: Array<{
    size: number;
    price: number;
    key: keyof MaskPromotionCountsV361;
  }> = [
    { size: 1, price: 599, key: "single" },
    { size: 2, price: 1100, key: "two" },
    { size: 5, price: 2750, key: "five" },
  ];

  const states: Array<PromotionState | null> = Array(safeQuantity + 1).fill(null);
  states[0] = { cost: 0, counts: { ...emptyCounts } };

  const isBetter = (candidate: PromotionState, current: PromotionState | null) => {
    if (!current) return true;
    if (candidate.cost !== current.cost) return candidate.cost < current.cost;
    if (candidate.counts.five !== current.counts.five) {
      return candidate.counts.five > current.counts.five;
    }
    if (candidate.counts.two !== current.counts.two) {
      return candidate.counts.two > current.counts.two;
    }
    return candidate.counts.single < current.counts.single;
  };

  for (let currentQuantity = 1; currentQuantity <= safeQuantity; currentQuantity += 1) {
    plans.forEach((plan) => {
      if (currentQuantity < plan.size) return;
      const previous = states[currentQuantity - plan.size];
      if (!previous) return;

      const nextCounts = { ...previous.counts };
      nextCounts[plan.key] += 1;
      const candidate: PromotionState = {
        cost: previous.cost + plan.price,
        counts: nextCounts,
      };

      if (isBetter(candidate, states[currentQuantity])) {
        states[currentQuantity] = candidate;
      }
    });
  }

  const best = states[safeQuantity] ?? {
    cost: safeQuantity * MASK_BUCKET_UNIT_PRICE_V361,
    counts: { single: safeQuantity, two: 0, five: 0 },
  };
  const labelParts: string[] = [];

  if (best.counts.five > 0) {
    labelParts.push(`5桶優惠${best.counts.five > 1 ? ` × ${best.counts.five}` : ""}`);
  }
  if (best.counts.two > 0) {
    labelParts.push(`2桶優惠${best.counts.two > 1 ? ` × ${best.counts.two}` : ""}`);
  }
  if (best.counts.single > 0) {
    labelParts.push(`單桶${best.counts.single > 1 ? ` × ${best.counts.single}` : ""}`);
  }

  const regularPrice = safeQuantity * MASK_BUCKET_UNIT_PRICE_V361;

  return {
    quantity: safeQuantity,
    totalPrice: best.cost,
    regularPrice,
    savings: Math.max(regularPrice - best.cost, 0),
    giftSheetCount: best.counts.five * 10,
    counts: best.counts,
    label: labelParts.join("＋"),
  };
}

export function getMaskBucketQuantityV361(items: CartItem[]) {
  return items.reduce((total, item) => {
    if (!MASK_BUCKET_PRODUCT_IDS_V361.has(item.product.id)) return total;
    return total + item.quantity;
  }, 0);
}

export function getMaskPromotionNoticeV361(quantity: number) {
  const promotion = calculateMaskPromotionV361(quantity);

  if (promotion.savings > 0) {
    const giftText = promotion.giftSheetCount > 0
      ? `，另贈 ${promotion.giftSheetCount} 片`
      : "";
    return `✓ 已自動套用${promotion.label}｜優惠價 NT$${promotion.totalPrice.toLocaleString("zh-TW")}，現省 NT$${promotion.savings.toLocaleString("zh-TW")}${giftText}`;
  }

  if (quantity === 1) {
    return "已加入購物車｜再選 1 桶可享任選 2 桶 NT$1,100";
  }

  return "已加入購物車";
}

export const sevenSequenceOilIdsV354 = new Set([87, 88, 89, 90, 91, 92, 93]);

export const sevenSequenceOilOrderV377 = [87, 91, 93, 92, 90, 88, 89] as const;

export function isSevenSequenceOilV354(product: Product) {
  return sevenSequenceOilIdsV354.has(product.id);
}

export const skinFilters = [
  "全部",
  "乾燥缺水",
  "油性毛孔",
  "敏感舒緩",
  "美白淡斑",
  "抗皺緊緻",
  "清潔卸妝",
  "面膜保養",
  "男士保養",
] as const;

export type SkinFilter = (typeof skinFilters)[number];

export const expiringProductIds = new Set<number>([38, 74]);

export const expiryNotesV315: Record<number, string> = {
  1: "高鈣益生菌效期：2027.10.14；蔓越莓益生菌效期：2028.01.03。實際效期以商品包裝標示為準。",
  2: "晶眸葉黃素精華凍效期：2027.04.28；晶眸葉黃素綜合莓果口味效期：2027.05.05。實際效期以商品包裝標示為準。",
  3: "效期：2028.03.08。實際效期以商品包裝標示為準。",
  4: "效期：2028.03.09。實際效期以商品包裝標示為準。",
  5: "效期：2028.03.09。實際效期以商品包裝標示為準。",
  6: "效期：2028.03.24。實際效期以商品包裝標示為準。",
  7: "效期：2029.06.13。實際效期以商品包裝標示為準。",
  8: "效期：2029.05.19。實際效期以商品包裝標示為準。",
  9: "效期：2029.01.26。實際效期以商品包裝標示為準。",
  10: "效期：2027.03.04。實際效期以商品包裝標示為準。",
  11: "效期：2028.02.05。實際效期以商品包裝標示為準。",
  12: "效期：2028.01.12。實際效期以商品包裝標示為準。",
  13: "效期：2029.01.03。實際效期以商品包裝標示為準。",
  14: "效期：2028.03.09。實際效期以商品包裝標示為準。",
  15: "效期：2029.04.21。實際效期以商品包裝標示為準。",
  16: "效期：2029.03.29。實際效期以商品包裝標示為準。",
  17: "效期：2027.07.26。實際效期以商品包裝標示為準。",
  18: "效期：2029.04.22。實際效期以商品包裝標示為準。",
  19: "效期：2028.07.17。實際效期以商品包裝標示為準。",
  20: "效期：2029.05.21。實際效期以商品包裝標示為準。",
  22: "效期：2029.04.05。實際效期以商品包裝標示為準。",
  23: "效期：2029.04.05。實際效期以商品包裝標示為準。",
  24: "效期：2029.05.21。實際效期以商品包裝標示為準。",
  25: "效期：2029.04.05。實際效期以商品包裝標示為準。",
  26: "效期：2029.02.28。實際效期以商品包裝標示為準。",
  27: "效期：2029.03.07。實際效期以商品包裝標示為準。",
  28: "效期：2029.05.25。實際效期以商品包裝標示為準。",
  30: "效期：2031.04.26。實際效期以商品包裝標示為準。",
  31: "效期：2031.04.26。實際效期以商品包裝標示為準。",
  32: "效期：2028.07.07。實際效期以商品包裝標示為準。",
  33: "效期：2028.03.15。實際效期以商品包裝標示為準。",
  34: "效期：2029.06.04。實際效期以商品包裝標示為準。",
  35: "效期：2029.06.08。實際效期以商品包裝標示為準。",
  36: "效期：2029.06.08。實際效期以商品包裝標示為準。",
  37: "效期：2027.06.10。實際效期以商品包裝標示為準。",
  38: "效期：2026.11.02。限量優惠品項，建議確認可於效期內使用後再加入購物車。",
  39: "效期：2027.04.22。實際效期以商品包裝標示為準。",
  40: "效期：2029.03.15。實際效期以商品包裝標示為準。",
  41: "效期之後更新，實際效期以商品包裝標示或 LINE 小幫手確認為準。",
  42: "效期：2029.03.08。實際效期以商品包裝標示為準。",
  43: "效期：2029.03.17。實際效期以商品包裝標示為準。",
  44: "效期：2027.11.26。實際效期以商品包裝標示為準。",
  45: "效期：2028.11.09。實際效期以商品包裝標示為準。",
  47: "效期：2029.02.03。實際效期以商品包裝標示為準。",
  50: "效期：2029.05.26。實際效期以商品包裝標示為準。",
  114: "效期：2028.10.16。實際效期以商品包裝標示為準。",
  115: "效期：2029.05.26。實際效期以商品包裝標示為準。",
  116: "效期：2029.05.26。實際效期以商品包裝標示為準。",
  51: "涼感 / 溫感貼布效期：2031.04.26。實際效期以商品包裝標示為準。",
  52: "涼感 / 溫感貼布效期：2031.04.26。實際效期以商品包裝標示為準。",
  54: "龍血牙膏效期：2028.07.17；薰衣草牙膏效期：2029.04.22。實際效期以商品包裝標示為準。",
  55: "水搖滾桶裝效期：2026.11.02；極光白桶裝效期：2027.04.22。實際效期以商品包裝標示為準。",
  57: "效期：2028.10.28。實際效期以商品包裝標示為準。",
  58: "效期：2027.05.26。實際效期以商品包裝標示為準。",
  59: "潔顏慕絲 / 卸妝油效期：2029.06.08。實際效期以商品包裝標示為準。",
  60: "效期：2027.07.22。實際效期以商品包裝標示為準。",
  61: "效期：2028.11.19。實際效期以商品包裝標示為準。",
  63: "效期：2029.03.09。實際效期以商品包裝標示為準。",
  64: "效期：2027.10.07。實際效期以商品包裝標示為準。",
  65: "效期：2028.10.15。實際效期以商品包裝標示為準。",
  66: "效期：2029.06.08。實際效期以商品包裝標示為準。",
  67: "效期：2029.05.26。實際效期以商品包裝標示為準。",
  69: "亮妍魚膠原蛋白飲效期：2028.03.08；EC 晶眸葉黃素效期依商品包裝標示為準。",
  48: "效期：2029.06.15。實際效期以商品包裝標示為準。",
  49: "效期：2029.06.15。實際效期以商品包裝標示為準。",
  74: "效期：2026.10.17。限量優惠品項，建議確認可於效期內使用後再加入購物車。",
  75: "效期：2028.01.03。實際效期以商品包裝標示為準。",
  78: "效期：2028.03.03。實際效期以商品包裝標示為準。",
  79: "效期：2027.09.11。實際效期以商品包裝標示為準。",
  80: "效期：2031.03.16。實際效期以商品包裝標示為準。",
  81: "效期：2031.01.17。實際效期以商品包裝標示為準。",
  82: "效期：2028.03.17。實際效期以商品包裝標示為準。",
  83: "效期：2028.10.01。實際效期以商品包裝標示為準。",
  84: "效期：2028.09.21。實際效期以商品包裝標示為準。",
  85: "效期：2030.06.18。實際效期以商品包裝標示為準。",
  86: "效期：2028.11.04。實際效期以商品包裝標示為準。",
  87: "效期：2029.05.21。實際效期以商品包裝標示為準。",
  88: "效期：2029.04.05。實際效期以商品包裝標示為準。",
  89: "效期：2029.04.05。實際效期以商品包裝標示為準。",
  90: "效期：2029.05.21。實際效期以商品包裝標示為準。",
  91: "效期：2029.05.04。實際效期以商品包裝標示為準。",
  92: "效期：2029.04.05。實際效期以商品包裝標示為準。",
  93: "效期：2029.04.05。實際效期以商品包裝標示為準。"
};

export const productImageFallbacks: Record<number, string[]> = {
  30: ["/api/studio/media/23/file"],
  31: ["/api/studio/media/101/file"],
  18: [

    "/api/studio/media/125/file",
  ],
  19: [
    "/api/studio/media/16/file",

    "/api/studio/media/125/file",
  ],
  50: ["/api/studio/media/111/file", "/api/studio/media/19/file"],
  114: ["/api/studio/media/113/file", "/api/studio/media/19/file"],
  70: ["/products/龍血求麗甦醒精油滾珠.jpg", "/products/龍血求麗甦醒精油滾珠.png"],
  71: [],
  72: [],
  73: []
};
