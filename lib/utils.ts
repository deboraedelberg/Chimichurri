import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { UNITS } from "@/lib/conversions";
import { FRACTION_TABLE } from "@/lib/quantity";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a scaled ingredient amount for display: 0.3333 -> "⅓", 1.5 -> "1½", 2 -> "2" */
export function formatAmount(amount: number): string {
  if (amount === 0) return "0";

  const whole = Math.floor(amount);
  const frac = amount - whole;

  if (frac > 0.01) {
    for (const [value, glyph] of FRACTION_TABLE) {
      if (Math.abs(frac - value) < 0.02) {
        return whole > 0 ? `${whole}${glyph}` : glyph;
      }
    }
    // No nice fraction: round to 2 decimals, strip trailing zeros
    return String(Math.round(amount * 100) / 100);
  }

  return String(whole);
}

/**
 * Cantidad + unidad para mostrar: "400 g", "2 cdas"… pero "2" a secas cuando
 * la unidad es "unidad" (se lee "2 huevos", no "2 unidad huevos").
 */
export function formatQuantity(amount: number, unit: string): string {
  const n = formatAmount(amount);
  return unit === "unit" ? n : `${n} ${UNITS[unit]?.label ?? unit}`;
}

/** "1h 25m" style display for minutes */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

/** "mm:ss" display for seconds */
export function formatSeconds(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Solo rutas internas ("/algo"), para no redirigir a otro sitio. */
export function safeCallbackUrl(raw: string | null | undefined): string {
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
}
