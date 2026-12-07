import { Gate } from "@/components/Gate";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  return <Gate token={(await params).token} />;
}
