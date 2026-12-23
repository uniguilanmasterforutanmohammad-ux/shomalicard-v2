export function attachInteractionFlags<T extends { id: string }>(
  items: T[],
  savedIds: Iterable<string>,
  likedIds: Iterable<string>,
) {
  const saved = new Set(savedIds);
  const liked = new Set(likedIds);
  return items.map((item) => ({
    ...item,
    isSaved: saved.has(item.id),
    isLiked: liked.has(item.id),
  }));
}

export function normalizeReportInput(dto: {
  reason: string;
  details?: string;
}) {
  return {
    reason: dto.reason.trim(),
    details: dto.details?.trim() || null,
  };
}
