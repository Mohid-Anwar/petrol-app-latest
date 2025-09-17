import { FuelCalculator } from "@/components/FuelCalculator";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function CalculatorPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // If no user, redirect to login
  if (!user) {
    redirect("/auth/login");
  }

  return <FuelCalculator />;
}
