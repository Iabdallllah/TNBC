export function IntegrityMismatch({ detail }: { detail?: string }) {
  return (
    <section className="my-6" aria-labelledby="integrity-title">
      <div className="callout callout--error">
        <h2 id="integrity-title" className="m-0 text-lg font-semibold">
          INTEGRITY MISMATCH
        </h2>
        <p className="mt-2">
          INTEGRITY MISMATCH — do not cite this page. The displayed data could not
          be verified against the sealed manifest. Contact the maintainer.
        </p>
        {detail ? <p className="mono mt-2 text-xs">{detail}</p> : null}
        <p className="mt-2 text-sm">
          <a
            href="https://github.com/Iabdallllah/TNBC/issues"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open a support issue
          </a>
        </p>
      </div>
    </section>
  );
}
