"use client";

import React from "react";
import Link from "next/link";
import { OrderSkuProps } from "../types";
import { getProp } from "@amitkk/basic/utils/my-utils/shared-utils";
import UserRow from "@amitkk/basic/static/UserRow";
import { UserRowProps } from "@amitkk/basic/types/user";

interface OrderSkuDetailsProps {
  skus?: OrderSkuProps[];
  seller_id?: string;
}

function resolveId(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    const obj = value as { _id?: unknown; id?: unknown; toString?: () => string };
    if (obj._id) return resolveId(obj._id);
    if (obj.id) return resolveId(obj.id);
    if (
      typeof obj.toString === "function" &&
      obj.toString !== Object.prototype.toString
    ) {
      const str = String(obj.toString());
      if (str && str !== "[object Object]") return str;
    }
  }
  return String(value);
}

function toAmount(value: unknown): number {
  const num = Number(value ?? 0);
  return Number.isFinite(num) ? Number(num.toFixed(2)) : 0;
}

function getSkuSellerId(item: any): string {
  return (
    resolveId(item?.seller_id) ||
    resolveId(item?.product_id?.seller_id) ||
    resolveId(item?.product?.seller_id)
  );
}

function getSellerObj(item: any): any {
  if (item?.seller_id && typeof item.seller_id === "object") {
    return item.seller_id;
  }
  if (item?.product_id?.seller_id && typeof item.product_id.seller_id === "object") {
    return item.product_id.seller_id;
  }
  if (item?.product?.seller_id && typeof item.product.seller_id === "object") {
    return item.product.seller_id;
  }
  return null;
}

function getProductUrl(item: any): string {
  const prod =
    item?.product_id && typeof item.product_id === "object"
      ? item.product_id
      : item?.product && typeof item.product === "object"
      ? item.product
      : null;

  const directUrl =
    prod?.url || prod?.link || prod?.href || item?.url || item?.product_url || "";
  if (typeof directUrl === "string" && directUrl.trim()) {
    return directUrl.startsWith("/") || directUrl.startsWith("http")
      ? directUrl
      : `/${directUrl}`;
  }

  const slug = prod?.slug || getProp(item?.product_id, "slug") || "";
  if (typeof slug === "string" && slug.trim()) {
    return `/product/${slug.replace(/^\/+/, "")}`;
  }

  const prodId = resolveId(item?.product_id);
  return prodId ? `/product/${prodId}` : "";
}

function getSkuUnitPrice(item: any): number {
  const savedPrice = Number(item?.price ?? 0);
  if (savedPrice > 0) return savedPrice;
  return Number(getProp(item?.sku_id, "price") ?? 0);
}

function getSavedSellerDiscount(item: any, baseUnit: number, qty: number) {
  const discDoc =
    item?.orderSkuDiscount ??
    item?.discount ??
    item?.skuDiscount ??
    (typeof item?.seller_discount === "object" ? item.seller_discount : null);

  const rate = Number(
    discDoc?.seller_discount ??
      (typeof item?.seller_discount === "number" ? item.seller_discount : 0)
  );

  if (!rate || rate <= 0 || baseUnit <= 0 || qty <= 0) return null;

  const discountType: "flat" | "percent" =
    discDoc?.discount_type === "percent" || item?.discount_type === "percent"
      ? "percent"
      : "flat";

  const rawPerUnit =
    discountType === "percent" ? (baseUnit * Math.min(rate, 100)) / 100 : rate;
  const perUnitDiscount = toAmount(Math.min(baseUnit, Math.max(0, rawPerUnit)));
  const totalDiscount = toAmount(Math.min(baseUnit * qty, perUnitDiscount * qty));

  if (perUnitDiscount <= 0) return null;

  return {
    rate,
    discountType,
    perUnitDiscount,
    totalDiscount,
  };
}

function extractSkuDetails(item: any): { label: string; value: string }[] {
  const rawDetails =
    item?.details ?? item?.orderSkuDetails ?? item?.orderSkuDetail ?? [];
  if (!Array.isArray(rawDetails) || rawDetails.length === 0) return [];

  return rawDetails
    .map((detail: any) => {
      const modObj =
        typeof detail?.module_id === "object" && detail?.module_id !== null
          ? detail.module_id
          : null;

      const label = String(
        detail?.label ?? detail?.name ?? detail?.module ?? ""
      ).trim();

      const value = String(
        detail?.value ??
          detail?.val ??
          modObj?.name ??
          modObj?.title ??
          modObj?.value ??
          ""
      ).trim();

      return { label, value };
    })
    .filter((entry) => entry.label || entry.value);
}

export default function OrderSkuDetails({
  skus = [],
  seller_id,
}: OrderSkuDetailsProps) {
  const targetSellerId = seller_id ? String(seller_id) : "";
  const isScopedToSeller = Boolean(targetSellerId);

  const filteredSkus = Array.isArray(skus)
    ? isScopedToSeller
      ? skus.filter((item) => getSkuSellerId(item) === targetSellerId)
      : skus
    : [];

  if (filteredSkus.length === 0) {
    return (
      <span className="text-xs text-muted-foreground">
        {isScopedToSeller ? "No items for this seller" : "No items"}
      </span>
    );
  }

  return (
    <div className="space-y-2.5 min-w-[240px]">
      {filteredSkus.map((item, idx) => {
        const anyItem = item as any;
        const productName =
          getProp(item.product_id, "name") ||
          getProp(anyItem?.sku_id, "name") ||
          "Product";
        const productUrl = getProductUrl(anyItem);
        const skuName = getProp(anyItem?.sku_id, "name");
        const skuCode =
          getProp(anyItem?.sku_id, "sku") ||
          getProp(anyItem?.sku_id, "code") ||
          getProp(anyItem?.sku_id, "uom");
        const flavorName = getProp(anyItem?.flavor_id, "name");

        const sellerObj = getSellerObj(anyItem);
        const sellerIdStr = getSkuSellerId(anyItem);
        const sellerName =
          sellerObj?.name ||
          sellerObj?.company_name ||
          sellerObj?.shop_name ||
          (sellerIdStr ? `Seller (${sellerIdStr})` : "");
        const sellerEmail = sellerObj?.email || "";
        const sellerPhone = sellerObj?.phone || sellerObj?.mobile || "";

        const qty = Math.max(1, Number(item.quantity ?? 1));
        const baseUnit = getSkuUnitPrice(anyItem);
        const baseLineTotal = toAmount(qty * baseUnit);

        const sellerDisc = getSavedSellerDiscount(anyItem, baseUnit, qty);
        const sellerDiscountTotal = sellerDisc ? sellerDisc.totalDiscount : 0;
        const adminDiscountTotal = isScopedToSeller
          ? 0
          : toAmount(anyItem?.admin_discount);

        const netLineTotal = toAmount(
          Math.max(0, baseLineTotal - sellerDiscountTotal - adminDiscountTotal)
        );

        const extraDetails = extractSkuDetails(anyItem);

        return (
          <div
            key={String(item._id ?? idx)}
            className="rounded-md border border-border/70 bg-muted/25 p-2 text-xs space-y-1.5"
          >
            {/* Product & SKU Title */}
            <div className="flex items-start justify-between gap-2">
              <div className="font-semibold text-foreground leading-snug">
                {productUrl ? (
                  <Link
                    href={productUrl}
                    target="_blank"
                    className="underline hover:text-primary transition-colors"
                  >
                    {productName}
                  </Link>
                ) : (
                  <span>{productName}</span>
                )}
                {skuName && skuName !== productName && (
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    ({skuName})
                  </span>
                )}
              </div>
              <span className="shrink-0 font-semibold text-foreground">
                Rs. {netLineTotal.toFixed(2)}
              </span>
            </div>

            {/* SKU Code / Flavor metadata */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
              <span>
                Qty: <strong className="text-foreground">{qty}</strong> x Rs.{" "}
                {baseUnit.toFixed(2)}
              </span>
              {skuCode && <span>• {skuCode}</span>}
              {flavorName && <span>• Flavor: {flavorName}</span>}
            </div>

            {/* Seller detail block (hidden when scoped to a seller front) */}
            {!isScopedToSeller && (sellerName || sellerEmail || sellerPhone) && (
                <UserRow row={item.seller_id as unknown as UserRowProps}/>
            )}

            {/* OrderSkuDetail attributes */}
            {extraDetails.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {extraDetails.map((detail, dIdx) => (
                  <span
                    key={dIdx}
                    className="inline-flex items-center rounded bg-background px-1.5 py-0.5 text-[10px] border border-border/60 text-muted-foreground"
                  >
                    {detail.label && detail.value
                      ? `${detail.label}: ${detail.value}`
                      : detail.value || detail.label}
                  </span>
                ))}
              </div>
            )}

            {/* OrderSkuDiscount & Admin Discount breakdown */}
            {(sellerDiscountTotal > 0 || adminDiscountTotal > 0) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                {sellerDiscountTotal > 0 && sellerDisc && (
                  <span className="inline-flex items-center rounded bg-emerald-500/10 px-1.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-400">
                    Seller Disc:{" "}
                    {sellerDisc.discountType === "percent"
                      ? `${sellerDisc.rate}% (-Rs. ${sellerDiscountTotal.toFixed(2)})`
                      : `-Rs. ${sellerDiscountTotal.toFixed(2)}`}
                  </span>
                )}

                {!isScopedToSeller && adminDiscountTotal > 0 && (
                  <span className="inline-flex items-center rounded bg-blue-500/10 px-1.5 py-0.5 font-medium text-blue-700 dark:text-blue-400">
                    Admin Disc: -Rs. {adminDiscountTotal.toFixed(2)}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}