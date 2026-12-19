import { StaffLoginView } from "@/components/staff-login-view";

export default function AdminLoginPage() {
  return (
    <StaffLoginView
      portal="admin"
      title="Admin Console"
      subtitle="Caption Cook Full Platform Management"
      expectedRole="SUPER_ADMIN"
      redirectTo="/admin"
    />
  );
}
