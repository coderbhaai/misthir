"use client"

import { AdminTableLayout } from "@amitkk/basic/utils/layouts/AdminTableLayout";
import { useAdminPage } from "hooks/useAdminPage";
import { AdminDataTable } from "@amitkk/network/admin/admin-occasion-table";
import DataModal from "@amitkk/network/admin/occasion-modal";
import { SingleOccasionProps } from "./types";

export  function AdminOccasion(){
    const admin =   useAdminPage<SingleOccasionProps>({ listEndpoint: "payment/network", listFunction: "get_filtered_occasion", singleFunction: "get_single_occasion" });

    const FILTER_CONFIG = [
        { name: "UserFilter", grid: "col-span-3", },
        { name: "SearchFilter", grid: "col-span-6", },
        { name: "StatusFilter", grid: "col-span-3", },
    ] as const;

    const head: { id: string; label: string }[] = [
                    { id: "Name", label: "Name" },
                    { id: "defaultRecurring", label: "defaultRecurring" },
                    { id: "Media", label: "Media" },
                    { id: "Content", label: "Content" },
                    { id: "", label: "" },
                ];
    
    return(
        <AdminTableLayout admin={admin} title="Occasion" addButtonLabel="New Occasion" filters={FILTER_CONFIG} head={head} 
            rows={admin.data.map((i: SingleOccasionProps) => ( <AdminDataTable key={String(i._id)} row={i} onEdit={(row) => admin.handleEdit(row?._id?.toString())}/> ))}>
                <DataModal {...admin.modal}/>
        </AdminTableLayout>
    )
}

export default AdminOccasion;