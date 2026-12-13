import { PublicShell } from "@/components/public-shell";

export default function ApplyLayout({ children }: { children: React.ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
