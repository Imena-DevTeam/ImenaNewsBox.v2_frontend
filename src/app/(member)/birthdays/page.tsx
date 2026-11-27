import type { Metadata } from "next";
import { Cake } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { FamilyCelebrationsCalendar } from "@/features/birthdays/components/FamilyCelebrationsCalendar";
import { WishesBoard } from "@/features/birthdays/components/WishesBoard";
import { loadCelebrants, loadMyWishes, loadUpcoming } from "../_lib/birthdays";

export const metadata: Metadata = {
  title: "Family Birthdays",
  description:
    "Celebrating life, joy and the growth of our brothers and sisters across all subfamilies.",
};

export default async function BirthdaysPage() {
  const [celebrants, upcoming, wishes] = await Promise.all([
    loadCelebrants(),
    loadUpcoming(),
    loadMyWishes(),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-24">
      <PageHeader
        title="Birthdays"
        badgeIcon={<Cake className="text-brand-hover size-6" />}
        badgeLabel="Birthdays"
      />

      <FamilyCelebrationsCalendar
        celebrants={celebrants}
        upcoming={upcoming}
        initialMonth={new Date().getUTCMonth()}
      />

      <div className="mt-4">
        <WishesBoard wishes={wishes} />
      </div>
    </div>
  );
}
