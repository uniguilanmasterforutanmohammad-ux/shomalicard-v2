import { HouseAdInfo } from "./house-ads";

export interface InListAdItem {
  id: string;
  slug: string;
  adPlacement: string | null;
  houseAd?: HouseAdInfo | null;
}

export function shuffleItems<T>(items: T[], random = Math.random): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

/**
 * Inserts in-list ads after every `insertEvery` normal cards. Paid in-list
 * ads are mixed with house ads promoting boost packages and the pro
 * subscription; when no paid ads exist (or randomly), house ads fill the slot
 * so the interval is never empty.
 */
export function insertInListAds<T extends InListAdItem>(
  items: T[],
  paidAds: T[],
  houseAds: T[],
  options: {
    page: number;
    pageSize: number;
    insertEvery: number;
    random?: () => number;
  },
): T[] {
  const { page, pageSize, insertEvery } = options;
  const random = options.random ?? Math.random;
  if (insertEvery <= 0 || (paidAds.length === 0 && houseAds.length === 0)) {
    return items;
  }

  const result: T[] = [];
  const usedPaidIds = new Set(items.map((item) => item.id));
  const shuffledPaid = shuffleItems(paidAds, random);
  const pageStart = (page - 1) * pageSize;
  let paidCursor = 0;
  let lastHouseAdId: string | null = null;

  const takePaidAd = (): T | null => {
    for (let attempt = 0; attempt < shuffledPaid.length; attempt += 1) {
      const candidate = shuffledPaid[paidCursor % shuffledPaid.length];
      paidCursor += 1;
      if (usedPaidIds.has(candidate.id)) {
        continue;
      }
      usedPaidIds.add(candidate.id);
      return candidate;
    }
    return null;
  };

  for (let index = 0; index < items.length; index += 1) {
    result.push(items[index]);
    const globalIndex = pageStart + index + 1;
    if (globalIndex % insertEvery !== 0) {
      continue;
    }

    const hasPaidCapacity = shuffledPaid.some(
      (ad) => !usedPaidIds.has(ad.id),
    );
    const forceHouse =
      !hasPaidCapacity || (houseAds.length > 0 && random() < 0.45);

    let candidate: T | null = forceHouse ? null : takePaidAd();
    if (!candidate && houseAds.length > 0) {
      const choices = houseAds.filter((ad) => ad.id !== lastHouseAdId);
      const pool = choices.length > 0 ? choices : houseAds;
      candidate = pool[Math.floor(random() * pool.length)];
      lastHouseAdId = candidate.id;
    }
    if (!candidate && hasPaidCapacity) {
      candidate = takePaidAd();
    }
    if (candidate) {
      if (candidate.houseAd) {
        result.push({
          ...candidate,
          id: `${candidate.id}-p${page}-${globalIndex}`,
          slug: `${candidate.slug}-p${page}-${globalIndex}`,
        });
      } else {
        result.push(candidate);
      }
    }
  }
  return result;
}
