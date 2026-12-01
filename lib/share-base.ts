/** 分享链接根域名；未配置时回退当前页面 origin */
export function getShareBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SHARE_BASE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (typeof window !== "undefined") return window.location.origin;
  return "";
}

export function buildShareUrl(
  id: string,
  shareToken?: string | null,
): string {
  const base = getShareBaseUrl();
  const path = shareToken
    ? `/s/${id}?token=${shareToken}`
    : `/s/${id}`;
  return `${base}${path}`;
}
