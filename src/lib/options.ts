export const experienceLevels = ["Fresher", "0–2 years", "2–5 years", "5+ years"] as const;
export const interestOptions = ["Web performance", "System design", "Accessibility", "Leadership", "Product thinking", "Testing"] as const;
export const languages = ["English", "Hindi", "Hinglish"] as const;

/** Profiles saved with the earlier experience bands. */
const oldExperience: Record<string, string> = { "Student or fresher": "Fresher", "1–3 years": "0–2 years", "3–6 years": "2–5 years", "6+ years": "5+ years" };
export const currentExperience = (value: string) => oldExperience[value] ?? value;
