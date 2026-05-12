import { useGetAdminSession } from "@workspace/api-client-react";
import AdminLogin from "@/pages/admin/AdminLogin";
import { Loader2 } from "lucide-react";

export function AdminGate({ children }: { children: React.ReactNode }) {
  const { data, isLoading, isError } = useGetAdminSession({
    query: { retry: false, queryKey: ["/api/auth/admin/me"] as const },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-destructive" />
      </div>
    );
  }

  if (isError || !data) return <AdminLogin />;

  return <>{children}</>;
}
