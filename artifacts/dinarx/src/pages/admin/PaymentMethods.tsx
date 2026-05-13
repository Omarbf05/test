import { useEffect, useState } from "react";
import {
  useListPaymentMethods,
  useCreatePaymentMethod,
  useUpdatePaymentMethod,
  useDeletePaymentMethod,
  getListPaymentMethodsQueryKey,
} from "@workspace/api-client-react";
import type { PaymentMethod } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { CreditCard, Plus, Pencil, Trash2, Loader2 } from "lucide-react";

type Form = {
  code: string;
  label: string;
  kind: "buy" | "sell" | "both";
  priceMode: "bank_transfer" | "regular";
  accountName: string;
  accountNumber: string;
  iban: string;
  phone: string;
  address: string;
  instructions: string;
  isActive: boolean;
  sortOrder: number;
};

const EMPTY: Form = {
  code: "",
  label: "",
  kind: "both",
  priceMode: "regular",
  accountName: "",
  accountNumber: "",
  iban: "",
  phone: "",
  address: "",
  instructions: "",
  isActive: true,
  sortOrder: 0,
};

const KIND_LABEL: Record<Form["kind"], string> = {
  buy: "شراء فقط",
  sell: "بيع فقط",
  both: "شراء وبيع",
};

const PRICE_MODE_LABEL: Record<Form["priceMode"], string> = {
  bank_transfer: "تحويل بنكي (زيادة ثابتة)",
  regular: "عادي (هامش %)",
};

export default function PaymentMethods() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data, isLoading } = useListPaymentMethods();
  const create = useCreatePaymentMethod();
  const update = useUpdatePaymentMethod();
  const remove = useDeletePaymentMethod();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentMethod | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);

  useEffect(() => {
    if (editing) {
      setForm({
        code: editing.code,
        label: editing.label,
        kind: editing.kind,
        priceMode: editing.priceMode,
        accountName: editing.accountName,
        accountNumber: editing.accountNumber,
        iban: editing.iban,
        phone: editing.phone,
        address: editing.address,
        instructions: editing.instructions,
        isActive: editing.isActive,
        sortOrder: editing.sortOrder,
      });
    } else {
      setForm(EMPTY);
    }
  }, [editing]);

  const startCreate = () => {
    setEditing(null);
    setOpen(true);
  };
  const startEdit = (m: PaymentMethod) => {
    setEditing(m);
    setOpen(true);
  };

  const refresh = () =>
    qc.invalidateQueries({ queryKey: getListPaymentMethodsQueryKey() });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.label.trim()) {
      toast({ title: "أدخل اسم الطريقة", variant: "destructive" });
      return;
    }
    if (editing) {
      update.mutate(
        {
          id: editing.id,
          data: {
            label: form.label.trim(),
            kind: form.kind,
            priceMode: form.priceMode,
            accountName: form.accountName,
            accountNumber: form.accountNumber,
            iban: form.iban,
            phone: form.phone,
            address: form.address,
            instructions: form.instructions,
            isActive: form.isActive,
            sortOrder: form.sortOrder,
          },
        },
        {
          onSuccess: () => {
            toast({ title: "تم تحديث طريقة الدفع" });
            refresh();
            setOpen(false);
          },
          onError: (err: unknown) => {
            const msg =
              (err as { response?: { data?: { error?: string } } })?.response?.data
                ?.error ?? "فشل التحديث";
            toast({ title: "خطأ", description: msg, variant: "destructive" });
          },
        },
      );
    } else {
      if (!form.code.trim()) {
        toast({ title: "أدخل الرمز", variant: "destructive" });
        return;
      }
      create.mutate(
        {
          data: {
            code: form.code.trim(),
            label: form.label.trim(),
            kind: form.kind,
            priceMode: form.priceMode,
            accountName: form.accountName,
            accountNumber: form.accountNumber,
            iban: form.iban,
            phone: form.phone,
            address: form.address,
            instructions: form.instructions,
            isActive: form.isActive,
            sortOrder: form.sortOrder,
          },
        },
        {
          onSuccess: () => {
            toast({ title: "تمت إضافة طريقة الدفع" });
            refresh();
            setOpen(false);
          },
          onError: (err: unknown) => {
            const msg =
              (err as { response?: { data?: { error?: string } } })?.response?.data
                ?.error ?? "فشل الإنشاء";
            toast({ title: "خطأ", description: msg, variant: "destructive" });
          },
        },
      );
    }
  };

  const onDelete = (m: PaymentMethod) => {
    if (!confirm(`حذف "${m.label}" نهائياً؟`)) return;
    remove.mutate(
      { id: m.id },
      {
        onSuccess: () => {
          toast({ title: "تم الحذف" });
          refresh();
        },
        onError: () => toast({ title: "فشل الحذف", variant: "destructive" }),
      },
    );
  };

  if (isLoading) return <Skeleton className="h-96 max-w-4xl" />;

  return (
    <div className="space-y-6 max-w-5xl">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-destructive" />
            طرق الدفع
          </CardTitle>
          <Button onClick={startCreate} size="sm">
            <Plus className="w-4 h-4 ml-1" /> إضافة طريقة
          </Button>
        </CardHeader>
        <CardContent>
          {(!data || data.length === 0) && (
            <div className="text-sm text-muted-foreground py-10 text-center">
              لا توجد طرق دفع بعد. ابدأ بإضافة واحدة.
            </div>
          )}
          <div className="space-y-3">
            {(data ?? []).map((m) => (
              <div
                key={m.id}
                className="border border-border rounded-lg p-4 space-y-2 hover:bg-muted/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold">{m.label}</span>
                      <Badge variant="outline" className="font-mono text-xs">
                        {m.code}
                      </Badge>
                      <Badge variant="secondary" className="text-xs">
                        {KIND_LABEL[m.kind]}
                      </Badge>
                      {m.priceMode === "bank_transfer" && (
                        <Badge className="text-xs bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
                          زيادة بنكية
                        </Badge>
                      )}
                      {!m.isActive && (
                        <Badge variant="destructive" className="text-xs">
                          متوقّفة
                        </Badge>
                      )}
                    </div>
                    {(m.accountName || m.accountNumber || m.iban || m.phone) && (
                      <div className="text-xs text-muted-foreground mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                        {m.accountName && <span>الاسم: {m.accountName}</span>}
                        {m.accountNumber && (
                          <span>
                            الحساب: <bdi dir="ltr">{m.accountNumber}</bdi>
                          </span>
                        )}
                        {m.iban && (
                          <span>
                            IBAN: <bdi dir="ltr">{m.iban}</bdi>
                          </span>
                        )}
                        {m.phone && (
                          <span>
                            الهاتف: <bdi dir="ltr">{m.phone}</bdi>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => startEdit(m)}>
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onDelete(m)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? `تعديل: ${editing.label}` : "إضافة طريقة دفع"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label>الرمز (إنجليزي)</Label>
                <Input
                  dir="ltr"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="jumhouriya_bank"
                  disabled={!!editing}
                  className="font-mono mt-2 text-sm"
                />
                {!editing && (
                  <p className="text-xs text-muted-foreground mt-1">
                    لا يمكن تعديله بعد الإنشاء.
                  </p>
                )}
              </div>
              <div>
                <Label>اسم الطريقة (عربي)</Label>
                <Input
                  value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                  placeholder="مصرف الجمهورية"
                  className="mt-2"
                />
              </div>
              <div>
                <Label>متاحة لـ</Label>
                <div className="flex gap-2 mt-2 flex-wrap">
                  {(["both", "buy", "sell"] as const).map((k) => (
                    <Button
                      key={k}
                      type="button"
                      size="sm"
                      variant={form.kind === k ? "default" : "outline"}
                      onClick={() => setForm({ ...form, kind: k })}
                    >
                      {KIND_LABEL[k]}
                    </Button>
                  ))}
                </div>
              </div>
              <div>
                <Label>وضع التسعير</Label>
                <div className="flex gap-2 mt-2 flex-wrap">
                  {(["regular", "bank_transfer"] as const).map((p) => (
                    <Button
                      key={p}
                      type="button"
                      size="sm"
                      variant={form.priceMode === p ? "default" : "outline"}
                      onClick={() => setForm({ ...form, priceMode: p })}
                    >
                      {PRICE_MODE_LABEL[p]}
                    </Button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  "تحويل بنكي" يستخدم زيادة ثابتة (LYD/USDT) على الشراء بدل النسبة.
                </p>
              </div>
            </div>

            <div className="border-t border-border pt-3 space-y-3">
              <div className="text-sm font-semibold">بيانات الحساب (تظهر للعميل)</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <Label>اسم صاحب الحساب</Label>
                  <Input
                    value={form.accountName}
                    onChange={(e) => setForm({ ...form, accountName: e.target.value })}
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label>رقم الحساب</Label>
                  <Input
                    dir="ltr"
                    value={form.accountNumber}
                    onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                    className="mt-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <Label>IBAN</Label>
                  <Input
                    dir="ltr"
                    value={form.iban}
                    onChange={(e) => setForm({ ...form, iban: e.target.value })}
                    placeholder="LY##..."
                    className="mt-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <Label>الهاتف</Label>
                  <Input
                    dir="ltr"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="mt-2 font-mono text-sm"
                  />
                </div>
                <div className="md:col-span-2">
                  <Label>عنوان / فرع (اختياري)</Label>
                  <Input
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="mt-2"
                  />
                </div>
                <div className="md:col-span-2">
                  <Label>تعليمات للعميل</Label>
                  <Textarea
                    value={form.instructions}
                    onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                    rows={3}
                    className="mt-2 text-sm"
                    placeholder="مثلاً: اكتب رقم هاتفك في حقل الملاحظة..."
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-border pt-3 grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Label>مفعّلة</Label>
                  <p className="text-xs text-muted-foreground">
                    تظهر للعميل عند تقديم الطلب
                  </p>
                </div>
                <Switch
                  checked={form.isActive}
                  onCheckedChange={(v) => setForm({ ...form, isActive: v })}
                />
              </div>
              <div>
                <Label>ترتيب العرض</Label>
                <Input
                  dir="ltr"
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) =>
                    setForm({ ...form, sortOrder: Number(e.target.value) || 0 })
                  }
                  className="font-mono mt-2"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={create.isPending || update.isPending}
              >
                إلغاء
              </Button>
              <Button type="submit" disabled={create.isPending || update.isPending}>
                {(create.isPending || update.isPending) && (
                  <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                )}
                {editing ? "حفظ التعديلات" : "إضافة"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
