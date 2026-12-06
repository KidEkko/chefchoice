import Image from "next/image";
import { GetIngredients } from "@/utils/queries/ingredient";
import { PantryRecommender } from "@/components/pantry/PantryRecommender";
import { Suspense } from "react";

const gallery = [
  { src: "/images/food-bowl.jpg", alt: "A colorful bowl of fresh vegetables" },
  { src: "/images/food-ingredients.jpg", alt: "Fresh ingredients on a cutting board" },
  { src: "/images/food-market.jpg", alt: "A wall of fresh produce at the market" },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <section className="relative h-52 overflow-hidden rounded-2xl animate-in fade-in zoom-in-95 duration-700 sm:h-64">
        <Image
          src="/images/food-plates.jpg"
          alt="Three plated dishes on a wooden table"
          fill
          priority
          sizes="(min-width: 896px) 896px, 100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute bottom-0 space-y-1 p-6 text-white">
          <h1 className="text-3xl font-semibold">Chef Choice</h1>
          <p className="text-white/90">Pick what you have, and we&apos;ll choose what&apos;s for dinner.</p>
        </div>
      </section>

      {/* Show a temporary skeleton while the pantry recommender makes its query */}
      <Suspense fallback={<PantryRecommenderSkeleton />}>
        <PantryRecommenderWrapper />
      </Suspense>

      <section className="grid grid-cols-3 gap-3 animate-in fade-in slide-in-from-bottom-4 duration-700">
        {gallery.map((photo) => (
          <div key={photo.src} className="relative aspect-square overflow-hidden rounded-xl">
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              sizes="(min-width: 896px) 290px, 33vw"
              className="object-cover"
            />
          </div>
        ))}
      </section>
    </main>
  );
}

// Wrapper function for Recommender
// Recommender needs to use client functions like useState
// So a wrapper that can call server functions is required
async function PantryRecommenderWrapper() {
  const ingredients = await GetIngredients();
  return <PantryRecommender ingredients={ingredients} />;
}

// Skeleton of recommender shown while the above wrapper queries for ingredients
function PantryRecommenderSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-10 bg-muted rounded"></div>
      <div className="h-32 bg-muted rounded"></div>
    </div>
  );
}