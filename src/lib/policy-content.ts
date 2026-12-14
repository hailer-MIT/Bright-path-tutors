/** True while a draft still contains bracketed business terms such as [AMOUNT] or [X%]. */
export function containsPolicyPlaceholders(value: string): boolean {
  return /\[[^\]]+\]/.test(value);
}
