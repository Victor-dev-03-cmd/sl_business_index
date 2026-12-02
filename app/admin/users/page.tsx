"use client";

import React, { useState, useEffect } from "react";
import { useUser } from "@/lib/hooks/useUser";
import { supabase } from "@/lib/supabaseClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  Search,
  User,
  Ban,
  Shield,
  Calendar,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  MoreVertical,
  ShieldCheck,
  Filter,
  Download,
  AlertCircle,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";

interface Profile {
  id: string;
  full_name: string | null;
  username: string | null;
  role: string | null;
  email?: string;
  created_at: string | null;

}

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const {data:user}=useUser();
  const uid=user?.id;
  const staff=user?.role==="admin"||user?.role==="ceo";
  const [search, setSearch] = useState("");
  const [debouncedSearch,setDebouncedSearch]=useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  useEffect(()=>{
    const timeout=window.setTimeout(()=>{setDebouncedSearch(search.trim());setCurrentPage(1);},300);
    return ()=>window.clearTimeout(timeout);
  },[search]);
  const {data: result, isLoading: loading, isError, refetch, isFetching}=useQuery({
    queryKey:["admin-profiles",uid,debouncedSearch,roleFilter,currentPage],
    enabled:!!uid&&staff,
    queryFn:async({signal})=>{
      let query=supabase.from("profiles").select("id,full_name,username,role,created_at",{count:"exact"});
      if(debouncedSearch){
        // Escape LIKE wildcards and quote the PostgREST operand; never interpolate raw filter grammar.
        const escaped=debouncedSearch.replace(/[\\%_]/g,m=>"\\"+m);
        const operand='"%'+escaped.replace(/\\/g,"\\\\").replace(/"/g,'\\"')+'%"';
        query=query.or(["full_name","username","email"].map(column=>column+".ilike."+operand).join(","));
      }
      if(roleFilter==="admin")query=query.in("role",["admin","ceo"]);
      else if(roleFilter!=="all")query=query.eq("role",roleFilter);
      const from=(currentPage-1)*itemsPerPage;
      const {data,error,count}=await query.order("created_at",{ascending:false,nullsFirst:false}).order("id",{ascending:true}).range(from,from+itemsPerPage-1).abortSignal(signal);
      if(error||count===null)throw error||Error("Profile count unavailable");
      return {profiles:(data??[]) as Profile[],count};
    },
    staleTime:60_000,
    retry:false,
  });
  const {data: totals}=useQuery({
    queryKey:["admin-profile-counts",uid],
    enabled:!!uid&&staff,
    queryFn:async({signal})=>{
      const count=()=>supabase.from("profiles").select("id",{count:"exact",head:true});
      const [all,vendors,admins]=await Promise.all([count().abortSignal(signal),count().eq("role","vendor").abortSignal(signal),count().in("role",["admin","ceo"]).abortSignal(signal)]);
      if([all,vendors,admins].some(r=>r.error||r.count===null))throw Error("Profile counts unavailable");
      return {all:all.count!,vendors:vendors.count!,admins:admins.count!};
    },
    staleTime:60_000,retry:false,
  });
  const paginatedProfiles=result?.profiles??[];
  const filteredCount=result?.count??0;
  const totalPages=Math.max(1,Math.ceil(filteredCount/itemsPerPage));
  useEffect(()=>{if(result&&currentPage>totalPages)setCurrentPage(totalPages);},[result,currentPage,totalPages]);

  const updateRoleMutation = useMutation({
    mutationFn: async ({
      userId,
      newRole,
    }: {
      userId: string;
      newRole: string;
    }) => {
      const { error } = await supabase
        .from("profiles")
        .update({ role: newRole })
        .eq("id", userId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-profiles",uid] });
      queryClient.invalidateQueries({ queryKey: ["admin-profile-counts",uid] });
      toast.success("User role updated successfully");
    },
    onError: () => {
      toast.error("Error updating role");
    },
  });

  const updateRole = (userId: string, newRole: string) => {
    updateRoleMutation.mutate({ userId, newRole });
  };

  const getRoleBadge = (role: string | null) => {
    switch (role?.toLowerCase()) {
      case "admin":
      case "ceo":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700 border border-purple-100">
            <Shield size={10} /> Admin
          </span>
        );
      case "vendor":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
            <ShieldCheck size={10} /> Vendor
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200">
            <User size={10} /> Customer
          </span>
        );
    }
  };

  // Stats Calculation
  const stats = [
    {
      label: "Total Users",
      value: totals?.all ?? "—",
      icon: User,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      label: "Vendors",
      value: totals?.vendors ?? "—",
      icon: ShieldCheck,
      color: "text-brand-dark",
      bg: "bg-brand-sand/20",
    },
    {
      label: "Admins",
      value: totals?.admins ?? "—",
      icon: Shield,
      color: "text-purple-600",
      bg: "bg-purple-50",
    },
    {
      label: "Suspended",
      value: "—",
      icon: Ban,
      color: "text-red-600",
      bg: "bg-red-50",
    },
  ];

  return (
    <div className="min-h-full bg-gray-50/30 transition-colors">
      <main className="max-w-[1600px] mx-auto px-6 md:px-12 py-10 space-y-12">
        {/* Header */}
        <div className="flex justify-between items-center mb-12">
          <div>
            <h1 className="text-2xl text-gray-900 tracking-tight">
              User Management
            </h1>
            <p className="text-base text-gray-500 mt-2">
              Monitor and manage user accounts, roles, and permissions.
            </p>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat, index) => (
            <div
              key={index}
              className="bg-white p-6 rounded-[8px] border border-gray-100 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500">
                    {stat.label}
                  </p>
                  <p className="text-2xl font-semibold text-gray-900 mt-1">
                    {stat.value}
                  </p>
                </div>
                <div className={`p-3 rounded-lg ${stat.bg}`}>
                  <stat.icon size={20} className={stat.color} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Professional Action Bar */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-white p-4 rounded-[6px] shadow-sm border border-gray-100 mb-12">
          <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
            <div className="relative w-full md:w-96 group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 transition-colors" />
              <input
                type="text"
                placeholder="Search by name, email or username..."
                className="w-full pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-300 rounded-[6px] text-sm focus:outline-none focus:ring-1 focus:border-brand-blue/10 focus:border-brand-blue focus:bg-white transition-all"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <div className="relative group w-full md:w-auto">
                <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 group-focus-within:text-brand-blue transition-colors pointer-events-none" />
                <select
                  value={roleFilter}
                  onChange={(e) => {setRoleFilter(e.target.value);setCurrentPage(1);}}
                  className="bg-white border border-gray-300 rounded-[6px] pl-10 pr-10 py-2.5 text-sm text-gray-700 focus:outline-none focus:ring-1 focus:ring-brand-blue/5 focus:border-brand-blue appearance-none cursor-pointer hover:border-gray-300 transition-all min-w-[160px] shadow-sm w-full md:w-auto"
                >
                  <option value="all">All Roles</option>
                  <option value="admin">Admin</option>
                  <option value="vendor">Vendor</option>
                  <option value="customer">Customer</option>
                </select>
                <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
              </div>

              <div className="relative group w-full md:w-auto">
                <AlertCircle className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 group-focus-within:text-brand-blue transition-colors pointer-events-none" />
                <select
                  value="all"
                  disabled
                  title="Account suspension is not connected to a verified backend."
                  className="bg-white border border-gray-300 rounded-[6px] pl-10 pr-10 py-2.5 text-sm text-gray-700 focus:outline-none focus:ring-1 focus:ring-brand-blue/5 focus:border-brand-blue appearance-none cursor-pointer hover:border-gray-300 transition-all min-w-[160px] shadow-sm w-full md:w-auto"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
                <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto justify-end">
            <button className="inline-flex items-center gap-2 px-6 py-2.5 bg-white border border-gray-300 rounded-[6px] text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors shadow-sm">
              <Download size={16} /> Export CSV
            </button>
            <div className="h-8 w-px bg-gray-200 hidden md:block" />
            <button className="inline-flex items-center gap-2 px-6 py-2.5 bg-brand-dark text-white rounded-[6px] text-sm font-medium hover:bg-brand-dark/90 transition-all shadow-lg">
              <User size={16} /> Add User
            </button>
          </div>
        </div>

        <p className="text-xs text-gray-500" role="status">Account suspension is unavailable until a verified backend is connected. Role management remains available.</p>
        {/* Users Table */}
        <div className="bg-white rounded-[6px] border border-gray-300 shadow-xl overflow-hidden relative">
          {isError ? <div role="alert" className="p-8 text-sm text-gray-700">Could not load users. <button type="button" onClick={()=>void refetch()} className="underline">Retry</button></div> : loading ? (
            <div className="p-0">
              <div className="border-b border-gray-300 bg-gray-50/50 p-4 grid grid-cols-5 gap-4">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-4 w-20" />
                ))}
              </div>
              {[...Array(10)].map((_, i) => (
                <div
                  key={i}
                  className="p-4 grid grid-cols-5 gap-4 border-b border-gray-200"
                >
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="space-y-2 flex-grow">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                  <Skeleton className="h-6 w-24 my-auto rounded-full" />
                  <Skeleton className="h-6 w-24 my-auto rounded-full" />
                  <div className="flex items-center gap-2 my-auto">
                    <Skeleton className="h-4 w-4" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                  <div className="flex justify-end my-auto">
                    <Skeleton className="h-8 w-8" />
                  </div>
                </div>
              ))}
            </div>
          ) : paginatedProfiles.length === 0 ? (
            <div className="text-center py-24">
              <div className="bg-gray-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                <User className="text-gray-400 h-8 w-8" />
              </div>
              <h3 className="text-lg font-medium text-gray-900">
                No users found
              </h3>
              <p className="text-gray-500 text-sm mt-1 max-w-sm mx-auto">
                We couldn&apos;t find any users matching your search criteria.
                Try adjusting your filters.
              </p>
              <button
                onClick={() => {
                  setSearch("");
                  setRoleFilter("all");
                  setCurrentPage(1);
                }}
                className="mt-6 text-brand-dark font-medium hover:text-brand-blue text-sm"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto border-gray-300">
                <table className="w-full min-w-[750px] text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-200 border-b border-gray-300">
                      <th className="px-6 py-4 text-xs text-gray-800 uppercase tracking-wider">
                        User Details
                      </th>
                      <th className="px-6 py-4 text-xs text-gray-800 uppercase tracking-wider">
                        Role
                      </th>
                      <th className="px-6 py-4 text-xs text-gray-800 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-4 text-xs text-gray-800 uppercase tracking-wider">
                        Joined Date
                      </th>
                      <th className="px-6 py-4 text-xs text-gray-800 uppercase tracking-wider text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-300">
                    {paginatedProfiles.map((profile) => (
                      <tr
                        key={profile.id}
                        className="hover:bg-gray-50/50 transition-colors group"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-4">
                            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center border border-gray-200 text-gray-500 font-medium text-sm">
                              {profile.full_name?.charAt(0) || "U"}
                            </div>
                            <div className="min-w-0">
                              <p className="text-brand-blue truncate">
                                {profile.full_name || "Anonymous User"}
                              </p>
                              <p className="font-medium text-xs text-gray-500 truncate">
                                @{profile.username || "unknown"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          {getRoleBadge(profile.role)}
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-xs text-gray-500">Unavailable</span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            <Calendar size={14} className="text-gray-400" />
                            {profile.created_at ? new Date(profile.created_at).toLocaleDateString(
                              undefined,
                              {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              },
                            ) : "—"}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger className="p-2 hover:bg-gray-100 rounded-lg transition-colors outline-none text-gray-400 hover:text-gray-600">
                              <MoreVertical size={18} />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="w-56 p-1 bg-white border border-gray-300 shadow-lg rounded-lg"
                            >
                              <DropdownMenuLabel className="text-xs font-normal text-gray-500 px-2 py-1.5">
                                Manage Role
                              </DropdownMenuLabel>
                              <DropdownMenuItem
                                onClick={() => updateRole(profile.id, "admin")}
                                className="gap-2 text-xs cursor-pointer hover:bg-gray-50"
                              >
                                <Shield size={14} className="text-purple-500" />{" "}
                                Make Admin
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => updateRole(profile.id, "vendor")}
                                className="gap-2 text-xs cursor-pointer hover:bg-gray-50"
                              >
                                <ShieldCheck
                                  size={14}
                                  className="text-blue-500"
                                />{" "}
                                Make Vendor
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  updateRole(profile.id, "customer")
                                }
                                className="gap-2 text-xs cursor-pointer hover:bg-gray-50"
                              >
                                <User size={14} className="text-gray-500" />{" "}
                                Make Customer
                              </DropdownMenuItem>

                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="px-6 py-4 border-t border-gray-200 flex flex-wrap gap-2 items-center justify-between bg-gray-50/30">
                <p className="text-sm text-gray-500">
                  Showing{" "}
                  <span className="font-medium text-gray-900">
                    {(currentPage - 1) * itemsPerPage + 1}
                  </span>{" "}
                  to{" "}
                  <span className="font-medium text-gray-900">
                    {Math.min(
                      currentPage * itemsPerPage,
                      filteredCount,
                    )}
                  </span>{" "}
                  of{" "}
                  <span className="font-medium text-gray-900">
                    {filteredCount}
                  </span>{" "}
                  results
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={isFetching||currentPage === 1}
                    className="p-2 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    disabled={isFetching||currentPage >= totalPages}
                    className="p-2 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
