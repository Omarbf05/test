import { useState } from "react";
import { useLocation } from "wouter";
import { useAdminLogin } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, Lock, ShieldAlert } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function AdminLogin() {
  const [, navigate] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const login = useAdminLogin();
  const qc = useQueryClient();
  const { toast } = useToast();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    login.mutate(
      { data: { email, password } },
      {
        onSuccess: () => {
          qc.invalidateQueries();
          navigate("/admin");
        },
        onError: () => {
          toast({
            title: "تعذر تسجيل الدخول",
            description: "البريد أو كلمة السر غير صحيحة",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <div className="min-h-screen w-full bg-background relative overflow-hidden flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-aurora-danger pointer-events-none"></div>
      <div className="absolute inset-0 bg-grid-dots opacity-30 pointer-events-none"></div>

      <div className="relative w-full max-w-md">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative">
            <img
              src={`${import.meta.env.BASE_URL}logo-mark.png`}
              alt="DinarX"
              className="w-16 h-16 object-contain"
            />
            <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center border-2 border-background">
              <ShieldAlert className="w-3.5 h-3.5" />
            </div>
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">
            DinarX{" "}
            <span className="text-base font-normal text-muted-foreground">
              · لوحة الإدارة
            </span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            هذا المسار مخصّص للأدمن فقط
          </p>
        </div>

        <div className="rounded-2xl border border-destructive/30 bg-card/80 backdrop-blur-md p-6 sm:p-8 shadow-2xl shadow-destructive/10">
          <form onSubmit={submit} className="space-y-4">
            <div>
              <Label htmlFor="email">البريد الإلكتروني</Label>
              <Input
                id="email"
                dir="ltr"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                autoComplete="username"
                className="mt-2 font-mono text-sm h-11"
                required
              />
            </div>
            <div>
              <Label htmlFor="password">كلمة السر</Label>
              <Input
                id="password"
                dir="ltr"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="mt-2 font-mono text-sm h-11"
                required
              />
            </div>
            <Button
              type="submit"
              className="w-full h-11 text-base bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              disabled={login.isPending}
            >
              {login.isPending ? (
                <Loader2 className="w-4 h-4 ml-2 animate-spin" />
              ) : (
                <Lock className="w-4 h-4 ml-2" />
              )}
              دخول الإدارة
            </Button>
          </form>
        </div>

        <p className="text-xs text-center text-muted-foreground mt-6">
          إذا كنت عميلاً، استخدم{" "}
          <a href="/" className="text-primary hover:underline">
            صفحة دخول العملاء
          </a>{" "}
          بدلاً من هنا.
        </p>
      </div>
    </div>
  );
}
