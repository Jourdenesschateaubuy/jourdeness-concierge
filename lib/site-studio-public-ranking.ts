import type { SiteStudioConfig, SiteStudioRankingItem, SiteStudioHero, SiteStudioSection, SiteStudioSectionItem } from "./site-studio-types";
import type { DatabaseProduct } from "./product-repository";
import type { BundleOffer } from "./bundle-offer-repository";
import { isPublicBundleAllowed } from "./bundle-sales-policy";

import { spaPublicText } from "./spa-public-copy";

export function publicRankingConfig(
  config: SiteStudioConfig,
  products: DatabaseProduct[],
  offers: BundleOffer[]
): SiteStudioConfig {
  const byId = new Map(products.map(p => [p.id, p] as const));
  const modes = new Map(products.map(p => [p.id, p.salesMode] as const));
  const allowedOffers = new Set(offers.filter(o => o.status === "active" && isPublicBundleAllowed(o, modes)).map(o => o.id));
  const previewOffers = new Set(offers.filter(o => o.status === "coming_soon" && isPublicBundleAllowed(o, modes)).map(o => o.id));
  const allowedInBlock = (id: number, allowPreview: boolean) =>
    allowedOffers.has(id) || (allowPreview && previewOffers.has(id));
  const retail = (id: number) => byId.get(id)?.salesMode === "retail";
  const rankings = config.rankings.map((item): SiteStudioRankingItem => {
    const target = Number.isSafeInteger(item.targetId) && Number(item.targetId) > 0
      ? Number(item.targetId) : item.actionProductId;
    const base: SiteStudioRankingItem = {
      rank: item.rank, targetType: item.targetType, targetId: item.targetId,
      displayProductId: item.displayProductId, actionProductId: item.actionProductId,
      action: item.action, layout: item.layout, imageSpec: item.imageSpec,
      visible: false, image: "", title: "", subtitle: "", priceLine: "", promoLine: "", buttonLabel: "",
    };
    if (!item.visible) return base;
    const refs = [item.displayProductId, item.actionProductId];
    if (item.targetType === "bundle_offer") {
      if (!allowedOffers.has(target) || !refs.every(retail)) return base;
    } else {
      const p = byId.get(target);
      if (!p || p.status === "inactive") return base;
      if (p.salesMode === "display_only" && refs.every(id => id === target)) {
        return { ...base, visible: true, action: "detail", title: spaPublicText(p.name) || "SPA 專業保養商品", image: p.image, buttonLabel: "查看商品詳情" };
      }
      if (p.salesMode !== "retail" || !refs.every(retail)) return base;
    }
    return { ...base, visible: true, image: item.image, title: item.title, subtitle: item.subtitle,
      priceLine: item.priceLine, promoLine: item.promoLine, buttonLabel: item.buttonLabel };
  });
  // Keep the original configuration untouched; project only known public fields.
  const publicProduct = (id: number) => {
    const p = byId.get(id);
    return p && p.status !== "inactive" && (p.salesMode === "retail" || p.salesMode === "display_only");
  };
  const itemsOf = (block: SiteStudioHero | SiteStudioSection): SiteStudioSectionItem[] =>
    Array.isArray(block.items) ? block.items : (block.productIds ?? []).map(targetId => ({ targetType: "product", targetId }));
  const linkedProduct = (block: SiteStudioHero | SiteStudioSection) =>
    block.linkType === "product" ? Number(block.linkValue) : undefined;
  const restricted = (block: SiteStudioHero | SiteStudioSection, allowPreview = false) => {
    const linked = linkedProduct(block);
    const refs = [...(block.productIds ?? []), ...itemsOf(block).filter(i => i.targetType === "product").map(i => i.targetId)];
    return (linked !== undefined && !retail(linked)) || refs.some(id => !retail(id)) ||
      itemsOf(block).some(i => i.targetType === "bundle_offer" && !allowedInBlock(i.targetId, allowPreview));
  };
  const safeItems = (block: SiteStudioHero | SiteStudioSection, monthly = false, allowPreview = false) =>
    itemsOf(block).filter(i => i.targetType === "bundle_offer" ? allowedInBlock(i.targetId, allowPreview) :
      i.targetType === "product" && publicProduct(i.targetId) && (!monthly || retail(i.targetId)))
      .map(i => ({ targetType: i.targetType, targetId: i.targetId }));
  const idsOf = (items: SiteStudioSectionItem[]) => items.filter(i => i.targetType === "product").map(i => i.targetId);
  const safeLink = (block: SiteStudioHero | SiteStudioSection, limited: boolean) => {
    const linked = linkedProduct(block);
    if (linked !== undefined && !publicProduct(linked)) return { linkType: "none" as const, linkValue: "" };
    if (limited && block.linkType !== "product") return { linkType: "none" as const, linkValue: "" };
    return { linkType: block.linkType, linkValue: block.linkValue };
  };
  const hero = (block: SiteStudioHero): SiteStudioHero => {
    const limited = restricted(block);
    const text = (v: string) => limited ? spaPublicText(v) ?? "" : v;
    const items = safeItems(block);
    const link = safeLink(block, limited);
    return {
      slot: block.slot, label: text(block.label), image: block.image, desktopImage: limited ? "" : block.desktopImage,
      alt: text(block.alt), title: text(block.title), subtitle: text(block.subtitle),
      buttonLabel: limited ? (link.linkType === "product" ? "查看商品詳情" : "") : block.buttonLabel,
      linkType: link.linkType ?? "none", linkValue: link.linkValue ?? "",
      visible: block.visible, imageSpec: block.imageSpec,
      ...(block.items !== undefined || block.productIds !== undefined ? { items, productIds: idsOf(items) } : {}),
    };
  };
  const sections = config.sections.map((block): SiteStudioSection => {
    const monthly = block.key === "monthlyOffers";
    const allowPreview = block.key === "comingSoon";
    const limited = restricted(block, allowPreview);
    const items = safeItems(block, monthly, allowPreview);
    const text = (v: string | undefined) => limited ? spaPublicText(v) ?? "" : v ?? "";
    const link = monthly && linkedProduct(block) !== undefined && !retail(linkedProduct(block)!)
      ? { linkType: "none" as const, linkValue: "" } : safeLink(block, limited);
    return {
      key: block.key, label: monthly ? "本月優惠" : text(block.label), eyebrow: monthly && limited ? "MONTHLY PICKS" : text(block.eyebrow),
      title: monthly && limited ? "本月優惠・活動方案" : text(block.title), subtitle: text(block.subtitle), visible: block.visible,
      kind: block.kind, sortOrder: block.sortOrder, locked: block.locked,
      ...(block.items !== undefined || block.productIds !== undefined ? { items, productIds: idsOf(items) } : {}),
      image: block.image, desktopImage: limited ? "" : block.desktopImage, alt: text(block.alt),
      buttonLabel: limited ? (link.linkType === "product" ? "查看商品詳情" : "") : block.buttonLabel,
      ...link,
    };
  });
  return { hero: hero(config.hero), secondaryHero: hero(config.secondaryHero), rankings, sections };
}
