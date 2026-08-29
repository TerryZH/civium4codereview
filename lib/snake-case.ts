import { parse } from '@babel/parser';

export type SnakeCaseVariable = { name: string; line: number };

type AstNode = {
  type: string;
  id?: AstNode & { name?: string };
  loc?: { start: { line: number } } | null;
  [key: string]: unknown;
};

export function scanSnakeCaseVariables(
  source: string,
  changedLines: ReadonlySet<number>,
  fileName = 'source.ts',
) {
  const ast = parse(source, {
    sourceType: 'unambiguous',
    plugins: [
      ...(fileName.endsWith('.ts') || fileName.endsWith('.tsx') ? ['typescript' as const] : []),
      ...(fileName.endsWith('x') ? ['jsx' as const] : []),
    ],
  }) as unknown as AstNode;
  const findings: SnakeCaseVariable[] = [];

  function visit(node: AstNode) {
    if (
      node.type === 'VariableDeclarator' &&
      node.id?.type === 'Identifier' &&
      node.id.name?.includes('_') &&
      node.id.loc &&
      changedLines.has(node.id.loc.start.line)
    ) {
      findings.push({ name: node.id.name, line: node.id.loc.start.line });
    }

    for (const value of Object.values(node)) {
      if (Array.isArray(value)) {
        for (const child of value) {
          if (child && typeof child === 'object' && 'type' in child) visit(child as AstNode);
        }
      } else if (value && typeof value === 'object' && 'type' in value) {
        visit(value as AstNode);
      }
    }
  }

  visit(ast);
  return findings;
}
