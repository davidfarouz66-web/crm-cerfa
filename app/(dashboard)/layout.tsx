import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import Sidebar from "@/components/layout/Sidebar";
import MobileNav from "@/components/layout/MobileNav";
import KeepAlive from "@/components/KeepAlive";
import ViewAsBanner from "@/components/ViewAsBanner";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  return (
    <div className="crm-shell flex min-h-screen flex-col">
      <div className="sticky top-0 z-40">
        <ViewAsBanner />
        <MobileNav />
      </div>
      <div className="flex flex-1">
        <Sidebar />
        <main className="min-w-0 flex-1 md:ml-64 pb-28 md:pb-0">
          {children}
        </main>
      </div>
      <KeepAlive />
    </div>
  );
}
