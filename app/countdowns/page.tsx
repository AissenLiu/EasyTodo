import { redirect } from 'next/navigation';

export default function CountdownsRedirectPage() {
  redirect('/widgets?tab=countdowns');
}
