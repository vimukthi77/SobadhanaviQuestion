"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Brand from "./Brand";
import { IconGrid, IconHistory, IconList, IconLogout, IconMenu, IconSettings, IconUser, IconVideo, IconX } from "./Icons";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: IconGrid },
  { href: "/admin/questions", label: "Questions", icon: IconList },
  { href: "/admin/live", label: "Live monitoring", icon: IconVideo },
  { href: "/admin/history", label: "Results history", icon: IconHistory },
  { href: "/admin/settings", label: "Settings", icon: IconSettings },
];

export default function AdminShell({ username, children }: { username: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <div className="admin">
      <div className="mobile-bar">
        <Brand href="/admin" />
        <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label="Menu">
          {open ? <IconX size={18} /> : <IconMenu size={18} />}
        </button>
      </div>

      <aside className={`sidebar glass ${open ? "open" : ""}`}>
        <Brand href="/admin" />
        <nav className="nav">
          <div className="nav-label">Administration</div>
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
            return (
              <Link key={href} href={href} className={active ? "active" : ""}>
                <Icon size={19} /> {label}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <div className="admin-profile">
            <span className="avatar"><IconUser size={18} /></span>
            <div>
              <strong>{username}</strong>
              <span>Administrator</span>
            </div>
          </div>
          <button className="btn btn-ghost btn-block" onClick={logout}>
            <IconLogout size={18} /> Sign out
          </button>
        </div>
      </aside>

      <main className="admin-main">{children}</main>
    </div>
  );
}
