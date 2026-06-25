export function toDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToDateKey(days: number, from = new Date()): string {
  const next = new Date(from);
  next.setHours(12, 0, 0, 0);
  next.setDate(next.getDate() + days);
  return toDateKey(next);
}

export function isDueTodayOrEarlier(dueDate: string, today = toDateKey()): boolean {
  return dueDate <= today;
}
