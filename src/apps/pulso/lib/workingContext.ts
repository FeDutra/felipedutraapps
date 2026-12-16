export function workingContextText(value: unknown, maxLength = 6000): string {
  if (value == null) return '';
  let text: string;
  if (typeof value === 'string') text = value;
  else {
    try {
      const encoded = JSON.stringify(value);
      text = encoded === undefined ? String(value) : encoded;
    } catch {
      text = String(value);
    }
  }
  return text.slice(0, maxLength);
}
