export type GithubPatchFile = { filename: string; patch?: string };

export type GithubPatchFinding = {
  path: string;
  line: number;
  message: string;
};

export function githubPatchFindings(files: GithubPatchFile[]) {
  const findings: GithubPatchFinding[] = [];
  for (const file of files) {
    if (!/\.[cm]?[jt]sx?$/i.test(file.filename) || typeof file.patch !== 'string') continue;
    let newLine = 0;
    let inHunk = false;
    for (const patchLine of file.patch.split('\n')) {
      const hunk = patchLine.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (hunk) {
        newLine = Number(hunk[1]);
        inHunk = true;
        continue;
      }
      if (!inHunk || patchLine.startsWith('\\') || patchLine.startsWith('-')) continue;
      if (patchLine.startsWith('+')) {
        const name = patchLine.slice(1)
          .match(/^\s*(?:export\s+)?(?:declare\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)/)?.[1];
        if (name && /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/.test(name)) {
          findings.push({
            path: file.filename,
            line: newLine,
            message: `Variable \`${name}\` uses snake_case.`,
          });
        }
      }
      newLine += 1;
    }
  }
  return findings;
}

export function githubPatchHasFinding(
  files: GithubPatchFile[],
  finding: GithubPatchFinding,
) {
  return githubPatchFindings(files).some((candidate) =>
    candidate.path === finding.path
    && candidate.line === finding.line
    && candidate.message === finding.message,
  );
}
