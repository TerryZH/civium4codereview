import type { FixturePull } from '@/app/pulls/data';
import { scanSnakeCaseVariables } from './snake-case.ts';

export function findFixtureViolations(pull: FixturePull) {
  const firstLine = pull.code[0]?.line ?? 1;
  const source = `${'\n'.repeat(firstLine - 1)}${pull.code.map((line) => line.text).join('\n')}`;
  const changedLines = new Set(
    pull.code.filter((line) => line.kind === 'add').map((line) => line.line),
  );

  return scanSnakeCaseVariables(source, changedLines, pull.file).map((finding) => ({
    ...finding,
    path: pull.file,
  }));
}
