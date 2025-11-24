
'use client';

import { Suspense } from 'react';
import { LoginForm } from '@/components/buyers/LoginForm';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Building2 } from 'lucide-react';
import Link from 'next/link';

function BuyerLoginCard({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex items-center justify-center min-h-screen bg-muted/40 p-4">
            <Card className="w-full max-w-md">
                <CardHeader className="text-center">
                     <div className="mx-auto bg-primary text-primary-foreground rounded-full h-12 w-12 flex items-center justify-center mb-4">
                        <Building2 className="h-6 w-6" />
                    </div>
                    <CardTitle className="text-2xl">Buyer Dashboard Login</CardTitle>
                    <CardDescription>View your property documents and payment status.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {children}
                </CardContent>
                 <CardFooter className="flex-col gap-4">
                     <p className="text-xs text-muted-foreground text-center w-full">
                        Are you an agent? 
                        <Link href="/login" className="text-primary font-semibold hover:underline p-1">
                          Login Here
                        </Link>
                    </p>
                </CardFooter>
            </Card>
        </div>
    );
}

export default function BuyerLoginPage() {
    return (
        <Suspense>
            <BuyerLoginCard>
                <LoginForm />
            </BuyerLoginCard>
        </Suspense>
    );
}
