// A tiny static set of common foods to reduce logging friction. Manual entry
// always works too. A real food database / barcode (Open Food Facts) comes later
// per docs/IMPLEMENTATION_PLAN.md.

export interface FoodPreset {
  label: string;
  kcal: number;
  proteinG: number;
}

export const FOOD_PRESETS: FoodPreset[] = [
  { label: 'Chicken breast (150g)', kcal: 248, proteinG: 47 },
  { label: 'Eggs (2 large)', kcal: 156, proteinG: 13 },
  { label: 'Greek yogurt (170g)', kcal: 100, proteinG: 17 },
  { label: 'Rice, cooked (200g)', kcal: 260, proteinG: 5 },
  { label: 'Oats (60g dry)', kcal: 228, proteinG: 9 },
  { label: 'Banana', kcal: 105, proteinG: 1 },
  { label: 'Whey shake (1 scoop)', kcal: 120, proteinG: 24 },
  { label: 'Salmon fillet (150g)', kcal: 280, proteinG: 34 },
];
