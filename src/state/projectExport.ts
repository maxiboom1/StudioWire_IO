import type { ProjectRoot } from '../domain/types';

export function serializeProjectJson(project: ProjectRoot): string {
  return JSON.stringify(project, null, 2);
}

export function downloadProjectJson(project: ProjectRoot): void {
  downloadRawProjectJson(serializeProjectJson(project), 'project.studiowire.json');
}

export function downloadRawProjectJson(raw: string, fileName: string): void {
  const blob = new Blob([raw], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
