import { Suspense } from 'react';
import WidgetsWorkspace from '@/components/WidgetsWorkspace';

export default function WidgetsPage() {
  return (
    <Suspense fallback={null}>
      <WidgetsWorkspace />
    </Suspense>
  );
}
