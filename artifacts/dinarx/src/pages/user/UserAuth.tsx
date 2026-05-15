import { useState } from "react";
import { useUserLogin, useRegisterUser } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Loader2,
  LogIn,
  UserPlus,
  ShieldCheck,
  Zap,
  TrendingUp,
  Lock,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function UserAuth() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const userLogin = useUserLogin();

  const [name, setName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPassword2, setRegPassword2] = useState("");
  const register = useRegisterUser();

  const submitLogin = (e: React.FormEvent) => {
    e.preventDefault();
    userLogin.mutate(
      { data: { identifier: loginIdentifier.trim(), password: loginPassword } },
      {
        onSuccess: () => qc.invalidateQueries(),
        onError: () =>
          toast({
            title: "تعذّر تسجيل الدخول",
            description: "تحقّق من رقم الهاتف أو البريد وكلمة السر",
            variant: "destructive",
          }),
      },
    );
  };

  const submitRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (regPassword !== regPassword2) {
      toast({ title: "كلمتا السر غير متطابقتين", variant: "destructive" });
      return;
    }
    register.mutate(
      {
        data: {
          name,
          phone: regPhone,
          email: regEmail.trim(),
          password: regPassword,
        },
      },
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
    <div className="min-h-screen w-full bg-background relative overflow-hidden">
      <div className="absolute inset-0 bg-aurora pointer-events-none"></div>
      <div className="absolute inset-0 bg-grid-dots opacity-40 pointer-events-none"></div>

      <div className="relative grid lg:grid-cols-[1.1fr_1fr] min-h-screen">
        {/* Brand panel */}
        <div className="hidden lg:flex flex-col justify-between p-12 xl:p-16 border-l border-border/40 bg-card/30 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <img
              src={`${import.meta.env.BASE_URL}logo-mark.png`}
              alt="DinarX"
              className="w-12 h-12 object-contain"
            />
            <div>
              <div className="text-2xl font-bold tracking-tight text-gradient-primary">
                DinarX
              </div>
              <div className="text-xs text-muted-foreground">دينار إكس</div>
            </div>
          </div>

          <div className="space-y-8">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs text-primary mb-6">
                <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
                منصّة تداول USDT في ليبيا
              </div>
              <h1 className="text-4xl xl:text-5xl font-bold leading-tight">
                بادل <span className="text-gradient-primary">USDT</span>
                <br />
                بالدينار الليبي
                <br />
                بأمان وسرعة.
              </h1>
              <p className="mt-5 text-base text-muted-foreground leading-relaxed max-w-md">
                أسعار حيّة محدّثة لحظياً، طرق دفع متعدّدة، وتنفيذ يدوي بإشراف
                مباشر يضمن سلامة كل صفقة.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 max-w-md">
              <Feature
                icon={<TrendingUp className="w-4 h-4" />}
                title="أسعار حقيقية لحظية"
                desc="مستمدّة من Binance / CoinGecko وتُحدَّث كل ثوانٍ."
              />
              <Feature
                icon={<Zap className="w-4 h-4" />}
                title="تنفيذ خلال دقائق"
                desc="فريقنا يراجع طلبك ويصرف المبلغ مباشرةً."
              />
              <Feature
                icon={<ShieldCheck className="w-4 h-4" />}
                title="حماية الحساب"
                desc="تشفير كلمات السر، جلسات آمنة، ومراقبة دائمة."
              />
            </div>
          </div>

          <div className="text-xs text-muted-foreground/80 flex items-center gap-2">
            <Lock className="w-3 h-3" />
            جلستك محميّة بتشفير من طرف إلى طرف.
          </div>
        </div>

        {/* Form panel */}
        <div className="flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md">
            <div className="lg:hidden flex flex-col items-center text-center mb-8">
              <img
                src={`${import.meta.env.BASE_URL}logo-mark.png`}
                alt="DinarX"
                className="w-16 h-16 object-contain mb-3"
              />
              <h1 className="text-3xl font-bold text-gradient-primary">DinarX</h1>
              <p className="text-sm text-muted-foreground mt-1">
                منصّة تداول USDT بالدينار الليبي
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-md p-6 sm:p-8 shadow-2xl shadow-primary/5">
              <Tabs defaultValue="login">
                <TabsList className="grid grid-cols-2 w-full bg-muted/50">
                  <TabsTrigger value="login">تسجيل الدخول</TabsTrigger>
                  <TabsTrigger value="register">حساب جديد</TabsTrigger>
                </TabsList>

                <TabsContent value="login" className="pt-6">
                  <div className="mb-5">
                    <h2 className="text-xl font-semibold">أهلاً بعودتك</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      ادخل لمتابعة طلباتك ومحفظتك.
                    </p>
                  </div>
                  <form onSubmit={submitLogin} className="space-y-4">
                    <div>
                      <Label htmlFor="login-id">رقم الهاتف أو البريد الإلكتروني</Label>
                      <Input
                        id="login-id"
                        dir="ltr"
                        value={loginIdentifier}
                        onChange={(e) => setLoginIdentifier(e.target.value)}
                        placeholder="0911234567 أو name@example.com"
                        autoComplete="username"
                        className="mt-2 font-mono text-sm h-11"
                        required
                      />
                      <p className="text-xs text-muted-foreground mt-1.5">
                        يمكنك الدخول برقم الهاتف الليبي أو بالبريد الإلكتروني.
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
                        className="mt-2 font-mono text-sm h-11"
                        required
                      />
                    </div>
                    <Button
                      type="submit"
                      className="w-full h-11 text-base"
                      disabled={userLogin.isPending}
                    >
                      {userLogin.isPending ? (
                        <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                      ) : (
                        <LogIn className="w-4 h-4 ml-2" />
                      )}
                      دخول إلى حسابي
                    </Button>
                    <p className="text-xs text-center text-muted-foreground pt-2">
                      للمدراء فقط:{" "}
                      <Link
                        href="/admin/login"
                        className="text-primary hover:underline"
                      >
                        دخول لوحة الإدارة
                      </Link>
                    </p>
                  </form>
                </TabsContent>

                <TabsContent value="register" className="pt-6">
                  <div className="mb-5">
                    <h2 className="text-xl font-semibold">أنشئ حسابك</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      دقيقة واحدة فقط للبدء بأوّل صفقة.
                    </p>
                  </div>
                  <form onSubmit={submitRegister} className="space-y-4">
                    <div>
                      <Label htmlFor="reg-name">الاسم الكامل</Label>
                      <Input
                        id="reg-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="مثال: محمد علي"
                        autoComplete="name"
                        className="mt-2 h-11"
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
                        className="mt-2 font-mono text-sm h-11"
                        required
                      />
                      <p className="text-xs text-muted-foreground mt-1.5">
                        رقم ليبي يبدأ بـ 09 أو +218
                      </p>
                    </div>
                    <div>
                      <Label htmlFor="reg-email">البريد الإلكتروني</Label>
                      <Input
                        id="reg-email"
                        dir="ltr"
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="name@example.com"
                        autoComplete="email"
                        className="mt-2 font-mono text-sm h-11"
                        required
                      />
                      <p className="text-xs text-muted-foreground mt-1.5">
                        سنستخدمه لإشعارات الطلبات واستعادة كلمة السر مستقبلاً.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="reg-password">كلمة السر</Label>
                        <Input
                          id="reg-password"
                          dir="ltr"
                          type="password"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          autoComplete="new-password"
                          className="mt-2 font-mono text-sm h-11"
                          required
                          minLength={8}
                        />
                      </div>
                      <div>
                        <Label htmlFor="reg-password2">تأكيد</Label>
                        <Input
                          id="reg-password2"
                          dir="ltr"
                          type="password"
                          value={regPassword2}
                          onChange={(e) => setRegPassword2(e.target.value)}
                          autoComplete="new-password"
                          className="mt-2 font-mono text-sm h-11"
                          required
                          minLength={8}
                        />
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground -mt-2">
                      8 خانات على الأقل.
                    </p>
                    <Button
                      type="submit"
                      className="w-full h-11 text-base"
                      disabled={register.isPending}
                    >
                      {register.isPending ? (
                        <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                      ) : (
                        <UserPlus className="w-4 h-4 ml-2" />
                      )}
                      إنشاء حساب
                    </Button>
                    <p className="text-xs text-center text-muted-foreground pt-2">
                      بإنشائك حساب فأنت توافق على{" "}
                      <a
                        href={`${import.meta.env.BASE_URL}terms`}
                        className="text-primary hover:underline"
                      >
                        الشروط والأحكام
                      </a>
                      .
                    </p>
                  </form>
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Feature({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-card/40 border border-border/40">
      <div className="w-8 h-8 rounded-md bg-primary/15 text-primary flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-sm font-semibold">{title}</div>
        <div className="text-xs text-muted-foreground mt-0.5">{desc}</div>
      </div>
    </div>
  );
}
