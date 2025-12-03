
"use client";

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { PlusCircle, FileText, UserPlus, UploadCloud, Handshake } from 'lucide-react';
import { AddAgentSheet } from '@/components/admin/AddAgentSheet';
import { ProjectUpdateUploader } from '@/components/dashboard/ProjectUpdateUploader';
import { AddDealSheet } from '@/components/deals/AddDealSheet';

interface ActionButtonProps {
    title: string;
    icon: React.ReactNode;
    onClick?: () => void;
    href?: string;
}

function ActionButton({ title, icon, onClick, href }: ActionButtonProps) {
    const content = (
        <>
            {icon}
            <span>{title}</span>
        </>
    );
    
    if (href) {
        return (
            <Button asChild variant="outline" className="justify-start gap-2 h-12 text-base sm:text-sm sm:h-10">
                <Link href={href}>
                    {content}
                </Link>
            </Button>
        )
    }

    return (
        <Button variant="outline" className="justify-start gap-2 h-12 text-base sm:text-sm sm:h-10" onClick={onClick}>
           {content}
        </Button>
    );
}

export function QuickActions() {
    const [isAddAgentSheetOpen, setIsAddAgentSheetOpen] = useState(false);
    const [isUploaderOpen, setIsUploaderOpen] = useState(false);
    const [isAddDealSheetOpen, setIsAddDealSheetOpen] = useState(false);

    const actions = [
        { title: "New Booking", icon: <PlusCircle size={16} />, href: "/add" },
        { title: "New Deal", icon: <Handshake size={16} />, onClick: () => setIsAddDealSheetOpen(true) },
        { title: "New Invoice", icon: <FileText size={16} />, href: "/invoices/create" },
        { title: "New Agent", icon: <UserPlus size={16} />, onClick: () => setIsAddAgentSheetOpen(true) },
        { title: "Upload Update", icon: <UploadCloud size={16} />, onClick: () => setIsUploaderOpen(true) },
    ];

    return (
        <>
            <div>
                <h2 className="text-lg font-semibold mb-2">Quick Actions</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                    {actions.map((action) => (
                        <ActionButton key={action.title} {...action} />
                    ))}
                </div>
            </div>
            <AddAgentSheet 
                isOpen={isAddAgentSheetOpen}
                onOpenChange={setIsAddAgentSheetOpen}
            />
            <ProjectUpdateUploader
                isOpen={isUploaderOpen}
                onOpenChange={setIsUploaderOpen}
            />
            <AddDealSheet
                isOpen={isAddDealSheetOpen}
                onOpenChange={setIsAddDealSheetOpen}
            />
        </>
    );
}
