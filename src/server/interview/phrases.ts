import type { RoundKind } from "../../lib/interview.ts";

export type Language = "English" | "Hindi" | "Hinglish";

// Fixed lines the app speaks itself, so they need no model call.
export const phrases: Record<Language, { greeting: string; closing: string; round: Record<RoundKind, string> }> = {
  English: {
    greeting: "Hello, and thanks for joining. Let's begin.",
    closing: "That was the last question. Thank you, your scorecard can be prepared now.",
    round: { hr: "Now the HR round.", technical: "Now the technical round.", behavioral: "Now the behavioral round.", managerial: "Now the managerial round." },
  },
  Hindi: {
    greeting: "नमस्ते, जुड़ने के लिए धन्यवाद। चलिए शुरू करते हैं।",
    closing: "यह आख़िरी सवाल था। धन्यवाद, अब आपका स्कोरकार्ड तैयार किया जा सकता है।",
    round: { hr: "अब HR राउंड।", technical: "अब टेक्निकल राउंड।", behavioral: "अब बिहेवियरल राउंड।", managerial: "अब मैनेजरियल राउंड।" },
  },
  Hinglish: {
    greeting: "Hello, join karne ke liye thank you. Chaliye start karte hain.",
    closing: "Yeh last question tha. Thank you, ab aapka scorecard ban sakta hai.",
    round: { hr: "Ab HR round.", technical: "Ab technical round.", behavioral: "Ab behavioral round.", managerial: "Ab managerial round." },
  },
};
