import { useState, useEffect } from "react";
import { useGetTradeQuote, useSellUsdt, useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { ArrowUpFromLine, Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function Sell() {
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"lyd" | "usdt">("usdt");
  const { data: account } = useGetMe();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const getQuote = useGetTradeQuote();
  const sell = useSellUsdt();

  const [debouncedAmount, setDebouncedAmount] = useState(amount);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedAmount(amount);
    }, 300);
    return () => clearTimeout(timer);
  }, [amount]);

  useEffect(() => {
    const numAmount = Number(debouncedAmount);
    if (numAmount > 0) {
      getQuote.mutate({
        data: {
          side: "sell",
          mode,
          amount: numAmount
        }
      });
    }
  }, [debouncedAmount, mode]);

  const handleSell = () => {
    if (!debouncedAmount || isNaN(Number(debouncedAmount))) return;
    
    sell.mutate({
      data: {
        mode,
        amount: Number(debouncedAmount)
      }
    }, {
      onSuccess: () => {
        toast({
          title: "تم طلب البيع بنجاح",
          description: "تم تحديث رصيدك."
        });
        setAmount("");
        queryClient.invalidateQueries({ queryKey: ["/api/me"] });
        queryClient.invalidateQueries({ queryKey: ["/api/dashboard/summary"] });
        queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      },
      onError: (err: any) => {
        toast({
          title: "خطأ",
          description: err.message || "حدث خطأ أثناء طلب البيع",
          variant: "destructive"
        });
      }
    });
  };

  const quote = getQuote.data;

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowUpFromLine className="w-5 h-5 text-primary" />
            بيع USDT
          </CardTitle>
          <CardDescription>
            الرصيد المتاح: <bdi dir="ltr">{account?.wallet.usdtBalance.toFixed(2)} USDT</bdi>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block text-muted-foreground">الكمية</label>
              <div className="flex gap-2">
                <Input 
                  type="number" 
                  value={amount} 
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="font-mono text-lg"
                  dir="ltr"
                />
                <Button 
                  variant="outline" 
                  className="w-24 shrink-0 font-mono"
                  onClick={() => setMode(mode === "usdt" ? "lyd" : "usdt")}
                >
                  {mode.toUpperCase()}
                </Button>
              </div>
            </div>

            {Number(debouncedAmount) > 0 && (
              <div className="p-4 bg-muted rounded-lg space-y-2">
                {getQuote.isPending ? (
                  <div className="flex justify-center"><Loader2 className="w-5 h-5 animate-spin" /></div>
                ) : quote ? (
                  <>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">ستحصل على:</span>
                      <span className="font-mono font-bold text-lg"><bdi dir="ltr">{quote.lydAmount.toFixed(2)} LYD</bdi></span>
                    </div>
                    <div className="flex justify-between text-sm border-t border-border pt-2">
                      <span className="text-muted-foreground">ستبيع:</span>
                      <span className="font-mono font-bold"><bdi dir="ltr">{quote.usdtAmount.toFixed(2)} USDT</bdi></span>
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground pt-1">
                      <span>السعر المطبق:</span>
                      <span className="font-mono"><bdi dir="ltr">1 USDT = {quote.rate.toFixed(2)} LYD</bdi></span>
                    </div>
                  </>
                ) : null}
              </div>
            )}

            <Button 
              className="w-full h-12 text-lg" 
              variant="secondary"
              onClick={handleSell}
              disabled={!quote || getQuote.isPending || sell.isPending || Number(amount) <= 0 || (quote && quote.usdtAmount > (account?.wallet.usdtBalance || 0))}
            >
              {sell.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {quote && quote.usdtAmount > (account?.wallet.usdtBalance || 0) ? "رصيد غير كافٍ" : "تأكيد البيع"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
