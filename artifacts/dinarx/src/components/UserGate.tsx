import { useGetUserSession } from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";
import UserAuth from "@/pages/user/UserAuth";

export function UserGate({ children }: { children: React.ReactNode }) {
  const { data, isLoading, isError } = useGetUserSession({
    query: { retry: false, queryKey: ["/api/auth/me"] as const },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (isError || !data) return <UserAuth />;

  return <>{children}</>;
}
