
'use server';

import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, getDoc, updateDoc, setDoc } from "firebase/firestore";
import { auth } from "@/lib/auth";
import { db } from "@/lib/firebase";
import type { Buyer } from "./types";
import { FirebaseError } from "firebase/app";

/**
 * Creates an authentication account for a buyer and links it to their profile.
 * This is a server-side utility function.
 * @param email The buyer's email address.
 * @param pan The buyer's PAN number, used as the password.
 * @param buyerId The ID of the buyer document in Firestore.
 * @returns The secure share token for the buyer.
 */
export const createBuyerAuthAndProfile = async (email: string, pan: string, buyerId: string): Promise<string> => {
    if (!auth || !db) throw new Error("Firebase services not initialized");

    const shareToken = Math.random().toString(36).substring(2, 15);
    const buyerRef = doc(db, 'buyers', buyerId);

    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, pan);
        const buyerSnap = await getDoc(buyerRef);
        if (buyerSnap.exists()) {
            const buyerData = buyerSnap.data() as Buyer;
            await updateProfile(userCredential.user, { displayName: buyerData.fullName });
            await updateDoc(buyerRef, { hasLogin: true, shareToken, userId: userCredential.user.uid });
        }
    } catch (error) {
        if ((error as FirebaseError).code === 'auth/email-already-in-use') {
            // If the user already exists, just ensure their profile is linked correctly with a token.
            const buyerSnap = await getDoc(buyerRef);
            if (buyerSnap.exists()) {
                const existingData = buyerSnap.data();
                if (!existingData.hasLogin || !existingData.shareToken) {
                    await updateDoc(buyerRef, { hasLogin: true, shareToken });
                }
                 // If a token already exists, we can re-use it.
                return existingData.shareToken || shareToken;
            }
        } else {
            console.error("Failed to create buyer auth account:", error);
            throw error; // Re-throw other errors
        }
    }
    return shareToken;
};
