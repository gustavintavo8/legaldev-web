// print.test.ts reads the style sheets from disk (under Vitest a CSS import
// comes back empty, even with ?raw). The project has no @types/node, so this
// declares the one function it uses.
declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string;
}
