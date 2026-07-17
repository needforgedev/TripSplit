import { Compass } from 'lucide-react';
import { EmptyState } from '../components/ui';

export default function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      body="That page doesn't exist — head back to your dashboard."
      action={{ to: '/dashboard', label: 'Go to dashboard' }}
    />
  );
}
