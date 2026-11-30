"use client"

import { AdminTableLayout } from "@amitkk/basic/utils/layouts/AdminTableLayout";
import { useAdminPage } from "hooks/useAdminPage";
import { AdminDataTable } from "@amitkk/network/admin/admin-network-table";
import { SingleNetworkProps } from "./types";

export  function AdminNetwork(){
    const admin =   useAdminPage<SingleNetworkProps>({ listEndpoint: "payment/network", listFunction: "get_filtered_network", singleFunction: "get_single_network" });

    const FILTER_CONFIG = [
        { name: "UserFilter", grid: "col-span-3", },
        { name: "SearchFilter", grid: "col-span-6", },
        { name: "StatusFilter", grid: "col-span-3", },
    ] as const;

    const head: { id: string; label: string }[] = [
                    { id: "User", label: "User" },
                    { id: "Network", label: "Network" },
                    { id: "Occasion", label: "Occasion" },
                    { id: "", label: "" },
                ];
    
    return(
        <AdminTableLayout admin={admin} title="Network" addButtonLabel="New Network" filters={FILTER_CONFIG} head={head} 
            rows={admin.data.map((i: SingleNetworkProps) => ( <AdminDataTable key={String(i._id)} row={i}/> ))}>
        </AdminTableLayout>
    )
}

export default AdminNetwork;