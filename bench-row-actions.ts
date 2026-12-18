/**
 * Places a row's hover actions just left of its trailing icons without moving them.
 * Sets `--bench-trail` (row edge to the icons) and `--bench-actions` (actions width)
 * on the row; the actions use the first, and the title reserves the second on hover.
 * The row must always render one `[data-row-trail]` and one `[data-row-actions]`.
 */
export function benchRowActions(row: HTMLElement) {
  const trail = row.querySelector<HTMLElement>('[data-row-trail]');
  const actions = row.querySelector<HTMLElement>('[data-row-actions]');
  const measure = () => {
    const offset = trail ? row.getBoundingClientRect().right - trail.getBoundingClientRect().left : 0;
    row.style.setProperty('--bench-trail', `${Math.max(0, offset)}px`);
    row.style.setProperty('--bench-actions', `${actions?.offsetWidth ?? 0}px`);
  };
  const observer = new ResizeObserver(measure);
  for (const part of [row, trail, actions]) if (part) observer.observe(part);
  return { destroy: () => observer.disconnect() };
}
