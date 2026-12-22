/** A forma orgânica das peças do manual: borda ondulada sobre o vermelho. */
export function Onda({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 60" preserveAspectRatio="none" fill="currentColor" aria-hidden className={className}>
      <path d="M0 0C70 0 120 12 190 34C270 60 330 58 400 40V60H0Z" />
    </svg>
  );
}
