import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "./firebase";
import { withTimeout } from "./utils";

const UPLOAD_TIMEOUT = 30000; // 30 seconds

export const uploadFile = async (filePath: string, file: File): Promise<string> => {
  if (!storage) {
    throw new Error("Firebase is not configured. Please check that you have replaced the placeholder values in apphosting.yaml with your actual Firebase project credentials.");
  }
  const storageRef = ref(storage, filePath);
  
  const uploadPromise = uploadBytes(storageRef, file);
  const snapshot = await withTimeout(
      uploadPromise, 
      UPLOAD_TIMEOUT, 
      "File upload timed out. This is often due to an incorrect Firebase Storage configuration (check your `storageBucket` URL), API key restrictions, or a network issue."
  );
  
  const downloadURLPromise = getDownloadURL(snapshot.ref);
  const downloadURL = await withTimeout(
      downloadURLPromise, 
      UPLOAD_TIMEOUT, 
      'Could not retrieve file URL after upload. Please try again.'
  );

  return downloadURL;
};
