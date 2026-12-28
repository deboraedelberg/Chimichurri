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
      <div className="grid grid-cols-3 gap-x-4 gap-y-5 sm:grid-cols-4 md:grid-cols-5">
        {categories.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.category] ?? UtensilsCrossed;
          return (
            <Link
              key={cat.category}
              href={`/categoria/${cat.category}`}
              className="group flex flex-col items-center gap-2 text-center"
            >
              <div className="flex aspect-square w-full items-center justify-center rounded-full bg-secondary text-secondary-foreground ring-1 ring-border transition-transform group-hover:scale-[1.03]">
                <Icon className="h-7 w-7" />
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
