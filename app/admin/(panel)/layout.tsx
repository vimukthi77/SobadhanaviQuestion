import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import AdminShell from "@/components/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) redirect("/admin/login");
  return <AdminShell username={process.env.ADMIN_USERNAME || "admin"}>{children}</AdminShell>;
}
