import { useState } from "react";
import { useListUsers, useUpdateUserStatus, useAdjustUserBalance, getListUsersQueryKey } from "@workspace/api-client-react";
import type { UserWithWallet } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Users as UsersIcon, Lock, Unlock, Wallet } from "lucide-react";

export default function Users() {
  const { data: users, isLoading } = useListUsers();
  const setStatus = useUpdateUserStatus();
  const adjust = useAdjustUserBalance();
  const { toast } = useToast();
  const qc = useQueryClient();

  const refresh = () => qc.invalidateQueries({ queryKey: getListUsersQueryKey() });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><UsersIcon className="w-5 h-5 text-destructive" /> المستخدمون</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">الاسم</TableHead>
                <TableHead className="text-right">الهاتف</TableHead>
                <TableHead className="text-right">رصيد LYD</TableHead>
                <TableHead className="text-right">رصيد USDT</TableHead>
                <TableHead className="text-right">الحالة</TableHead>
                <TableHead className="text-right">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(users ?? []).map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.name}</TableCell>
                  <TableCell className="font-mono text-xs"><bdi dir="ltr">{u.phone}</bdi></TableCell>
                  <TableCell className="font-mono tabular-nums"><bdi dir="ltr">{u.wallet.lydBalance.toFixed(2)}</bdi></TableCell>
                  <TableCell className="font-mono tabular-nums"><bdi dir="ltr">{u.wallet.usdtBalance.toFixed(2)}</bdi></TableCell>
                  <TableCell>
                    <Badge variant={u.status === "active" ? "default" : "destructive"}>
                      {u.status === "active" ? "نشط" : "مجمّد"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setStatus.mutate(
                            { id: u.id, data: { status: u.status === "active" ? "frozen" : "active" } },
                            {
                              onSuccess: () => { toast({ title: "تم تحديث الحالة" }); refresh(); },
                              onError: () => toast({ title: "فشل التحديث", variant: "destructive" }),
                            },
                          );
                        }}
                      >
                        {u.status === "active" ? <Lock className="w-3 h-3 ml-1" /> : <Unlock className="w-3 h-3 ml-1" />}
                        {u.status === "active" ? "تجميد" : "تفعيل"}
                      </Button>
                      <AdjustDialog user={u} onDone={refresh} adjust={adjust} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function AdjustDialog({ user, onDone, adjust }: { user: UserWithWallet; onDone: () => void; adjust: ReturnType<typeof useAdjustUserBalance> }) {
  const [open, setOpen] = useState(false);
  const [currency, setCurrency] = useState<"lyd" | "usdt">("lyd");
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const { toast } = useToast();

  const submit = () => {
    const d = Number(delta);
    if (!d) {
      toast({ title: "أدخل قيمة", variant: "destructive" });
      return;
    }
    adjust.mutate(
      { id: user.id, data: { currency, delta: d, reason: reason || "" } },
      {
        onSuccess: () => {
          toast({ title: "تم تعديل الرصيد" });
          setOpen(false);
          setDelta(""); setReason("");
          onDone();
        },
        onError: () => toast({ title: "فشل التعديل", variant: "destructive" }),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><Wallet className="w-3 h-3 ml-1" /> تعديل الرصيد</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>تعديل رصيد {user.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>العملة</Label>
            <div className="flex gap-2 mt-2">
              <Button size="sm" variant={currency === "lyd" ? "default" : "outline"} onClick={() => setCurrency("lyd")}>LYD</Button>
              <Button size="sm" variant={currency === "usdt" ? "default" : "outline"} onClick={() => setCurrency("usdt")}>USDT</Button>
            </div>
          </div>
          <div>
            <Label>القيمة (موجبة للإيداع، سالبة للخصم)</Label>
            <Input dir="ltr" type="number" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="0.00" className="font-mono mt-2" />
          </div>
          <div>
            <Label>السبب (اختياري)</Label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="ملاحظة داخلية" className="mt-2" />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={adjust.isPending}>تطبيق</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
