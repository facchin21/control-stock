export function Marca({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" className="fill-accent" />
      <path className="fill-on-accent" d="M8.6 7.2h15.1v4.2H13V14.4h7.4v4.2H13v6.2H8.6V7.2z" />
    </svg>
  );
}
