
'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback, useMemo } from 'react';
import { 
    onAuthStateChanged, 
    GoogleAuthProvider, 
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
    updateProfile,
    updatePassword,
    EmailAuthProvider,
    reauthenticateWithCredential,
    User
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, collection, query, where, getDocs, limit } from 'firebase/firestore';
import { auth } from '@/lib/auth';
import { db } from '@/lib/firebase';
import { FirebaseError } from 'firebase/app';
import type { Buyer } from '@/lib/types';
import { createBuyerAuthAndProfile } from '@/lib/auth-utils';

interface AuthContextType {
    user: User | null;
    loading: boolean;
    isUserAgent: boolean | null;
    signInWithGoogle: () => Promise<void>;
    signInWithEmail: (email: string, password: string) => Promise<void>;
    signInWithToken: (token: string) => Promise<void>;
    signUpWithEmail: (email: string, password: string) => Promise<void>;
    createBuyerAuthAccount: (email: string, pan: string, buyerId: string) => Promise<string>;
    updateUserDisplayName: (name: string) => Promise<void>;
    updateUserPhoto: (photoURL: string) => Promise<void>;
    reauthenticateAndChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);


export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [isUserAgent, setIsUserAgent] = useState<boolean | null>(null);

    useEffect(() => {
        if (!auth) {
            setLoading(false);
            return;
        }
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            setUser(currentUser);
            if (currentUser) {
                // Check if user is an agent
                const agentRef = doc(db, "agents", currentUser.uid);
                const agentSnap = await getDoc(agentRef);
                setIsUserAgent(agentSnap.exists());
            } else {
                setIsUserAgent(false);
            }
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);
    
    
    const createAgentProfileOnSignUp = async (user: User) => {
        if (!db || !user.email) return;

        const agentRef = doc(db, "agents", user.uid);
        const agentSnap = await getDoc(agentRef);

        if (!agentSnap.exists()) {
            const name = user.displayName || user.email?.split('@')[0] || `Agent ${user.uid.substring(0, 5)}`;
            if (!user.displayName) {
                await updateProfile(user, { displayName: name });
            }
            await setDoc(agentRef, {
                id: user.uid,
                name: name,
                email: user.email,
                userId: user.uid,
                compensationType: 'revenue_share',
                primaryRevenueShare: 50,
                secondaryRevenueShare: 50,
            });
        }
    };
    
    const createBuyerAuthAccount = useCallback(async (email: string, pan: string, buyerId: string): Promise<string> => {
        return createBuyerAuthAndProfile(email, pan, buyerId);
    }, []);

    const signInWithGoogle = useCallback(async () => {
        if (!auth) throw new Error("Auth not initialized");
        const provider = new GoogleAuthProvider();
        const result = await signInWithPopup(auth, provider);
        await createAgentProfileOnSignUp(result.user);
    }, []);

    const signInWithEmail = useCallback(async (email: string, password: string) => {
        if (!auth) throw new Error("Auth not initialized");
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        
        if (!userCredential.user.displayName) {
             await createAgentProfileOnSignUp(userCredential.user);
        }
    }, []);

    const signInWithToken = useCallback(async (token: string) => {
        if (!db) throw new Error("Database not connected.");
        const q = query(collection(db, "buyers"), where("shareToken", "==", token), limit(1));
        const querySnapshot = await getDocs(q);

        if (querySnapshot.empty) {
            throw new Error("Invalid or expired token.");
        }

        const buyerDoc = querySnapshot.docs[0];
        const buyer = buyerDoc.data() as Buyer;

        if (!buyer.email || !buyer.pan) {
            throw new Error("Buyer profile is incomplete. Cannot log in.");
        }

        if (!auth) throw new Error("Auth service not available.");
        await signInWithEmailAndPassword(auth, buyer.email, buyer.pan);

    }, []);

    const signUpWithEmail = useCallback(async (email: string, password: string) => {
        if (!auth) throw new Error("Auth not initialized");
        const result = await createUserWithEmailAndPassword(auth, email, password);
        await createAgentProfileOnSignUp(result.user);
    }, []);

    const updateUserDisplayName = useCallback(async (name: string) => {
        if (auth?.currentUser) {
            await updateProfile(auth.currentUser, { displayName: name });
            const updatedUser = { ...auth.currentUser };
            setUser(updatedUser as User);
        } else {
            throw new Error("No user is currently signed in.");
        }
    }, []);
    
    const updateUserPhoto = useCallback(async (photoURL: string) => {
        if (auth?.currentUser) {
            await updateProfile(auth.currentUser, { photoURL });
            // Manually update local user state to trigger re-render
            const updatedUser = { ...auth.currentUser, photoURL };
            setUser(updatedUser as User);
        } else {
            throw new Error("No user is currently signed in.");
        }
    }, []);

    const reauthenticateAndChangePassword = useCallback(async (currentPassword: string, newPassword: string) => {
        if (!auth?.currentUser || !auth.currentUser.email) {
            throw new Error("No authenticated user found.");
        }
        
        const credential = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
        
        try {
            await reauthenticateWithCredential(auth.currentUser, credential);
            await updatePassword(auth.currentUser, newPassword);
        } catch (error: any) {
            if(error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
                throw new Error("The current password you entered is incorrect.");
            }
            throw error;
        }
    }, []);

    const logout = useCallback(async () => {
        if (!auth) return;
        await signOut(auth);
    }, []);
    
    const value = useMemo(() => ({
        user,
        loading,
        isUserAgent,
        signInWithGoogle,
        signInWithEmail,
        signInWithToken,
        signUpWithEmail,
        logout,
        updateUserDisplayName,
        updateUserPhoto,
        reauthenticateAndChangePassword,
        createBuyerAuthAccount
    }), [user, loading, isUserAgent, signInWithGoogle, signInWithEmail, signInWithToken, signUpWithEmail, logout, updateUserDisplayName, updateUserPhoto, reauthenticateAndChangePassword, createBuyerAuthAccount]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

    