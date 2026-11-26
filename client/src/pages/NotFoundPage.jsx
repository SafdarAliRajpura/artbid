import { Link } from 'react-router';
import { paths } from '@/routes/paths';
import { Button } from '@/components/ui';

export default function NotFoundPage() {
  return (
    <section className="py-20 text-center motion-safe:animate-fade-up">
      <p className="gilded font-display text-display-xl italic">404</p>
      <h1 className="mt-4 text-display-md">This canvas is blank</h1>
      <p className="mt-3 text-fg-muted">The page you're looking for doesn't exist or has been moved.</p>
      <Button as={Link} to={paths.home} variant="outline" className="mt-8">
        Back to the gallery
      </Button>
    </section>
  );
}
