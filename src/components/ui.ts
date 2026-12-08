/** Shared Tailwind classes for forms, so admin and public forms look the same. */
export const ui = {
  label: 'flex flex-col gap-1 text-sm font-medium',
  input:
    'rounded-xl border border-peach-soft bg-surface px-3 py-2 text-base font-normal text-ink focus:border-peach-ink focus:outline-none',
  button:
    'inline-flex w-fit items-center justify-center rounded-full bg-peach px-6 py-2.5 font-display font-medium text-ink transition-colors hover:bg-peach-soft disabled:opacity-60',
  buttonGhost:
    'inline-flex w-fit items-center justify-center rounded-full border border-peach-soft px-5 py-2 font-display text-sm text-ink transition-colors hover:bg-page/60 disabled:opacity-60',
  error: 'rounded-xl bg-red-50 px-4 py-2 text-sm text-red-800',
  success: 'rounded-xl bg-green-50 px-4 py-2 text-sm text-green-800',
  card: 'rounded-2xl border border-peach-soft/70 p-5',
} as const;
