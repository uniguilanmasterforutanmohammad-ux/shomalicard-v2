import { createElement, type ComponentType, type SVGProps } from "react";
import {
  BankAnsarColor,
  BankAyandehColor,
  BankEghtesadNovinColor,
  BankGardeshgariColor,
  BankHekmatColor,
  BankIranZaminColor,
  BankKeshavarziColor,
  BankKhavarMianehColor,
  BankMehrEghtesadColor,
  BankMehrIranColor,
  BankMellatColor,
  BankMelliColor,
  BankPasargadColor,
  BankPostbankColor,
  BankResalatColor,
  BankSaderatColor,
  BankSamanColor,
  BankSanatMadanColor,
  BankSarmayehColor,
  BankSepahColor,
  BankShahrColor,
} from "@persianlabs/icons/react";

export type BankLogoComponent = ComponentType<
  SVGProps<SVGSVGElement> & { title?: string }
>;

const BANK_LOGOS: Record<string, BankLogoComponent> = {
  "بانک ملی ایران": BankMelliColor,
  "بانک کشاورزی": BankKeshavarziColor,
  "بانک صادرات ایران": BankSaderatColor,
  "بانک سپه": BankSepahColor,
  "بانک ملت": BankMellatColor,
  "بانک اقتصاد نوین": BankEghtesadNovinColor,
  "بانک انصار": BankAnsarColor,
  "بانک صنعت و معدن": BankSanatMadanColor,
  "پست بانک ایران": BankPostbankColor,
  "بانک سامان": BankSamanColor,
  "بانک پاسارگاد": BankPasargadColor,
  "بانک سرمایه": BankSarmayehColor,
  "بانک آینده": BankAyandehColor,
  "بانک حکمت ایرانیان": BankHekmatColor,
  "بانک قرض‌الحسنه رسالت": BankResalatColor,
  "بانک ایران زمین": BankIranZaminColor,
  "بانک گردشگری": BankGardeshgariColor,
  "بانک قرض‌الحسنه مهر ایران": BankMehrIranColor,
  "بانک شهر": BankShahrColor,
  "بانک مهر اقتصاد": BankMehrEghtesadColor,
  "بانک خاورمیانه": BankKhavarMianehColor,
};

export function bankLogoFor(
  bankName: string | null | undefined,
): BankLogoComponent | null {
  if (!bankName) {
    return null;
  }
  return BANK_LOGOS[bankName] ?? null;
}

export function BankLogo({
  bank,
  className,
}: {
  bank: string | null | undefined;
  className?: string;
}) {
  const logo = bankLogoFor(bank);
  if (!logo) {
    return null;
  }
  return createElement(logo, { className, "aria-hidden": true });
}
