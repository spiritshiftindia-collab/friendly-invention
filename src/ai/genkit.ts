
// src/ai/genkit.ts
import { genkit, z } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';

export const ai = genkit({
  plugins: [
    googleAI({ apiVersion: 'v1beta' }),
  ],
  model: 'googleai/gemini-2.5-flash', // Standardized model
  temperature: 0.1,
});
