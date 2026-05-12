import { useState } from "react";
import { useCreateWithdrawal, useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpFromLine, Loader2 } from "lucide-react";

export default function Withdraw() {
  const { data: account } = useGetMe();
  const [lydAmount, setLydAmount] = useState("");
  const [iban, setIban] = useState("");
  const [usdtAmount, setUsdtAmount] = useState("");
  const [usdtAddr, setUsdtAddr] = useState("");
  const { toast } = useToast();
  const qc = useQueryClient();
  const create = useCreateWithdrawal();

  const submit = (currency: "lyd" | "usdt") => {
    const amount = currency === "lyd" ? Number(lydAmount) : Number(usdtAmount);
    const destination = currency === "lyd" ? iban : usdtAddr;
    const balance = currency === "lyd" ? account?.wallet.lydBalance : account?.wallet.usdtBalance;
    if (!amount || amount <= 0) {
      toast({ title: "أدخل قيمة صحيحة", variant: "destructive" });
      return;
    }
    if (!destination) {
      toast({ title: "أدخل الوجهة", variant: "destructive" });
      return;
    }
    if (balance != null && amount > balance) {
      toast({ title: "رصيد غير كافٍ", variant: "destructive" });
      return;
    }

    create.mutate(
      {
        data: {
          currency,
          amount,
          method: currency === "lyd" ? "bank_transfer" : "trc20",
          destination,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "تم إرسال طلب السحب", description: "بانتظار موافقة الإدارة." });
          setLydAmount(""); setUsdtAmount(""); setIban(""); setUsdtAddr("");
          qc.invalidateQueries({ queryKey: ["/api/transactions"] });
        },
        onError: () => toast({ title: "تعذّر إرسال الطلب", variant: "destructive" }),
      },
    );
  };

  return (
    <div className="max-w-lg mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowUpFromLine className="w-5 h-5 text-primary" />
            سحب
          </CardTitle>
          <CardDescription>اطلب سحب الدينار إلى حسابك البنكي أو USDT إلى محفظتك</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="lyd">
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="lyd">دينار ليبي</TabsTrigger>
              <TabsTrigger value="usdt">USDT</TabsTrigger>
            </TabsList>

            <TabsContent value="lyd" className="space-y-4 pt-4">
              <div className="text-xs text-muted-foreground">الرصيد المتاح: <bdi dir="ltr" className="font-mono">{account?.wallet.lydBalance.toFixed(2) ?? "—"} LYD</bdi></div>
              <div>
                <Label className="text-sm text-muted-foreground">المبلغ (LYD)</Label>
                <Input dir="ltr" type="number" value={lydAmount} onChange={(e) => setLydAmount(e.target.value)} placeholder="0.00" className="font-mono mt-2" />
              </div>
              <div>
                <Label className="text-sm text-muted-foreground">رقم الـ IBAN</Label>
                <Input dir="ltr" value={iban} onChange={(e) => setIban(e.target.value)} placeholder="LY83 0020 0000 0000 0000 0" className="font-mono mt-2" />
              </div>
              <Button className="w-full" onClick={() => submit("lyd")} disabled={create.isPending}>
                {create.isPending && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
                طلب سحب LYD
              </Button>
            </TabsContent>

            <TabsContent value="usdt" className="space-y-4 pt-4">
              <div className="text-xs text-muted-foreground">الرصيد المتاح: <bdi dir="ltr" className="font-mono">{account?.wallet.usdtBalance.toFixed(2) ?? "—"} USDT</bdi></div>
              <div>
                <Label className="text-sm text-muted-foreground">المبلغ (USDT)</Label>
                <Input dir="ltr" type="number" value={usdtAmount} onChange={(e) => setUsdtAmount(e.target.value)} placeholder="0.00" className="font-mono mt-2" />
              </div>
              <div>
                <Label className="text-sm text-muted-foreground">عنوان المحفظة (TRC20)</Label>
                <Input dir="ltr" value={usdtAddr} onChange={(e) => setUsdtAddr(e.target.value)} placeholder="Txxxxxx..." className="font-mono mt-2" />
              </div>
              <Button className="w-full" onClick={() => submit("usdt")} disabled={create.isPending}>
                {create.isPending && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
                طلب سحب USDT
              </Button>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
