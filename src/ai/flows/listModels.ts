
'use server';

import { ai } from '@/ai/genkit';
import { generate } from 'genkit/ai';

/**
 * A diagnostic flow to verify the connection to the Gemini API.
 * It performs a minimal, low-cost "generate" call.
 * If this succeeds, the API key and basic configuration are correct.
 * @returns A success message or throws an error if the connection fails.
 */
export async function getAvailableGeminiModels(): Promise<string> {
  console.log('--- getAvailableGeminiModels called ---');
  try {
    // We use a very simple prompt and the standard model to check the connection.
    // The actual text doesn't matter, we just need the API call to succeed.
    const result = await ai.generate({
      prompt: 'Test prompt',
      config: { temperature: 0 },
    });
    
    // We check if we got any text back. If so, the connection is working.
    if (result.text) {
        console.log("AI connection test successful. Response received.");
        return "Connection to AI server is successful.";
    } else {
        throw new Error("AI call succeeded but returned no text.");
    }
  } catch (error: any) {
    console.error("Error in getAvailableGeminiModels flow:", error);
    // Re-throw the error with a more specific message so it's visible in the UI.
    throw new Error(`AI Server Check Failed: ${error.message || 'Unknown error'}`);
  }
}
