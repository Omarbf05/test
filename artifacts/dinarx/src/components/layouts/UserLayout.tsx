import { Link, useLocation } from "wouter";
import {
  useGetUserSession,
  useGetMarketPrice,
  useUserLogout,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  ArrowDownToLine,
  ArrowUpFromLine,
  Receipt,
  LifeBuoy,
  Star,
  FileText,
  ShieldAlert,
  LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

function LiveTicker() {
  const { data: price, isLoading } = useGetMarketPrice({
    query: { refetchInterval: 5000, queryKey: ["/api/market/price"] as const },
  });
  const prevPriceRef = useRef(price);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (
      price &&
      prevPriceRef.current &&
      (price.buyPrice !== prevPriceRef.current.buyPrice ||
        price.sellPrice !== prevPriceRef.current.sellPrice)
    ) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 1000);
      prevPriceRef.current = price;
      return () => clearTimeout(t);
    }
    prevPriceRef.current = price;
    return undefined;
  }, [price]);

  if (isLoading) return <div className="animate-pulse h-6 w-32 bg-muted rounded"></div>;
  if (!price) return null;

  return (
    <div
      className={cn(
        "flex items-center gap-4 text-sm font-mono tabular-nums transition-colors duration-500",
        flash ? "text-primary" : "text-muted-foreground",
      )}
    >
      <div className="flex flex-col items-end">
        <span className="text-xs text-muted-foreground">شراء USDT</span>
        <bdi dir="ltr" className="text-foreground font-semibold">
          {price.buyPrice.toFixed(2)} LYD
        </bdi>
      </div>
      <div className="h-6 w-px bg-border"></div>
      <div className="flex flex-col items-end">
        <span className="text-xs text-muted-foreground">بيع USDT</span>
        <bdi dir="ltr" className="text-foreground font-semibold">
          {price.sellPrice.toFixed(2)} LYD
        </bdi>
      </div>
    </div>
  );
}

const navItems = [
  { href: "/", label: "لوحة التحكم", icon: LayoutDashboard },
  { href: "/buy", label: "شراء USDT", icon: ArrowDownToLine },
  { href: "/sell", label: "بيع USDT", icon: ArrowUpFromLine },
  { href: "/orders", label: "طلباتي", icon: Receipt },
  { href: "/support", label: "الدعم", icon: LifeBuoy },
  { href: "/feedback", label: "تقييم التجربة", icon: Star },
  { href: "/terms", label: "الشروط والأحكام", icon: FileText },
];

export function UserLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: session } = useGetUserSession({
    query: { retry: false, queryKey: ["/api/auth/me"] as const },
  });
  const qc = useQueryClient();
  const logout = useUserLogout();
  const handleLogout = () => {
    logout.mutate(undefined, { onSuccess: () => qc.clear() });
  };

  return (
    <div className="flex min-h-screen w-full bg-background flex-col md:flex-row">
      <aside className="w-full md:w-64 border-b md:border-b-0 md:border-l border-border bg-card flex flex-col">
        <div className="p-6 flex items-center gap-3">
          <img
            src={`${import.meta.env.BASE_URL}logo-mark.png`}
            alt="DinarX"
            className="w-10 h-10 object-contain shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-primary tracking-tight leading-none">
              DinarX
            </h1>
            {session && (
              <p className="mt-1 text-xs text-muted-foreground truncate" dir="ltr">
                {session.phone}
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
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted",
                )}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-border">
          <Link
            href="~/admin"
            className="flex items-center gap-3 px-3 py-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <ShieldAlert className="w-4 h-4" />
            <span>لوحة الإدارة</span>
          </Link>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-border bg-card/50 backdrop-blur flex items-center justify-between px-6">
          <LiveTicker />
          <div className="flex items-center gap-3">
            <div className="text-sm">
              <span className="text-muted-foreground">مرحباً، </span>
              <span className="font-semibold">{session?.name ?? "..."}</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              disabled={logout.isPending}
              title="تسجيل خروج"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
