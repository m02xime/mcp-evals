// USD per million tokens, Anthropic first-party API (checked 2026-12). Cache writes at the 5-minute rate.
// Unknown models report cost as null rather than a guess.
export interface Tarif { input: number; output: number; cacheRead: number; cacheWrite: number }

export const TARIFS: Record<string, Tarif> = {
  "claude-fable-5-2": { input: 8, output: 40, cacheRead: 0.2, cacheWrite: 10 },
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
};

export interface Usage { input: number; output: number; cacheRead: number; cacheWrite: number }
export const emptyUsage = (): Usage => ({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
export const addUsage = (a: Usage, b: Usage): Usage => ({
  input: a.input + b.input, output: a.output + b.output, cacheRead: a.cacheRead + b.cacheRead, cacheWrite: a.cacheWrite + b.cacheWrite,
});

export function cost(model: string, u: Usage): number | null {
  const t = TARIFS[model];
  if (!t) return null;
  return (u.input * t.input + u.output * t.output + u.cacheRead * t.cacheRead + u.cacheWrite * t.cacheWrite) / 1e6;
}
