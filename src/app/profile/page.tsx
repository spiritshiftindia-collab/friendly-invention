
'use client';

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { useBookings } from "@/context/BookingContext";
import { useToast } from "@/hooks/use-toast";
import { useState, useRef } from "react";
import { Loader2, User, KeyRound, ShieldCheck, Eye, EyeOff, Edit } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { uploadFile } from "@/lib/storage";

const profileFormSchema = z.object({
  name: z.string().min(2, "Your name must be at least 2 characters."),
});

const passwordFormSchema = z.object({
  currentPassword: z.string().min(6, "Password must be at least 6 characters."),
  newPassword: z.string().min(6, "New password must be at least 6 characters."),
  confirmPassword: z.string().min(6, "Please confirm your new password."),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});


function ProfileDetailsForm() {
    const { user, updateUserDisplayName } = useAuth();
    const { updateCurrentAgentProfile } = useBookings();
    const { toast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);
    
    const form = useForm<z.infer<typeof profileFormSchema>>({
        resolver: zodResolver(profileFormSchema),
        defaultValues: { name: user?.displayName || "" },
    });

    const onSubmit = async (values: z.infer<typeof profileFormSchema>) => {
        if (!user || user.displayName === values.name) return;
        setIsSubmitting(true);
        try {
            await updateUserDisplayName(values.name);
            await updateCurrentAgentProfile(values.name);
            toast({ title: "Profile Updated", description: "Your display name has been successfully changed." });
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
            toast({ title: "Update Failed", description: errorMessage, variant: "destructive" });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                 <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                    <FormItem>
                        <FormLabel>Your Name</FormLabel>
                        <FormControl>
                            <Input placeholder="Enter your display name" {...field} />
                        </FormControl>
                        <FormMessage />
                    </FormItem>
                    )}
                />
                 <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                        <Input readOnly disabled value={user?.email || ""} />
                    </FormControl>
                </FormItem>
                <div className="flex justify-end">
                    <Button type="submit" disabled={isSubmitting || !form.formState.isDirty}>
                        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Save Changes
                    </Button>
                </div>
            </form>
        </Form>
    );
}

function PasswordChangeForm() {
    const { toast } = useToast();
    const { reauthenticateAndChangePassword } = useAuth();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    
    const form = useForm<z.infer<typeof passwordFormSchema>>({
        resolver: zodResolver(passwordFormSchema),
        defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
    });
    
     const onSubmit = async (values: z.infer<typeof passwordFormSchema>) => {
        setIsSubmitting(true);
        try {
            await reauthenticateAndChangePassword(values.currentPassword, values.newPassword);
            toast({ title: "Password Changed", description: "Your password has been successfully updated." });
            form.reset();
        } catch (error: any) {
             toast({
                title: "Password Change Failed",
                description: error.message || "An unknown error occurred.",
                variant: "destructive",
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
         <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField control={form.control} name="currentPassword" render={({ field }) => (
                    <FormItem>
                        <FormLabel>Current Password</FormLabel>
                         <div className="relative">
                            <FormControl><Input type={showCurrent ? 'text' : 'password'} {...field} /></FormControl>
                            <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 text-muted-foreground" onClick={() => setShowCurrent(p => !p)}>
                                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </Button>
                        </div>
                        <FormMessage />
                    </FormItem>
                )} />
                 <FormField control={form.control} name="newPassword" render={({ field }) => (
                    <FormItem>
                        <FormLabel>New Password</FormLabel>
                        <div className="relative">
                            <FormControl><Input type={showNew ? 'text' : 'password'} {...field} /></FormControl>
                             <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 text-muted-foreground" onClick={() => setShowNew(p => !p)}>
                                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </Button>
                        </div>
                        <FormMessage />
                    </FormItem>
                )} />
                 <FormField control={form.control} name="confirmPassword" render={({ field }) => (
                    <FormItem>
                        <FormLabel>Confirm New Password</FormLabel>
                        <FormControl><Input type={showNew ? 'text' : 'password'} {...field} /></FormControl>
                        <FormMessage />
                    </FormItem>
                )} />
                 <div className="flex justify-end">
                    <Button type="submit" disabled={isSubmitting}>
                        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Update Password
                    </Button>
                </div>
            </form>
        </Form>
    );
}

function AvatarUploader() {
    const { user, updateUserPhoto } = useAuth();
    const { toast } = useToast();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isUploading, setIsUploading] = useState(false);
    
    const getInitials = (name: string | null | undefined) => {
        if (!name) return 'U';
        const names = name.split(' ');
        if (names.length > 1) return `${names[0][0]}${names[1][0]}`;
        return name[0];
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !user) return;
        
        setIsUploading(true);
        toast({ title: "Uploading photo..."});

        try {
            const filePath = `avatars/${user.uid}/${file.name}`;
            const photoURL = await uploadFile(filePath, file);
            await updateUserPhoto(photoURL);
            toast({ title: "Avatar updated!", description: "Your new profile picture has been saved."});
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
            toast({ title: "Upload Failed", description: errorMessage, variant: "destructive" });
        } finally {
            setIsUploading(false);
        }
    }

    return (
         <div className="flex flex-col items-center gap-4">
            <div className="relative group">
                <Avatar className="h-24 w-24 text-4xl">
                    <AvatarImage src={user?.photoURL || ''} alt={user?.displayName || 'User'} />
                    <AvatarFallback>{getInitials(user?.displayName)}</AvatarFallback>
                </Avatar>
                <Button 
                    variant="outline" size="icon" 
                    className="absolute -bottom-2 -right-2 rounded-full h-8 w-8 group-hover:bg-primary group-hover:text-primary-foreground"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                >
                    {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Edit className="h-4 w-4"/>}
                </Button>
            </div>
            <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" accept="image/png, image/jpeg, image/gif" />
            <div className="text-center">
                <h2 className="text-2xl font-bold">{user?.displayName}</h2>
                <p className="text-muted-foreground">{user?.email}</p>
            </div>
        </div>
    )
}


export default function ProfilePage() {
    return (
        <div className="space-y-8">
            <div className="text-center">
                <h1 className="text-2xl font-bold font-headline">My Profile</h1>
                <p className="text-sm text-muted-foreground">Manage your account details and security settings.</p>
            </div>

            <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1">
                    <Card>
                        <CardContent className="p-6">
                            <AvatarUploader />
                        </CardContent>
                    </Card>
                </div>
                <div className="lg:col-span-2 space-y-8">
                     <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2"><User className="h-5 w-5 text-primary"/> Personal Details</CardTitle>
                        </CardHeader>
                        <CardContent>
                           <ProfileDetailsForm />
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary"/> Security</CardTitle>
                            <CardDescription>Change your password here. Use a strong, unique password for best security.</CardDescription>
                        </CardHeader>
                        <CardContent>
                           <PasswordChangeForm />
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    )
}

    