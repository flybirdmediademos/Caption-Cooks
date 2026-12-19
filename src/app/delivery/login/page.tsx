import { StaffLoginView } from "@/components/staff-login-view";

export default function DeliveryLoginPage() {
  return (
    <StaffLoginView
      portal="delivery"
      title="Delivery Hub"
      subtitle="Aggregator Dispatch & Live Tracking"
      expectedRole="DELIVERY_MANAGER"
      redirectTo="/delivery"
    />
  );
}
