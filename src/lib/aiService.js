import { GoogleGenAI } from '@google/genai';

// Initialize Gemini client only if the key is present
const getGeminiClient = () => {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing VITE_GEMINI_API_KEY in .env file");
  }
  return new GoogleGenAI({ apiKey });
};

/**
 * Extracts structured medical data from a base64 image (lab report, prescription, etc.)
 */
export async function extractDocumentData(base64Data, mimeType, textContext = null) {
  try {
    const ai = getGeminiClient();
    const prompt = `You are a medical data extraction AI. Extract the key parameters from this medical document.
    Format your response as a clean JSON object.
    Include fields like "patientName", "date", "hospital", and a "results" array containing objects with "parameter", "value", "unit", "referenceRange", and "status" (Normal/High/Low).
    ${textContext ? `Additional Context: ${textContext}` : ''}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { data: base64Data, mimeType } },
            { text: prompt }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json"
      }
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
    throw new Error("Failed to parse Gemini response");
  } catch (error) {
    console.error("Error extracting document data via Gemini frontend:", error);
    throw error;
  }
}

/**
 * Chats with the user, using their medical records as context.
 */
export async function chatWithRecords(query, records, targetLanguage = 'English', isOrganizer = false, userLocation = null) {
  try {
    const ai = getGeminiClient();
    
    let contextPrompt = `You are a helpful and professional AI healthcare assistant named MediSync.
    Answer the user's question accurately in ${targetLanguage}.
    ${userLocation ? `The user is located near: ${userLocation}.` : ''}
    
    Here is the user's chronological medical history for context:
    ${records && records.length > 0 ? JSON.stringify(records, null, 2) : 'No medical records available.'}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { role: 'user', parts: [{ text: `${contextPrompt}\n\nUser Question: ${query}` }] }
      ]
    });

    return response.text;
  } catch (error) {
    console.error("Error generating chat response frontend:", error);
    throw error;
  }
}

/**
 * Generates speech from text using the Sarvam AI API.
 */
export async function generateSpeech(text, languageCode) {
  const apiKey = import.meta.env.VITE_SARVAM_API_KEY;
  if (!apiKey) {
    console.warn("Missing VITE_SARVAM_API_KEY. Text-to-speech is disabled.");
    return null;
  }

  const targetCode = languageCode || 'en-IN';

  try {
    const response = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey
      },
      body: JSON.stringify({
        inputs: [text],
        target_language_code: targetCode,
        speaker: 'meera',
        pitch: 0,
        pace: 1.0,
        loudness: 1.5,
        speech_sample_rate: 8000,
        enable_preprocessing: true,
        model: 'bulbul:v1'
      })
    });

    if (!response.ok) {
      throw new Error(`Sarvam API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.audios[0]; // Base64 string
  } catch (error) {
    console.error("Error generating speech frontend:", error);
    throw error;
  }
}

/**
 * Generates an AI Health Summary based on the user's profile and medical records.
 */
export async function generateHealthSummary(profile, records) {
  try {
    const ai = getGeminiClient();
    
    const prompt = `You are an expert AI physician. Generate a structured health summary based on the following profile and medical records.
    Provide an actionable summary, any health risks, and recommendations.
    Format your response as a clean JSON object with fields: "summary", "risks", "recommendations".
    
    Profile: ${JSON.stringify(profile)}
    Records: ${JSON.stringify(records)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json"
      }
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
    throw new Error("Failed to parse Gemini response");
  } catch (error) {
    console.error("Error generating health summary frontend:", error);
    throw error;
  }
}

/**
 * Estimates real-world prices for a medicine across different platforms.
 */
export async function estimateMedicinePrices(medicineName) {
  try {
    const ai = getGeminiClient();
    
    const prompt = `You are a pharmaceutical inventory AI. Estimate the current availability in India for the medicine: "${medicineName}". 
    Provide a realistic comparison across 3 major platforms: "Tata 1mg", "Apollo Pharmacy", and "PharmEasy".
    Format your response as a clean JSON array of objects, with each object having exactly these keys: "pharmacy" (string), "availability" (string like 'In Stock', 'Limited Stock'), "delivery" (string), and "rating" (number between 4.0 and 5.0).
    Only output the JSON array, nothing else.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json"
      }
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
    throw new Error("Failed to parse Gemini response for availability");
  } catch (error) {
    console.error("Error fetching estimated availability:", error);
    // Fallback if AI fails
    return [
      { pharmacy: 'Tata 1mg', availability: 'In Stock', delivery: 'Same Day', rating: 4.7 },
      { pharmacy: 'Apollo Pharmacy', availability: 'Limited Stock', delivery: '2 Hours', rating: 4.5 },
      { pharmacy: 'PharmEasy', availability: 'In Stock', delivery: 'Tomorrow', rating: 4.6 }
    ];
  }
}
