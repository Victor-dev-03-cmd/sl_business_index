"use client";

import React, { useState, useEffect, startTransition, Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Users,
  BarChart3,
  Settings,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Tags,
  ClipboardList,
  ShieldAlert,
  Star,
  CreditCard,
  Home,
  Menu,
  X,
  QrCode,
  Link as LinkIcon,
  Quote,
  Newspaper,
} from "lucide-react";
import AuthButton from "@/app/components/AuthButton";
import NotificationBell from "@/app/components/NotificationBell";
import LiveCounter from "@/app/components/LiveCounter";
import { useUser } from "@/lib/hooks/useUser";

const adminMenuItems = [
  { name: "Home", href: "/", icon: Home },
  { name: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { name: "Businesses", href: "/admin/businesses", icon: Building2 },
  { name: "QR Generator", href: "/admin/qr-generator", icon: QrCode },
  { name: "Link QR", href: "/admin/link-qr", icon: LinkIcon },
  { name: "Requests", href: "/admin/requests", icon: ClipboardList },
  { name: "Verifications", href: "/admin/verifications", icon: ShieldCheck },
  { name: "Featured", href: "/admin/featured", icon: Star },
  { name: "Business News", href: "/admin/business-news", icon: Newspaper },
  { name: "Audience Network", href: "/admin/audience-network", icon: Users },
  { name: "Billing", href: "/admin/billing", icon: CreditCard },
  { name: "Categories", href: "/admin/categories", icon: Tags },
  { name: "Users", href: "/admin/users", icon: Users },
  { name: "Moderation", href: "/admin/moderation", icon: ShieldAlert },
  { name: "Review Approvals", href: "/admin/review-queue", icon: Star },
  { name: "Testimonials", href: "/admin/testimonials", icon: Quote },
  { name: "Analytics", href: "/admin/analytics", icon: BarChart3 },
  { name: "Site Settings", href: "/admin/settings", icon: Settings },
];

const adminSections = [
 {label:"Workspace",items:["Home","Dashboard","Analytics"]},
 {label:"Directory operations",items:["Businesses","Requests","Verifications","Categories","Featured","QR Generator","Link QR"]},
 {label:"Community & growth",items:["Users","Audience Network","Business News","Review Approvals","Moderation","Testimonials"]},
 {label:"Administration",items:["Billing","Site Settings"]},
];
const mobileQuickNav = [
  { name: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { name: "Businesses", href: "/admin/businesses", icon: Building2 },
  { name: "Requests", href: "/admin/requests", icon: ClipboardList },
  { name: "Settings", href: "/admin/settings", icon: Settings },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [search,setSearch]=useState("");
  const [searchOpen,setSearchOpen]=useState(false);
  const { data: user, isLoading } = useUser();
  // Menu visibility is a convenience, not authorization: the newsroom's
  // server page and database RLS independently verify the protected admin role.
  // Do not hide the link simply because the general profile query is stale.
  const officialEditor = user?.role === "admin" || user?.role === "ceo";
  const visibleMenuItems = adminMenuItems.filter(item => !["/admin/business-news","/admin/audience-network"].includes(item.href) || officialEditor);


  useEffect(() => {
    startTransition(() => {
      setMobileDrawerOpen(false);
      setSearchOpen(false);
      setSearch("");
    });
  }, [pathname]);

  const groupedMenuItems=adminSections.flatMap(section=>visibleMenuItems.filter(item=>section.items.includes(item.name)).sort((a,b)=>section.items.indexOf(a.name)-section.items.indexOf(b.name)).map((item,index)=>({...item,section:index===0?section.label:null})));
  const activeItem=(href:string)=>href==="/"?pathname==="/":pathname===href||Boolean(pathname?.startsWith(href+"/"));
  const searchResults=visibleMenuItems.filter(item=>item.name.toLowerCase().includes(search.trim().toLowerCase())).slice(0,8);
  const currentPage=visibleMenuItems.find(item=>activeItem(item.href))?.name??"Admin workspace";
  if (isLoading) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-white">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-dark border-t-transparent" />
      </div>
    );
  }

  return (
    <div data-admin-portal="professional" className="flex h-[100dvh] bg-[#fafafa] text-[#202024] overflow-hidden">
      {/* ── Desktop Sidebar (hidden on mobile, visible md+) ───────────────── */}
      <aside
        className={`${
          sidebarOpen ? "w-[226px]" : "w-[70px]"
        } fixed inset-y-0 left-0 z-50 bg-[#fcfcfd] border-r border-[#ededf1] transition-[width] duration-150 motion-reduce:transition-none hidden lg:flex flex-col`}
      >
        <div className={"flex items-center h-16 shrink-0 border-b border-[#ededf1] "+(sidebarOpen?"px-4":"justify-center")}>
          <div className={"h-9 w-9 shrink-0 "+(sidebarOpen?"mr-3":"")}>
            <img src="/slbi-mark.svg" alt="SL Business Index" className="h-9 w-9 object-contain" />
          </div>
          {sidebarOpen && (
            <div className="flex flex-col">
              <span className="font-semibold text-[#202024] text-xs tracking-tight">
                SL Business Index
              </span>
              <span className="text-[10px] font-medium text-[#777780] tracking-widest uppercase">
                Admin portal
              </span>
            </div>
          )}
        </div>

        <nav aria-label="Admin workspace navigation" className="min-h-0 flex-1 px-2 py-3 space-y-1 overflow-y-auto">
          {groupedMenuItems.map((item) => {
            const isActive = activeItem(item.href);
            const Icon = item.icon;
            return (
              <Fragment key={item.name}>
                {item.section&&<div className={sidebarOpen?"px-2 pt-3 pb-1 text-[10px] font-medium uppercase tracking-[.11em] text-[#85858c]":"mx-2 my-2 border-t border-[#ededf1]"}>{sidebarOpen?item.section:null}</div>}
              <Link
                aria-current={isActive?"page":undefined} title={item.name}
                key={item.name}
                href={item.href} prefetch={false}
                className={`flex min-h-9 items-center px-2.5 py-2 rounded-lg transition-colors duration-150 group relative ${
                  isActive
                    ? "bg-[#fff0e5] text-[#a94c00]"
                    : "text-[#67676f] hover:bg-[#f2f2f5] hover:text-[#202024]"
                }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                    isActive
                      ? "text-[#b65b08]"
                      : "text-[#85858c] group-hover:text-[#a94c00]"
                  }`}
                  strokeWidth={isActive ? 2 : 1.5}
                />
                {sidebarOpen && (
                  <span
                    className={`ml-2.5 text-[12px] font-medium tracking-tight ${
                      isActive
                        ? "text-[#a94c00]"
                        : "text-[#67676f] group-hover:text-[#202024]"
                    }`}
                  >
                    {item.name}
                  </span>
                )}
                {isActive && !sidebarOpen && (
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-[#ff7900] rounded-l-full" />
                )}
              </Link>
              </Fragment>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-[#ededf1] p-2">
          <Link href="/" prefetch={false} title="Visit public directory" className={"flex min-h-10 items-center rounded-lg px-2 text-xs font-medium text-[#67676f] hover:bg-[#f2f2f5] "+(sidebarOpen?"gap-2":"justify-center")}><Home size={17} strokeWidth={1.7}/>{sidebarOpen&&"Visit public directory"}</Link>
        </div>
      </aside>

      {/* ── Mobile Slide-in Drawer (lg:hidden) ───────────────────────────── */}
      {mobileDrawerOpen&&<div className="lg:hidden">
        {/* Backdrop */}
        {mobileDrawerOpen && (
          <div
            className="fixed inset-0 bg-black/40 z-[60]"
            onClick={() => setMobileDrawerOpen(false)}
          />
        )}

        {/* Drawer Panel */}
        <div
          className="fixed top-0 left-0 h-full w-[min(300px,88vw)] bg-white z-[70] shadow-2xl flex flex-col" role="dialog" aria-label="Admin navigation"
        >
          {/* Drawer Header */}
          <div className="flex items-center h-16 px-4 border-b border-gray-200 shrink-0">
            <div className="h-9 w-9 shrink-0">
              <img src="/slbi-mark.svg" alt="SL Business Index" className="h-9 w-9 object-contain" />
            </div>
            <div className="flex flex-col ml-3 flex-1 min-w-0">
              <span className="font-bold text-gray-900 text-sm tracking-tight uppercase">
                SL Business
              </span>
              <span className="text-[10px] font-bold text-gray-400 tracking-widest uppercase">
                Admin portal
              </span>
            </div>
            <button
              onClick={() => setMobileDrawerOpen(false)} aria-label="Close navigation"
              className="p-2 rounded-full hover:bg-gray-100 transition-colors text-gray-500 shrink-0 ml-2"
            >
              <X className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </div>

          {/* Drawer Nav */}
          <nav aria-label="Admin mobile navigation" className="min-h-0 flex-1 px-3 py-3 space-y-1 overflow-y-auto">
            {groupedMenuItems.map((item) => {
              const isActive = activeItem(item.href);
              const Icon = item.icon;
              return (
                <Fragment key={item.name}>
                {item.section&&<div className="px-2 pt-3 pb-1 text-[10px] font-medium uppercase tracking-[.11em] text-[#85858c]">{item.section}</div>}
                <Link
                  aria-current={isActive?"page":undefined}
                  key={item.name}
                  href={item.href} prefetch={false}
                  className={`flex min-h-9 items-center px-2.5 py-2 rounded-lg transition-colors duration-150 group relative ${
                    isActive
                      ? "bg-[#fff0e5] text-[#a94c00]"
                      : "text-[#67676f] hover:bg-[#f2f2f5] hover:text-[#202024]"
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                      isActive
                        ? "text-[#b65b08]"
                        : "text-[#85858c] group-hover:text-[#a94c00]"
                    }`}
                    strokeWidth={isActive ? 2 : 1.5}
                  />
                  <span
                    className={`ml-2.5 text-[12px] font-medium tracking-tight ${
                      isActive
                        ? "text-[#a94c00]"
                        : "text-[#67676f] group-hover:text-[#202024]"
                    }`}
                  >
                    {item.name}
                  </span>
                </Link>
                </Fragment>
              );
            })}
          </nav>

          {/* Drawer Bottom – user info */}
          <div className="p-4 border-t border-gray-100 shrink-0">
            {user && (
              <div className="flex items-center gap-3 px-2 py-2">
                <div className="h-8 w-8 rounded-full bg-[#fff0e5] flex items-center justify-center shrink-0">
                  <span className="text-xs font-bold text-[#a94c00]">
                    {user.email?.charAt(0).toUpperCase() || "A"}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900 truncate">
                    {user.email || "Admin"}
                  </p>
                  <span className="inline-block text-[10px] font-bold tracking-widest uppercase text-brand-dark bg-brand-dark/10 px-2 py-0.5 rounded-full mt-0.5">
                    Admin
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>}

      {/* ── Main Content Area ─────────────────────────────────────────────── */}
      <div
        className={`flex-1 flex flex-col ${
          sidebarOpen ? "lg:ml-[226px]" : "lg:ml-[70px]"
        } transition-[margin] duration-150 motion-reduce:transition-none min-w-0 min-h-0`}
      >
        {/* ── Topbar ── */}
        <header className="h-16 shrink-0 bg-white border-b border-[#ededf1] sticky top-0 z-40">
          <div className="h-full px-3 lg:px-5 flex items-center gap-2">
            {/* Mobile: hamburger button */}
            <button
              onClick={() => setMobileDrawerOpen(true)} aria-label="Open navigation" aria-expanded={mobileDrawerOpen}
              className="lg:hidden p-2 rounded-xl bg-gray-50 text-gray-400 hover:text-[#a94c00] hover:bg-[#fff0e5] transition-all border border-transparent hover:border-[#f4dfcc] mr-2 shrink-0"
              title="Open Menu"
            >
              <Menu className="h-5 w-5" strokeWidth={1.5} />
            </button>

            {/* Desktop: sidebar collapse toggle */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="hidden lg:flex items-center justify-center p-2.5 rounded-xl bg-gray-50 text-gray-400 hover:text-brand-dark hover:bg-brand-blue/5 transition-all border border-transparent hover:border-brand-blue/10 mr-4 shrink-0"
              title={sidebarOpen ? "Collapse Sidebar" : "Expand Sidebar"}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-5 w-5" strokeWidth={1.5} />
              ) : (
                <PanelLeftOpen className="h-5 w-5" strokeWidth={1.5} />
              )}
            </button>

            {/* Mobile: centered "Admin" title */}
            <div className="flex-1 flex justify-center lg:hidden overflow-hidden">
              <span className="font-bold text-gray-900 text-xs sm:text-sm tracking-tight uppercase truncate px-1">
                {currentPage}
              </span>
            </div>

            {/* Desktop: centered search bar */}
            <div className="min-w-0 flex-1 hidden lg:flex items-center justify-center gap-3">
              <nav aria-label="Admin primary navigation" className="hidden 2xl:flex shrink-0 items-center gap-1">
              {visibleMenuItems.filter(item=>["Dashboard","Businesses","Verifications"].includes(item.name)).map(item=><Link key={item.href} href={item.href} prefetch={false} aria-current={activeItem(item.href)?"page":undefined} className={"inline-flex min-h-9 items-center gap-2 rounded-xl px-3 text-xs font-medium "+(activeItem(item.href)?"bg-[#fff0e5] text-[#a94c00]":"text-[#67676f] hover:bg-[#f7f7f9]")}><item.icon size={16} strokeWidth={1.7}/>{item.name==="Dashboard"?"Overview":item.name}</Link>)}
              </nav>
              <div className="relative min-w-0 w-full max-w-[260px]" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setSearchOpen(false);}}>
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#777780]" />
                <input aria-label="Find an admin page" type="search" value={search} onFocus={()=>setSearchOpen(true)} onChange={e=>{setSearch(e.target.value);setSearchOpen(true);}} onKeyDown={e=>{if(e.key==="Escape")setSearchOpen(false);}} placeholder="Find a workspace…" className="w-full min-h-10 rounded-xl border border-[#e9e9ee] bg-white pl-9 pr-3 text-xs outline-none focus:border-[#ff7900]"/>
                {searchOpen&&search.trim()&&<div className="absolute top-full z-50 mt-2 w-full rounded-xl border border-[#e9e9ee] bg-white p-1.5 shadow-lg">{searchResults.length?searchResults.map(item=><Link key={item.href} href={item.href} prefetch={false} onClick={()=>{setSearchOpen(false);setSearch("");}} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs hover:bg-[#fff0e5]"><item.icon size={15}/>{item.name}</Link>):<p className="p-3 text-xs text-[#777780]">No matching workspace.</p>}</div>}
              </div>
            </div>

            {/* Right-side actions */}
            <div className="flex items-center gap-2 ml-1 lg:gap-3 shrink-0">
              <div className="hidden sm:block">
                <LiveCounter />
              </div>
              <NotificationBell />
              <div className="h-8 w-px bg-gray-300 mx-1 md:mx-2" />
              <AuthButton user={user} />
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="min-h-0 min-w-0 flex-1 overflow-x-clip overflow-y-auto pb-16 lg:pb-0"><div key={user?.id||'guest'}>{children}</div></main>
      </div>

      {/* ── Mobile Bottom Quick-Nav Bar (lg:hidden) ───────────────────────── */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#ededf1] flex items-stretch h-16"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {mobileQuickNav.map((item) => {
          const isActive = activeItem(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              href={item.href} prefetch={false}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 transition-colors ${
                isActive ? "text-[#b65b08]" : "text-[#777780]"
              }`}
            >
              <Icon
                className="h-5 w-5 shrink-0"
                strokeWidth={isActive ? 2 : 1.5}
              />
              <span className="text-[10px] font-bold tracking-tight">
                {item.name}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
