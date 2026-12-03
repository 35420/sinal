/** Agrupa 0–10 nos 5 rostos: 0–1, 2–3, 4–6, 7–8, 9–10. */
export function faceLevel(intensity: number): number {
  if (intensity <= 1) return 0
  if (intensity <= 3) return 1
  if (intensity <= 6) return 2
  if (intensity <= 8) return 3
  return 4
}

/** Fundos claros: texto escuro mantém contraste alto em todos. */
export const intensityColors = ['#DCFCE7', '#ECFCCB', '#FEF3C7', '#FED7AA', '#FECACA']
