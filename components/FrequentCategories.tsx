import Link from "next/link";
import {
  Cake,
  Cookie,
  Croissant,
  Drumstick,
  EggFried,
  Fish,
  IceCream,
  Jar,
  Pie,
  Popcorn,
  Pot,
  RollingPin,
  Steak,
  UtensilsCrossed,
  Whisk,
} from "@/components/icons";
import { categoryShortLabel } from "@/lib/categories";
import type { FrequentCategory } from "@/lib/recipes";

/** Un ícono por subcategoría, para el círculo cuando no hay foto que mostrar. */
const CATEGORY_ICONS: Record<string, typeof UtensilsCrossed> = {
  "salado-salsas": Pot,
  "salado-tortillas": EggFried,
  "salado-tartas": Pie,
  "salado-carnes": Steak,
  "salado-aves": Drumstick,
  "salado-pescados": Fish,
  "salado-basicos": RollingPin,
  "salado-entradas": Popcorn,
  "dulce-postres": IceCream,
  "dulce-tortas": Cake,
  "dulce-basicos": Whisk,
  "dulce-salsas": Jar,
  "otros-panes": Croissant,
  "dulce-galletitas": Cookie,
};

export function FrequentCategories({ categories }: { categories: FrequentCategory[] }) {
  if (categories.length === 0) return null;

  return (
    <section className="space-y-3">
      <h3 className="text-lg font-semibold text-foreground">
        Categorías más frecuentes
      </h3>
      <div className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-6">
        {categories.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.category] ?? UtensilsCrossed;
          return (
            <Link
              key={cat.category}
              href={`/categoria/${cat.category}`}
              className="group flex flex-col items-center gap-2 text-center"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 text-primary transition-transform group-hover:scale-[1.03]">
                <Icon className="h-9 w-9" />
              </div>
              <span className="text-sm font-medium leading-tight">
                {categoryShortLabel(cat.category)}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
