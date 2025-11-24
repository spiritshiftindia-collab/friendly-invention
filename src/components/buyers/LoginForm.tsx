
'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Eye, EyeOff } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useRouter, useSearchParams } from 'next/navigation';

export function LoginForm() {
    const { signInWithEmail, loading, user, signInWithToken } = useAuth();
    const [isLoading, setIsLoading] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState(''); // PAN will be used as password
    const [showPassword, setShowPassword] = useState(false);
    const { toast } = useToast();
    const router = useRouter();
    const searchParams = useSearchParams();
    
    const token = searchParams.get('token');
    const redirectUrl = searchParams.get('redirect') || '/buyer-dashboard/home';

    useEffect(() => {
        const attemptTokenLogin = async () => {
            if (token) {
                setIsLoading(true);
                try {
                    await signInWithToken(token);
                    toast({ title: "Login Successful", description: "Welcome to your dashboard." });
                    router.push('/buyer-dashboard/home');
                } catch (error) {
                    toast({
                        title: "Login Failed",
                        description: "The access link is invalid or has expired. Please log in manually or request a new link.",
                        variant: "destructive",
                    });
                    // Clear the token from URL so manual login can proceed
                    router.replace('/buyer-dashboard/login');
                } finally {
                    setIsLoading(false);
                }
            }
        };

        if (token) {
            attemptTokenLogin();
        }
    }, [token, signInWithToken, router, toast]);

    // Redirect if user is already logged in and not in a token flow
    useEffect(() => {
      if (!loading && user && !token) {
          router.push(decodeURIComponent(redirectUrl));
      }
    }, [loading, user, router, redirectUrl, token]);


    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            await signInWithEmail(email, password);
            toast({ title: "Login Successful", description: "Redirecting to your dashboard..."});
            router.push(decodeURIComponent(redirectUrl));
        } catch (error: any) {
            let description = 'An unexpected error occurred. Please try again.';
            if (error.code) {
                switch (error.code) {
                    case 'auth/user-not-found':
                    case 'auth/wrong-password':
                    case 'auth/invalid-credential':
                        description = 'Invalid email or PAN. Please check your credentials or contact your agent.';
                        break;
                    default:
                        description = "An authentication error occurred. Please try again.";
                }
            }
            toast({
                title: 'Login Failed',
                description,
                variant: 'destructive',
            });
        } finally {
            setIsLoading(false);
        }
    };

    if (token || loading) {
        return (
             <div className="flex flex-col items-center justify-center space-y-4 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-muted-foreground">
                    {token ? 'Verifying access, please wait...' : 'Loading...'}
                </p>
            </div>
        );
    }

    return (
        <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                    id="email"
                    type="email"
                    placeholder="Enter your registered email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor="pan">PAN Card Number (as password)</Label>
                <div className="relative">
                    <Input
                        id="pan"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Enter your PAN as the password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={isLoading}
                        className="pr-10"
                    />
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 text-muted-foreground hover:text-foreground"
                        onClick={() => setShowPassword(!showPassword)}
                    >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                </div>
            </div>
            <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
               Sign In
            </Button>
        </form>
    );
}
