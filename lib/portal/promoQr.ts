export const PROMO_QR_CODE_RE = /^[A-Z0-9_-]{1,32}$/;

export const PUBLIC_SITE_ORIGIN =
  process.env.NEXT_PUBLIC_SITE_URL || "https://ishakeradmin.com";

export const isQrSafePromoCode = (code: string) =>
  PROMO_QR_CODE_RE.test(code.trim().toUpperCase());

export const buildPromoQrUrl = (
  code: string,
  origin = PUBLIC_SITE_ORIGIN,
) =>
  `${origin.replace(/\/+$/, "")}/p/${encodeURIComponent(
    code.trim().toUpperCase(),
  )}`;

// What the QR image encodes. Kiosk scanners read short payloads far more
// reliably than a full URL, so the QR carries the code itself:
// bare code when the stock kiosk parser accepts it (<=12 alnum), else
// "PROMO:<CODE>". Old URL QRs (/p/<CODE>) are still accepted by kiosks.
const BARE_SCAN_RE = /^[A-Z0-9]{1,12}$/;

export const buildPromoQrPayload = (code: string) => {
  const normalized = code.trim().toUpperCase();
  return BARE_SCAN_RE.test(normalized) ? normalized : `PROMO:${normalized}`;
};
