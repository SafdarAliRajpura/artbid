import { Spinner } from './Spinner';

export function PageLoader({ label = 'Loading' }) {
  return (
    <div className="grid min-h-[40vh] place-items-center">
      <Spinner size="lg" label={label} className="text-accent" />
    </div>
  );
}
