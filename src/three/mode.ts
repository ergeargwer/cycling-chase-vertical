export type RenderMode = '2d' | '3d';

/** 預設 2D。`?mode=3d` 進入 three.js 後追模式。 */
export function resolveRenderMode(search: string): RenderMode {
  const raw = search.startsWith('?') ? search.slice(1) : search;
  const params = new URLSearchParams(raw);
  const mode = (params.get('mode') ?? '').trim().toLowerCase();
  return mode === '3d' ? '3d' : '2d';
}

export function modeToggleHref(current: RenderMode, pathname = '/', search = ''): string {
  const raw = search.startsWith('?') ? search.slice(1) : search;
  const params = new URLSearchParams(raw);
  if (current === '3d') params.delete('mode');
  else params.set('mode', '3d');
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function modeToggleLabel(current: RenderMode): string {
  return current === '3d' ? '2D 模式' : '3D 模式';
}
