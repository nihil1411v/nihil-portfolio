const CURRENT_YEAR = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="border-t border-border px-6 py-12" role="contentinfo">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
        <span className="text-sm font-medium text-foreground">Nihil P</span>
        <span className="text-xs text-muted-foreground">
          © {CURRENT_YEAR} All rights reserved.
        </span>
      </div>
    </footer>
  );
}
