/** The query of a page, as it was in its address. */
export function queryOf(asked: Record<string, string | string[] | undefined>): URLSearchParams {
  return new URLSearchParams(
    Object.entries(asked).flatMap(([name, values]) => [values ?? []].flat().map((value) => [name, value] as [string, string])),
  );
}
