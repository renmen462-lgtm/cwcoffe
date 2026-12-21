export function resolveStaffLoginEmail(identifier: string): string {
  const clean = identifier.trim().toLowerCase();
  if (!clean) return '';
  if (clean.includes('@')) return clean;
  const localPart = clean.replace(/[^a-z0-9._-]/g, '');
  return localPart ? `${localPart}@cwcoffee.id` : '';
}

export function formatShortUsername(email: string): string {
  if (!email) return '';
  return email.endsWith('@cwcoffee.id')
    ? email.slice(0, -'@cwcoffee.id'.length)
    : email;
}
