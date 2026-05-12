import { Link, useLocation } from "wouter";
import { LayoutDashboard, Users, ArrowRightLeft, Settings, ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/admin", label: "نظرة عامة", icon: LayoutDashboard },
  { href: "/admin/transactions", label: "المعاملات", icon: ArrowRightLeft },
  { href: "/admin/users", label: "المستخدمين", icon: Users },
  { href: "/admin/price-engine", label: "محرك الأسعار", icon: Settings },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="flex min-h-screen w-full bg-background flex-col md:flex-row">
      <aside className="w-full md:w-64 border-b md:border-b-0 md:border-l border-destructive/20 bg-card flex flex-col relative overflow-hidden">
        <div className="absolute top-0 right-0 w-1 h-full bg-destructive/50"></div>
        <div className="p-6">
          <h1 className="text-2xl font-bold text-destructive tracking-tight">DinarX <span className="text-sm font-normal text-muted-foreground ml-2">الإدارة</span></h1>
        </div>
        <nav className="flex-1 px-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location === item.href;
            return (
              <Link key={item.href} href={item.href} className={cn("flex items-center gap-3 px-3 py-2 rounded-md transition-colors", active ? "bg-destructive/10 text-destructive" : "text-muted-foreground hover:text-foreground hover:bg-muted")}>
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-border">
          <Link href="/" className="flex items-center gap-3 px-3 py-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span>العودة للتطبيق</span>
          </Link>
        </div>
      </aside>

      <div className="flex-1 flex flex-col">
        <header className="h-16 border-b border-border bg-card/50 backdrop-blur flex items-center justify-between px-6">
          <div className="flex items-center gap-2 text-destructive font-semibold">
            <Settings className="w-5 h-5" />
            <span>وضع المسؤول</span>
          </div>
        </header>
        
        <main className="flex-1 p-6 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
