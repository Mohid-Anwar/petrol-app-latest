import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { FuelCalculator } from "@/components/FuelCalculator";

export default async function HomePage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // If no user, redirect to login
  if (!user) {
    redirect("/auth/login");
  }

  // Check if user has any calculation history to determine if they should see dashboard or calculator
  const { data: calculations } = await supabase
    .from("monthly_calculations")
    .select("id")
    .eq("user_id", user.id)
    .limit(1);

  // If user has calculations, redirect to dashboard
  // Otherwise, show the fuel calculator for first-time setup
  if (calculations && calculations.length > 0) {
    redirect("/protected");
  }

  return <FuelCalculator />;
}
