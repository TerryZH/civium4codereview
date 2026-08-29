import assert from 'node:assert/strict';
import test from 'node:test';
import { detailStateFrom, visibleFindingsForPath } from '../lib/finding-view.ts';

test('detail state maps persisted review states', () => {
  const findings = [{ id: 'a', path: 'demo.ts', line: 1, message: 'finding', status: 'pending' }];
  assert.deepEqual(detailStateFrom('idle', findings), { kind: 'idle', findings: [] });
  assert.deepEqual(detailStateFrom('running', findings), { kind: 'reviewing', findings: [] });
  assert.deepEqual(detailStateFrom('failed', findings), { kind: 'failed', findings: [] });
  assert.deepEqual(detailStateFrom('complete', findings), { kind: 'ready', findings });
});

test('detail findings match the current path and hide dismissed records', () => {
  const findings = [
    { id: 'b', path: 'src/demo.ts', line: 9, message: 'second', status: 'pending' },
    { id: 'x', path: 'src/other.ts', line: 1, message: 'other', status: 'pending' },
    { id: 'a', path: 'src/demo.ts', line: 8, message: 'first', status: 'pending' },
    { id: 'd', path: 'src/demo.ts', line: 7, message: 'hidden', status: 'dismissed' },
  ];
  assert.deepEqual(
    visibleFindingsForPath(findings, 'src/demo.ts').map((finding) => finding.id),
    ['a', 'b'],
  );
});
