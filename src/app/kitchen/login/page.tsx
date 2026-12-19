import { StaffLoginView } from "@/components/staff-login-view";

export default function KitchenLoginPage() {
  return (
    <StaffLoginView
      portal="kitchen"
      title="Kitchen Display"
      subtitle="Live KDS & Automated KOT Printing"
      expectedRole="KITCHEN_STAFF"
      redirectTo="/kitchen"
    />
  );
}
