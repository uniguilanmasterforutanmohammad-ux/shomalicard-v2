import type { WalletTransactionData, WalletTransactionType } from "@/lib/api";
import { formatToman } from "@/lib/utils";

export const walletTransactionTypeLabels: Record<
  WalletTransactionType,
  string
> = {
  TOPUP: "افزایش اعتبار",
  ADMIN_CREDIT: "افزایش توسط ادمین",
  ADMIN_DEBIT: "کاهش توسط ادمین",
  USAGE_CHARGE: "مصرف ساعتی",
  TRANSFER_OUT: "انتقال به کاربر دیگر",
  TRANSFER_IN: "دریافت از کاربر دیگر",
  REFUND: "بازگشت وجه",
  ADJUSTMENT: "تعدیل",
};

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return date.toLocaleString("fa-IR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function WalletTransactionsTable({
  items,
  showUser = false,
}: {
  items: WalletTransactionData[];
  showUser?: boolean;
}) {
  return (
    <div className="responsive-table">
      <table className="w-full text-sm">
        <thead className="border-b border-border text-xs text-muted-foreground">
          <tr>
            {showUser ? <th className="p-2 text-start">کاربر</th> : null}
            <th className="p-2 text-start">نوع</th>
            <th className="p-2 text-start">مبلغ</th>
            <th className="p-2 text-start">مانده</th>
            <th className="p-2 text-start">تاریخ</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-b border-border/60 last:border-0">
              {showUser ? (
                <td data-label="کاربر" className="p-2">
                  {item.user?.fullName ?? "—"}
                </td>
              ) : null}
              <td data-label="نوع" className="p-2">
                <p>{walletTransactionTypeLabels[item.type] ?? item.type}</p>
                {item.description ? (
                  <p className="text-xs text-muted-foreground">
                    {item.description}
                  </p>
                ) : null}
              </td>
              <td
                data-label="مبلغ"
                className={
                  item.amount > 0 ? "p-2 text-success" : "p-2 text-destructive"
                }
              >
                {item.amount > 0 ? "+" : "−"}
                {formatToman(Math.abs(item.amount))}
              </td>
              <td data-label="مانده" className="p-2">
                {formatToman(item.balanceAfter)}
              </td>
              <td
                data-label="تاریخ"
                className="p-2 text-xs text-muted-foreground"
              >
                {formatDateTime(item.createdAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
