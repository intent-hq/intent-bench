import { expect, it } from 'vitest';
import { matchWorkspace, repositoryLabel } from './bench-search';

it('finds repositories independently of titles and combines metadata', () => {
  const search = (query: string) => matchWorkspace(query, 'Intent-HQ/intent-bench', ['Cleanup', 'Comfy']);
  expect(search('BENCH')).toBe('repository');
  expect(search('intent-hq/intent-bench')).toBe('repository');
  expect(search('intent bench cleanup')).toBe('repository');
  expect(search('comfy cleanup')).toBe('workspace');
  expect(search('bench missing')).toBeUndefined();
  expect(matchWorkspace('cleanup', undefined, ['Cleanup'])).toBe('workspace');
});

it('falls back to just the repository folder name', () => {
  expect(repositoryLabel('', '/home/dev/project.git/')).toBe('project');
  expect(repositoryLabel('', 'C:\\src\\project')).toBe('project');
  expect(repositoryLabel('org/repo', '/src/project')).toBe('org/repo');
});
