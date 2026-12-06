export function WorkspaceLoader({
  title = "Loading your study workspace...",
  subtitle = "Syncing your documents, flashcards, and progress",
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <div className="flex min-h-screen flex-1 items-center justify-center bg-background px-6 py-12">
      <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
        <div className="mb-6">
          <div className="mx-auto h-40 w-40">
            <svg
              viewBox="0 0 240 240"
              xmlns="http://www.w3.org/2000/svg"
              className="h-full w-full"
              aria-hidden="true"
            >
              <circle cx="120" cy="120" fill="var(--accent)" r="88" />
              <circle
                className="loader-ring-outer"
                cx="120"
                cy="120"
                fill="none"
                r="76"
                stroke="var(--primary-soft)"
                strokeDasharray="18 14"
                strokeLinecap="round"
                strokeWidth="3"
              />
              <circle
                className="loader-ring-inner"
                cx="120"
                cy="120"
                fill="none"
                r="58"
                stroke="var(--primary)"
                strokeDasharray="90 275"
                strokeLinecap="round"
                strokeWidth="4"
              />
              <circle
                className="loader-dot-1"
                cx="120"
                cy="36"
                fill="var(--primary)"
                r="5"
              />
              <circle
                className="loader-dot-2"
                cx="204"
                cy="120"
                fill="var(--outline-strong)"
                r="4"
              />
              <circle
                className="loader-dot-3"
                cx="36"
                cy="120"
                fill="var(--outline)"
                r="4"
              />
              <g className="loader-book-center">
                <path
                  d="M84 106 C84 100, 102 97, 120 105 C138 97, 156 100, 156 106 L156 138 C156 132, 138 129, 120 137 C102 129, 84 132, 84 138 Z"
                  fill="var(--primary)"
                />
                <path
                  d="M120 105 L120 137"
                  stroke="var(--primary-foreground)"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                />
                <path
                  d="M93 113 C101 111, 109 112, 114 115"
                  fill="none"
                  stroke="var(--primary-soft)"
                  strokeLinecap="round"
                  strokeWidth="2"
                />
                <path
                  d="M93 121 C101 119, 109 120, 114 123"
                  fill="none"
                  stroke="var(--primary-soft)"
                  strokeLinecap="round"
                  strokeWidth="2"
                />
                <path
                  d="M147 113 C139 111, 131 112, 126 115"
                  fill="none"
                  stroke="var(--primary-soft)"
                  strokeLinecap="round"
                  strokeWidth="2"
                />
                <path
                  d="M147 121 C139 119, 131 120, 126 123"
                  fill="none"
                  stroke="var(--primary-soft)"
                  strokeLinecap="round"
                  strokeWidth="2"
                />
              </g>
            </svg>
          </div>
        </div>

        <h1 className="mb-2 font-heading text-2xl font-extrabold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="mb-8 text-base text-muted-foreground">{subtitle}</p>

        <div
          aria-label="Loading workspace"
          aria-valuetext="Loading"
          role="progressbar"
          className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-secondary"
        >
          <div className="animate-indeterminate h-full w-full rounded-full bg-primary" />
        </div>
      </div>
    </div>
  );
}
