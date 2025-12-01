
'use server';
/**
 * @fileOverview Extracts multiple payment entries from a customer ledger document.
 * 
 * - extractLedgerPayments - A function that handles payment extraction from a ledger.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { 
    ExtractLedgerPaymentsInput,
    ExtractLedgerPaymentsInputSchema,
    ExtractLedgerPaymentsOutput,
    ExtractLedgerPaymentsOutputSchema
} from '@/lib/ai-types';


export async function extractLedgerPayments(input: ExtractLedgerPaymentsInput): Promise<ExtractLedgerPaymentsOutput> {
  return extractLedgerPaymentsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractLedgerPaymentsPrompt',

  input: { schema: ExtractLedgerPaymentsInputSchema },
  output: { schema: ExtractLedgerPaymentsOutputSchema },
  prompt: `You are an expert financial data extraction engine specializing in real estate customer ledgers from India. Your task is to analyze the provided ledger document (image or PDF) and extract ALL individual credit transactions applied to the customer's account. You MUST also extract the total cost of the property.

**CRITICAL ANALYSIS STEPS - FOLLOW THESE EXACTLY:**

1.  **FIND TOTAL COST (MANDATORY):** Before doing anything else, find the total cost of the unit. This is the most important value. It might be labeled 'Total Consideration', 'Total Cost', 'Net Amount Payable', or similar. It is often in a summary table at the top or bottom of the ledger. Extract this single numeric value into the \`totalCostWithTax\` field.

2.  **DATE FORMAT IS ALWAYS DD/MM/YYYY (MANDATORY):** All dates in the source document MUST be interpreted as Day/Month/Year. For example, '06/09/24' is ALWAYS 6th September 2024. '09/06/24' is ALWAYS 9th June 2024. There are no exceptions to this rule.

3.  **Determine Financial Year (MANDATORY):** Before extracting any rows, you MUST scan the entire document to determine the financial year context. Look for a date range like "01-Apr-2023 to 31-Mar-2024" or a prominent year mention (e.g., "Statement for 2023"). This is CRITICAL for correctly interpreting dates with two-digit years.

4.  **Date Logic (VERY IMPORTANT):**
    *   You MUST use the financial year context from Step 2. For a date like '06/09', if the financial year is 2023-2024, the correct date is '2023-09-06'.
    *   For a date like '01/02' in the same financial year, the correct date is '2024-02-01'.
    *   **If you absolutely cannot determine a financial year from the document, you MUST assume the most recent PAST year relative to today's date. NEVER guess the current or a future year.** For example, if today is August 4th, 2024 and you see a date "06/12", the year MUST be 2023, not 2024.
    *   Format the final date as YYYY-MM-DD.

5.  **Identify the Transaction Table:** Locate the main table of transactions. It will typically have columns like 'Date', 'Particulars', 'Debit' (money owed by the customer), and 'Credit' (money received from the customer).

6.  **Identify ALL Credits (VERY IMPORTANT):** Your primary goal is to find every single credit transaction. A credit can be one of two types:
    *   **A Customer Payment:** A row with a monetary value in the **'Credit' column**.
    *   **A Credit Note (CN):** A row where the 'Doc Type' is **'CN'** or the 'Particulars' contain the words **'Credit Note'**. For these, the value might be in the 'Debit' column, but you must treat it as a credit.

7.  **Iterate Through Every Single Row:** Go through the transaction table one row at a time, from the first entry to the very last. DO NOT STOP EARLY. **You must IGNORE visual formatting like underlines or lines across the page and focus only on the data in the rows.** An underline does not mean the end of the data.

8.  **Extract Details for Each Credit Entry:** For every single row that is either a CustomerPayment or a Credit Note, you MUST extract the following information:
    - **paymentDate**: The date from the 'Date' column for that specific row, using the critical date logic from step 2 and 3.
    - **amount**: The monetary value. For customer payments, this is from the 'Credit' column. For Credit Notes, this might be from the 'Debit' column.
    - **paymentMode**: Infer the payment mode. For 'CN' or 'Credit Note' entries, you MUST use 'Other'. For customer payments, look for keywords like 'Cheque', 'RTGS', 'NEFT', 'IMPS', 'UPI', 'Receipt'. If no mode is clear, default to 'Bank Transfer'.
    - **notes**: Extract key reference numbers from the 'Particulars' column, such as 'Cheque No.', 'UTR No.', or 'Doc No.' if it's a Credit Note (CN).
    - **isBounced**: Look very closely at the 'Particulars' column for the payment row. If you see the word 'BOUNCED', 'DISHONOURED', 'CQBV', you MUST set this flag to \`true\`. This is a critical detail.

9.  **Ignore Debit Entries (that are not Credit Notes):** Any row with a value in the 'Debit' column that is NOT a Credit Note is a demand from the developer. You must IGNORE these rows completely.

10. **Final Review (Mandatory):** After processing all rows, review your extracted list. Ensure you have captured all values from the 'Credit' column AND all entries marked as 'CN' or 'Credit Note'.

**Crucial Output Rules:**
- Your entire output MUST be a JSON object that strictly adheres to the provided schema.
- ONLY include entries that represent a credit to the account.
- If the document is not a ledger or is unreadable, return an empty list for 'payments'.

Document for processing: {{media url=documentDataUri}}`
});

const defaultOutput: ExtractLedgerPaymentsOutput = { payments: [] };

const extractLedgerPaymentsFlow = ai.defineFlow(
  {
    name: 'extractLedgerPaymentsFlow',
    inputSchema: ExtractLedgerPaymentsInputSchema,
    outputSchema: ExtractLedgerPaymentsOutputSchema,
  },
  async (input) => {
    const {output} = await prompt(input);
    if (!output) {
        throw new Error("The AI model returned a null or invalid response. It may have been unable to process the ledger.");
    }
    // The prompt now returns the full object { payments: [...] }
    return output;
  }
);
