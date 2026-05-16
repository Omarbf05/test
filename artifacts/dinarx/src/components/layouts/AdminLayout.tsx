import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Users,
  ArrowRightLeft,
  Settings,
  ScrollText,
  Star,
  CreditCard,
  ArrowLeft,
  LogOut,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminLogout, useGetAdminSession } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

const navItems = [
  { href: "/", label: "نظرة عامة", icon: LayoutDashboard },
  { href: "/orders", label: "الطلبات", icon: ArrowRightLeft },
  { href: "/users", label: "المستخدمين", icon: Users },
  { href: "/payment-methods", label: "طرق الدفع", icon: CreditCard },
  { href: "/settings", label: "الإعدادات", icon: Settings },
  { href: "/activity-log", label: "سجلّ النشاط", icon: ScrollText },
  { href: "/feedback", label: "التقييمات", icon: Star },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: session } = useGetAdminSession({
    query: { retry: false, queryKey: ["/api/auth/admin/me"] as const },
  });
  const logout = useAdminLogout();
  const qc = useQueryClient();

  const onLogout = () => {
    logout.mutate(undefined, {
      onSettled: () => {
        qc.clear();
      },
    });
  };

  return (
    <div className="flex min-h-screen w-full bg-background flex-col md:flex-row">
      <aside className="w-full md:w-64 border-b md:border-b-0 md:border-l border-destructive/20 bg-card flex flex-col relative overflow-hidden">
        <div className="absolute top-0 right-0 w-1 h-full bg-destructive/50"></div>
        <div className="p-6 flex items-center gap-3">
          <img
            src={`${import.meta.env.BASE_URL}logo-mark.png`}
            alt="DinarX"
            className="w-10 h-10 object-contain shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-destructive tracking-tight leading-none">
              DinarX
              <span className="text-sm font-normal text-muted-foreground mr-2">الإدارة</span>
            </h1>
            {session && (
              <p className="mt-1.5 text-xs text-muted-foreground truncate" dir="ltr">
                {session.email}
              </p>
            )}
          </div>
        </div>
        <nav className="flex-1 px-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-md transition-colors",
                  active
                    ? "bg-destructive/10 text-destructive"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted",
                )}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-border space-y-1">
          <button
            onClick={onLogout}
            disabled={logout.isPending}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
          >
            {logout.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4" />
            )}
            <span>تسجيل الخروج</span>
          </button>
          <Link
            href="~/"
            className="flex items-center gap-3 px-3 py-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>العودة للتطبيق</span>
          </Link>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-border bg-card/50 backdrop-blur flex items-center justify-between px-6">
          <div className="flex items-center gap-2 text-destructive font-semibold">
            <Settings className="w-5 h-5" />
            <span>وضع المسؤول</span>
          </div>
          {session && <div className="text-sm text-muted-foreground">{session.name}</div>}
        </header>

        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
