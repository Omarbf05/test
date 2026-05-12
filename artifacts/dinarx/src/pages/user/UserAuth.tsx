import { useState } from "react";
import { useUserLogin, useRegisterUser, useAdminLogin } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Loader2, LogIn, UserPlus, Wallet } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function UserAuth() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  // Login state — accepts phone (user) or email (admin)
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const userLogin = useUserLogin();
  const adminLogin = useAdminLogin();

  // Register state
  const [name, setName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPassword2, setRegPassword2] = useState("");
  const register = useRegisterUser();

  const isAdminId = loginIdentifier.includes("@");
  const loginPending = userLogin.isPending || adminLogin.isPending;

  const submitLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdminId) {
      adminLogin.mutate(
        { data: { email: loginIdentifier.trim(), password: loginPassword } },
        {
          onSuccess: () => {
            qc.clear();
            toast({ title: "مرحباً بعودتك يا مدير" });
            setLocation("/admin");
          },
          onError: () =>
            toast({
              title: "تعذّر تسجيل دخول الإدارة",
              description: "تحقّق من البريد وكلمة السر",
              variant: "destructive",
            }),
        },
      );
    } else {
      userLogin.mutate(
        { data: { phone: loginIdentifier, password: loginPassword } },
        {
          onSuccess: () => qc.invalidateQueries(),
          onError: () =>
            toast({
              title: "تعذّر تسجيل الدخول",
              description: "تحقّق من رقم الهاتف وكلمة السر",
              variant: "destructive",
            }),
        },
      );
    }
  };

  const submitRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (regPassword !== regPassword2) {
      toast({ title: "كلمتا السر غير متطابقتين", variant: "destructive" });
      return;
    }
    register.mutate(
      { data: { name, phone: regPhone, password: regPassword } },
      {
        onSuccess: () => {
          toast({ title: "تم إنشاء الحساب", description: "أهلاً بك في DinarX" });
          qc.invalidateQueries();
        },
        onError: (err: unknown) => {
          const msg =
            (err as { response?: { data?: { error?: string } } })?.response?.data?.error ??
            "تعذّر إنشاء الحساب";
          toast({ title: "تعذّر إنشاء الحساب", description: msg, variant: "destructive" });
        },
      },
    );
  };

  return (
    <div className="min-h-screen w-full bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <Wallet className="w-6 h-6" />
          </div>
          <CardTitle className="text-2xl">DinarX</CardTitle>
          <p className="text-sm text-muted-foreground">منصّة تداول USDT بالدينار الليبي</p>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="login">
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="login">تسجيل الدخول</TabsTrigger>
              <TabsTrigger value="register">حساب جديد</TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="pt-4">
              <form onSubmit={submitLogin} className="space-y-4">
                <div>
                  <Label htmlFor="login-id">رقم الهاتف أو البريد الإلكتروني</Label>
                  <Input
                    id="login-id"
                    dir="ltr"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="0911234567"
                    autoComplete="username"
                    className="mt-2 font-mono text-sm"
                    required
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {isAdminId ? "وضع الإدارة (تم اكتشاف بريد إلكتروني)" : "العملاء يستخدمون رقم الهاتف الليبي"}
                  </p>
                </div>
                <div>
                  <Label htmlFor="login-password">كلمة السر</Label>
                  <Input
                    id="login-password"
                    dir="ltr"
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    autoComplete="current-password"
                    className="mt-2 font-mono text-sm"
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loginPending}>
                  {loginPending ? (
                    <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                  ) : (
                    <LogIn className="w-4 h-4 ml-2" />
                  )}
                  {isAdminId ? "دخول الإدارة" : "دخول"}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="register" className="pt-4">
              <form onSubmit={submitRegister} className="space-y-4">
                <div>
                  <Label htmlFor="reg-name">الاسم الكامل</Label>
                  <Input
                    id="reg-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: محمد علي"
                    autoComplete="name"
                    className="mt-2"
                    required
                    minLength={2}
                  />
                </div>
                <div>
                  <Label htmlFor="reg-phone">رقم الهاتف</Label>
                  <Input
                    id="reg-phone"
                    dir="ltr"
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="0911234567"
                    autoComplete="tel"
                    className="mt-2 font-mono text-sm"
                    required
                  />
                  <p className="text-xs text-muted-foreground mt-1">رقم ليبي يبدأ بـ 09 أو +218</p>
                </div>
                <div>
                  <Label htmlFor="reg-password">كلمة السر</Label>
                  <Input
                    id="reg-password"
                    dir="ltr"
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    autoComplete="new-password"
                    className="mt-2 font-mono text-sm"
                    required
                    minLength={8}
                  />
                  <p className="text-xs text-muted-foreground mt-1">8 خانات على الأقل</p>
                </div>
                <div>
                  <Label htmlFor="reg-password2">تأكيد كلمة السر</Label>
                  <Input
                    id="reg-password2"
                    dir="ltr"
                    type="password"
                    value={regPassword2}
                    onChange={(e) => setRegPassword2(e.target.value)}
                    autoComplete="new-password"
                    className="mt-2 font-mono text-sm"
                    required
                    minLength={8}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={register.isPending}>
                  {register.isPending ? (
                    <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                  ) : (
                    <UserPlus className="w-4 h-4 ml-2" />
                  )}
                  إنشاء حساب
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
