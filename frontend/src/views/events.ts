// Events and error reporting shared by the views.

/** Ask the panel to reload its data after a change. */
export const changed = (el: HTMLElement): void => {
  el.dispatchEvent(new CustomEvent("cb-changed", { bubbles: true, composed: true }));
};

/** Show a backend error. Kept minimal on purpose: errors are rare here. */
export const showError = (err: unknown): void => {
  alert((err as { message?: string }).message ?? String(err));
};
