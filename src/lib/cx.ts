/** Joins truthy class names. Keeps JSX readable without pulling in a dependency. */
export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}
