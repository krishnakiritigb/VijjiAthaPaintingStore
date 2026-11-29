import type { Metadata } from 'next';
import { RequestForm } from '@/components/RequestForm';
import { config } from '@/lib/config';

export const metadata: Metadata = {
  title: 'Custom work',
  description: 'Ask for a commissioned painting, a painting from your photo, or a different size or finish.',
};

export default function CustomPage() {
  return (
    <div className="page page--narrow">
      <h1 className="page-title">Custom work</h1>
      <p className="lede">
        Tell us what you want painted, or which painting you want in a different size or finish. Attach a reference image if you have one. We reply with a price and timeline before anything is made.
      </p>
      <RequestForm contactEmail={config.contactEmail} />
    </div>
  );
}
