import { Demo } from "@/components/Demo";

/** Try every screen with made-up people. Add ?today=2027-05-14 to jump to graduation day. */
export default async function Page({ searchParams }: { searchParams: Promise<{ today?: string }> }) {
  const { today } = await searchParams;
  return <Demo today={/^\d{4}-\d{2}-\d{2}$/.test(today ?? "") ? today : undefined} />;
}
