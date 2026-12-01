const STORAGE_KEY = "atoms-uid";

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input),
  );
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function canvasSignal(): string {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 240;
    canvas.height = 60;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "no-canvas";
    ctx.textBaseline = "top";
    ctx.font = "14px Arial";
    ctx.fillStyle = "#f0f0f0";
    ctx.fillRect(0, 0, 240, 60);
    ctx.fillStyle = "#123456";
    ctx.fillText("atoms-fp-v1", 8, 12);
    ctx.strokeStyle = "#789abc";
    ctx.beginPath();
    ctx.moveTo(10, 40);
    ctx.lineTo(200, 45);
    ctx.stroke();
    return canvas.toDataURL();
  } catch {
    return "canvas-blocked";
  }
}

/** 计算浏览器指纹（稳定哈希），用作匿名 userId */
export async function computeBrowserFingerprint(): Promise<string> {
  const nav = typeof navigator !== "undefined" ? navigator : null;
  const scr = typeof screen !== "undefined" ? screen : null;
  const parts = [
    nav?.userAgent ?? "",
    nav?.language ?? "",
    (nav?.languages || []).join(","),
    scr ? `${scr.width}x${scr.height}x${scr.colorDepth}` : "",
    String(nav?.hardwareConcurrency ?? ""),
    String((nav as Navigator & { deviceMemory?: number })?.deviceMemory ?? ""),
    Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    String(new Date().getTimezoneOffset()),
    canvasSignal(),
  ];
  const hex = await sha256Hex(parts.join("|"));
  return `fp_${hex.slice(0, 32)}`;
}

/** 获取或创建本地缓存的用户 ID（浏览器指纹） */
export async function getOrCreateUserId(): Promise<string> {
  if (typeof window === "undefined") return "fp_server";
  try {
    const cached = localStorage.getItem(STORAGE_KEY);
    if (cached && cached.startsWith("fp_") && cached.length >= 20) {
      return cached;
    }
  } catch {
    /* private mode */
  }

  const id = await computeBrowserFingerprint();
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* ignore */
  }
  return id;
}
