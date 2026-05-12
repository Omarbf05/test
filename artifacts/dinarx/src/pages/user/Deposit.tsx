import { useState } from "react";
import { useCreateDeposit, useGetPublicSettings } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, Copy, Check, Loader2, AlertCircle } from "lucide-react";

export default function Deposit() {
  const [lydAmount, setLydAmount] = useState("");
  const [lydMethod, setLydMethod] = useState<"bank_transfer" | "cash">("bank_transfer");
  const [lydReference, setLydReference] = useState("");
  const [usdtAmount, setUsdtAmount] = useState("");
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const qc = useQueryClient();
  const create = useCreateDeposit();
  const { data: publicSettings } = useGetPublicSettings();
  const usdtAddress = publicSettings?.usdtDepositAddress ?? "";

  const submit = (currency: "lyd" | "usdt") => {
    const amount = currency === "lyd" ? Number(lydAmount) : Number(usdtAmount);
    if (!amount || amount <= 0) {
      toast({ title: "أدخل قيمة صحيحة", variant: "destructive" });
      return;
    }
    create.mutate(
      {
        data: {
          currency,
          amount,
          method: currency === "lyd" ? lydMethod : "trc20",
          reference: currency === "lyd" ? lydReference || undefined : undefined,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "تم إرسال طلب الإيداع", description: "بانتظار موافقة الإدارة." });
          setLydAmount(""); setUsdtAmount(""); setLydReference("");
          qc.invalidateQueries({ queryKey: ["/api/transactions"] });
        },
        onError: () => toast({ title: "تعذّر إرسال الطلب", variant: "destructive" }),
      },
    );
  };

  const copyAddr = async () => {
    if (!usdtAddress) return;
    try {
      await navigator.clipboard.writeText(usdtAddress);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* noop */ }
  };

  return (
    <div className="max-w-lg mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowDownToLine className="w-5 h-5 text-primary" />
            إيداع
          </CardTitle>
          <CardDescription>أرسل طلب إيداع بالدينار الليبي أو USDT</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="lyd">
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="lyd">دينار ليبي</TabsTrigger>
              <TabsTrigger value="usdt">USDT</TabsTrigger>
            </TabsList>

            <TabsContent value="lyd" className="space-y-4 pt-4">
              <div>
                <Label className="text-sm text-muted-foreground">طريقة الإيداع</Label>
                <div className="flex gap-2 mt-2">
                  <Button variant={lydMethod === "bank_transfer" ? "default" : "outline"} size="sm" onClick={() => setLydMethod("bank_transfer")}>تحويل بنكي</Button>
                  <Button variant={lydMethod === "cash" ? "default" : "outline"} size="sm" onClick={() => setLydMethod("cash")}>نقداً</Button>
                </div>
              </div>
              <div>
                <Label className="text-sm text-muted-foreground">المبلغ (LYD)</Label>
                <Input dir="ltr" type="number" value={lydAmount} onChange={(e) => setLydAmount(e.target.value)} placeholder="0.00" className="font-mono mt-2" />
              </div>
              <div>
                <Label className="text-sm text-muted-foreground">المرجع (اختياري)</Label>
                <Input value={lydReference} onChange={(e) => setLydReference(e.target.value)} placeholder="رقم العملية البنكية" className="mt-2" />
              </div>
              <Button className="w-full" onClick={() => submit("lyd")} disabled={create.isPending}>
                {create.isPending && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
                إرسال طلب إيداع LYD
              </Button>
            </TabsContent>

            <TabsContent value="usdt" className="space-y-4 pt-4">
              {usdtAddress ? (
                <div className="p-4 bg-muted rounded-lg space-y-2">
                  <div className="text-xs text-muted-foreground">عنوان الإيداع (شبكة TRC20)</div>
                  <div className="flex items-center gap-2">
                    <code className="text-xs font-mono break-all flex-1" dir="ltr">{usdtAddress}</code>
                    <Button size="icon" variant="outline" onClick={copyAddr}>
                      {copied ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
                    </Button>
                  </div>
                  <p className="text-xs text-destructive/80">أرسل USDT على شبكة TRC20 فقط. أي شبكة أخرى ستفقد الأموال.</p>
                </div>
              ) : (
                <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                  <p className="text-xs text-destructive">إيداع USDT متوقّف مؤقتاً. تواصل مع الإدارة.</p>
                </div>
              )}
              <div>
                <Label className="text-sm text-muted-foreground">المبلغ المُرسَل (USDT)</Label>
                <Input dir="ltr" type="number" value={usdtAmount} onChange={(e) => setUsdtAmount(e.target.value)} placeholder="0.00" className="font-mono mt-2" disabled={!usdtAddress} />
              </div>
              <Button className="w-full" onClick={() => submit("usdt")} disabled={create.isPending || !usdtAddress}>
                {create.isPending && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
                تأكيد إيداع USDT
              </Button>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
