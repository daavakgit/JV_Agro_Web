import { redirect } from 'next/navigation';

export default function LegacyWorkerRedirectPage() {
  redirect('/worker/dashboard');
}
