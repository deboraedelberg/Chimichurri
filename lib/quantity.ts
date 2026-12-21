/**
 * Parseo y formateo de cantidades escritas a mano, aceptando fracciones
 * ("1/2", "1 1/2"), decimales ("0.5", "0,5") y fracciones unicode ("½").
 * Usado tanto por el formulario manual de ingredientes como por el
 * importador de recetas (lib/import.ts).
 */

export const UNICODE_FRACTIONS: Record<string, number> = {
  "¼": 0.25, "½": 0.5, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3,
  "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875,
};

/** Tabla de fracciones "lindas" con su glifo unicode y su forma ASCII, usada
 *  tanto para mostrar (unicode) como para precargar un input editable (ASCII). */
export const FRACTION_TABLE: [value: number, unicode: string, ascii: string][] = [
  [1 / 8, "⅛", "1/8"],
  [1 / 4, "¼", "1/4"],
  [1 / 3, "⅓", "1/3"],
  [3 / 8, "⅜", "3/8"],
  [1 / 2, "½", "1/2"],
  [5 / 8, "⅝", "5/8"],
  [2 / 3, "⅔", "2/3"],
  [3 / 4, "¾", "3/4"],
  [7 / 8, "⅞", "7/8"],
];

/** "1", "1.5", "1,5", "1/2", "½" -> número; null si no es cantidad */
export function parseAmountToken(token: string): number | null {
  if (token in UNICODE_FRACTIONS) return UNICODE_FRACTIONS[token];
  if (/^medi[oa]$/i.test(token)) return 0.5;
  // "1½"
  const uni = token.match(/^(\d+)([¼½¾⅓⅔⅛⅜⅝⅞])$/);
  if (uni) return Number(uni[1]) + UNICODE_FRACTIONS[uni[2]];
  // "1/2"
  const frac = token.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (frac && Number(frac[2]) !== 0) return Number(frac[1]) / Number(frac[2]);
  // "1.5" / "1,5"
  const num = token.replace(",", ".");
  if (/^\d+(\.\d+)?$/.test(num)) return Number(num);
  return null;
}

/** Parsea el valor completo de un campo de cantidad: "1/2", "1 1/2", "0,5", "200".
 *  null si el texto no arranca con algo interpretable como cantidad. */
export function parseAmountInput(input: string): number | null {
  const tokens = input.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;

  const first = parseAmountToken(tokens[0]);
  if (first === null) return null;

  let amount = first;
  let next = 1;
  if ((tokens[next] ?? "").toLowerCase() === "y") next += 1;
  const second = parseAmountToken(tokens[next] ?? "");
  if (second !== null && second < 1) amount += second;

  return amount;
}

/** Inverso de parseAmountInput: para precargar el campo al editar una receta
 *  existente. 0.5 -> "1/2", 1.5 -> "1 1/2", 200 -> "200". */
export function formatAmountForInput(amount: number): string {
  if (amount === 0) return "";

  const whole = Math.floor(amount);
  const frac = amount - whole;

  if (frac > 0.01) {
    for (const [value, , ascii] of FRACTION_TABLE) {
      if (Math.abs(frac - value) < 0.02) {
        return whole > 0 ? `${whole} ${ascii}` : ascii;
      }
    }
    return String(Math.round(amount * 100) / 100);
  }

  return String(whole);
}
