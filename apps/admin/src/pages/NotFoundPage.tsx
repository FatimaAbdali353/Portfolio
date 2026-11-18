import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <section className="mx-auto max-w-xl space-y-3 py-16 text-center">
      <h1 className="font-display text-3xl font-bold">Page not found</h1>
      <p className="text-muted">There is nothing at this address.</p>
      <Link to="/" className="underline">
        Back to the dashboard
      </Link>
    </section>
  );
}
