export function formatDate(value: string, locale: string): string {
  return new Date(value).toLocaleDateString(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
}

export function formatTime(value: string, locale: string): string {
  return new Date(value).toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}
