const BANK_BINS: Record<string, string> = {
  "603799": "بانک ملی ایران",
  "603770": "بانک کشاورزی",
  "603771": "بانک کشاورزی",
  "603769": "بانک صادرات ایران",
  "589210": "بانک سپه",
  "627353": "بانک سپه",
  "610433": "بانک ملت",
  "627488": "بانک ملت",
  "627412": "بانک اقتصاد نوین",
  "627381": "بانک انصار",
  "627648": "بانک صنعت و معدن",
  "627961": "بانک صنعت و معدن",
  "627760": "پست بانک ایران",
  "621986": "بانک سامان",
  "639346": "بانک پاسارگاد",
  "639347": "بانک پاسارگاد",
  "502229": "بانک پاسارگاد",
  "627884": "بانک سرمایه",
  "639607": "بانک سرمایه",
  "636214": "بانک آینده",
  "636949": "بانک حکمت ایرانیان",
  "504172": "بانک قرض‌الحسنه رسالت",
  "505785": "بانک ایران زمین",
  "505416": "بانک گردشگری",
  "585983": "بانک قرض‌الحسنه مهر ایران",
  "502806": "بانک شهر",
  "504706": "بانک شهر",
  "627893": "بانک شهر",
  "606373": "بانک قرض‌الحسنه مهر ایران",
  "639370": "بانک مهر اقتصاد",
  "627393": "بانک خاورمیانه",
  "585947": "بانک خاورمیانه",
};

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function formatCardNumber(value: string): string {
  const digits = digitsOnly(value).slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function detectCardBank(value: string): string | null {
  const digits = digitsOnly(value);
  if (digits.length < 6) {
    return null;
  }
  return BANK_BINS[digits.slice(0, 6)] ?? null;
}

export function isValidCardNumber(value: string): boolean {
  const digits = digitsOnly(value);
  if (digits.length !== 16) {
    return false;
  }
  let sum = 0;
  for (let index = 0; index < digits.length; index += 1) {
    let digit = Number(digits[digits.length - 1 - index]);
    if (index % 2 === 1) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
  }
  return sum % 10 === 0;
}
