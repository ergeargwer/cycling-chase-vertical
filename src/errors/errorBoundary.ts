export interface ErrorBoundaryHost {
  overlay: HTMLElement | null;
  message: HTMLElement | null;
}

export function describeUnknownError(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'string' && err.trim()) return err;
  return '發生未預期錯誤';
}

export function showFatalError(host: ErrorBoundaryHost, err: unknown): void {
  const text = describeUnknownError(err);
  if (host.message) host.message.textContent = `${text}。可重新整理頁面後再試；騎乘資料若已寫入 localStorage 仍會保留。`;
  if (host.overlay) host.overlay.hidden = false;
}

export function queryErrorBoundary(doc: Document = document): ErrorBoundaryHost {
  return {
    overlay: doc.querySelector<HTMLElement>('#error-overlay'),
    message: doc.querySelector<HTMLElement>('#error-message'),
  };
}

export function installErrorBoundary(win: Window = window, doc: Document = document): void {
  const host = queryErrorBoundary(doc);
  win.addEventListener('error', (ev) => {
    showFatalError(host, ev.error ?? ev.message);
  });
  win.addEventListener('unhandledrejection', (ev) => {
    showFatalError(host, ev.reason);
  });
  doc.querySelector('#error-reload')?.addEventListener('click', () => {
    win.location.reload();
  });
}

export async function runWithErrorBoundary(task: () => Promise<void>, doc: Document = document): Promise<void> {
  try {
    await task();
  } catch (err) {
    showFatalError(queryErrorBoundary(doc), err);
  }
}
