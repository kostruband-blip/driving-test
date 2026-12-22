/** Ukrainian and Russian share the one / few / many plural categories. */
export function pluralForm(locale: "uk" | "ru", count: number, one: string, few: string, many: string): string {
  const category = new Intl.PluralRules(locale).select(count);
  return category === "one" ? one : category === "few" ? few : many;
}
