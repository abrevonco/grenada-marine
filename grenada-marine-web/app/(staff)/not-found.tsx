import Link from "next/link";

/** Shown inside the staff shell for any /staff page that doesn't exist. */
export default function StaffNotFound() {
  return (
    <div className="mx-auto max-w-xl py-16">
      <p className="type-eyebrow text-brass-ink">Page not found</p>
      <h1 className="type-h2 mt-3">There&apos;s nothing here.</h1>
      <p className="mt-4 text-muted">That page doesn&apos;t exist or has moved.</p>
      <div className="mt-8">
        <Link href="/staff/assistant" className="btn btn-primary">
          Back to the assistant
        </Link>
      </div>
    </div>
  );
}
