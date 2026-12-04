export function cn(...classes: (string | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}

export async function copyToClipboard(text: string) {
  await navigator.clipboard.writeText(text);
}
