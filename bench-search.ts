type Field = string | null | undefined;

export function repositoryLabel(repository: Field, path?: Field) {
  return repository || path?.split(/[\\/]/).filter(Boolean).pop()?.replace(/\.git$/i, '') || '';
}

export function matchWorkspace(query: string, repository: Field, fields: Field[]) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  const repo = repository?.toLowerCase() ?? '';
  const metadata = fields.map(field => field?.toLowerCase() ?? '');
  let repositoryMatch = false;
  for (const term of terms) {
    if (repo.includes(term)) repositoryMatch = true;
    else if (!metadata.some(field => field.includes(term))) return undefined;
  }
  return repositoryMatch ? 'repository' : 'workspace';
}
