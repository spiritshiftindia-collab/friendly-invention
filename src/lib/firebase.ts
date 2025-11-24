// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";

// Your web app's Firebase configuration is now built from individual environment variables
const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let app: FirebaseApp | null = null;
let storage: FirebaseStorage | null = null;
let db: Firestore | null = null;

// This check is crucial for the deployed app. It ensures that the placeholder values 
// in apphosting.yaml have been replaced with actual Firebase project credentials.
const isConfigComplete = firebaseConfig.apiKey && !firebaseConfig.apiKey.includes('YOUR_') &&
    firebaseConfig.projectId && !firebaseConfig.projectId.includes('YOUR_');


try {
    if (getApps().length) {
        app = getApp();
    } 
    else if (isConfigComplete) {
        app = initializeApp(firebaseConfig);
    } 
    else {
        // This is not an error, just a warning. The app can run without Firebase for local testing.
        // File uploads will be gracefully handled and show a toast notification.
        console.warn("Firebase config is incomplete or uses placeholder values. File uploads and database operations will be disabled. Please ensure all NEXT_PUBLIC_FIREBASE_... variables are correctly set in your deployment environment (apphosting.yaml).");
    }

    // Initialize storage and firestore if the app was successfully initialized
    if (app) {
        storage = getStorage(app);
        db = getFirestore(app);
    }
} catch (error) {
    console.error(
        "Could not initialize Firebase. Please check your NEXT_PUBLIC_FIREBASE_... variables in apphosting.yaml.",
        error
    );
    // app, storage, and db remain null, which is handled gracefully by other parts of the app.
}


export { app, storage, db };
