import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { fixturePulls, getPull } from '../data';
import PullDetail from './pull-detail';

export function generateStaticParams() {
  return fixturePulls.map((pull) => ({ number: String(pull.number) }));
}

export async function generateMetadata({ params }: { params: Promise<{ number: string }> }): Promise<Metadata> {
  const pull = getPull(Number((await params).number));
  if (!pull) return {};
  return {
    title: pull.title + ' · Pull Request #' + pull.number + ' · Civium Demo',
    description: pull.summary,
    openGraph: { title: pull.title, description: pull.summary, images: [] },
    twitter: { title: pull.title, description: pull.summary, images: [] },
  };
}

export default async function PullDetailPage({ params }: { params: Promise<{ number: string }> }) {
  const pull = getPull(Number((await params).number));
  if (!pull) notFound();
  return <PullDetail pull={pull} />;
}
