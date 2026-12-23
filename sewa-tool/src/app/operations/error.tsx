"use client";

export default function OperationsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="operations-page">
      <section className="ops-section">
        <div className="ops-section-heading">
          <div>
            <h3>Operations data is unavailable</h3>
            <p>The app did not use a silent fallback or show stale data as a successful result.</p>
          </div>
        </div>
        <p className="form-error" role="alert">{error.message}</p>
        <div className="form-actions">
          <button type="button" className="button compact" onClick={reset}>Try again</button>
        </div>
      </section>
    </main>
  );
}
