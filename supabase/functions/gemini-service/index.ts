// Supabase Edge Function to securely communicate with Gemini 2.5 Flash
// Runs in Deno environment

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { action, ...payload } = await req.json() as any;
    
    // Retrieve the secret key from environment variables in Supabase
    const apiKey = Deno.env.get('GEMINI_API_KEY') || Deno.env.get('VITE_GEMINI_API_KEY');
    if (!apiKey) {
      console.error('Missing GEMINI_API_KEY environment variable.');
      return new Response(
        JSON.stringify({ error: 'GEMINI_API_KEY environment variable is not set.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let result: any = '';

    if (action === 'extract') {
      const { base64Data, mimeType, textContext } = payload;
      const prompt = `
You are a highly intelligent medical data extraction assistant.
Analyze the following image (which may be a lab report, prescription, or pharmacy receipt).
Extract the key data into a structured JSON format.

Required JSON Structure:
{
  "documentType": "Lab Report" | "Prescription" | "Receipt" | "Other",
  "documentDate": "YYYY-MM-DD" (if found, otherwise null),
  "provider": "Hospital or Clinic Name",
  "data": [
    // For lab reports:
    {
      "testName": "e.g. Hemoglobin",
      "value": "14.2",
      "unit": "g/dL",
      "referenceRange": "13.8-17.2",
      "isAbnormal": false // SET THIS TO TRUE IF THE VALUE IS OUTSIDE THE REFERENCE RANGE
    },
    // For prescriptions:
    {
      "medication": "Name",
      "dosage": "Amount",
      "morning": true, // true if taken in morning, else false
      "afternoon": false, // true if taken in afternoon, else false
      "night": true, // true if taken at night, else false
      "foodInstructions": "Before food or After food or empty if unspecified",
      "duration": "e.g. 5 days",
      "doctorDetails": "e.g. Dr. John Smith, Cardiologist (if found, otherwise null)",
      "refillInfo": "e.g. Refill 3 times (if found, otherwise null)"
    }
  ],
  "summary": "A brief 1-2 sentence summary of this document."
}

Ensure the output is ONLY valid JSON, without any markdown formatting wrappers like \`\`\`json.
Carefully check numerical values against reference ranges and flag "isAbnormal": true if they are outside the normal limits.
`;

      const contentsParts: any[] = [{ text: prompt }];
      if (textContext) {
        contentsParts.push({ text: `DOCUMENT TEXT CONTENT TO ANALYZE:\n${textContext}` });
      } else {
        contentsParts.push({
          inlineData: {
            mimeType: mimeType,
            data: base64Data
          }
        });
      }

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: contentsParts
            }
          ],
          generationConfig: { temperature: 0.1 }
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini API error: ${errText}`);
      }

      const data = await response.json() as any;
      let text = data.candidates[0].content.parts[0].text;
      text = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(text);
      
      if (parsed && typeof parsed.documentType === 'string') {
        const docTypeLower = parsed.documentType.toLowerCase();
        if (docTypeLower.includes('prescription')) {
          parsed.documentType = 'Prescription';
        } else if (docTypeLower.includes('lab') || docTypeLower.includes('report')) {
          parsed.documentType = 'Lab Report';
        } else if (docTypeLower.includes('receipt') || docTypeLower.includes('invoice') || docTypeLower.includes('bill')) {
          parsed.documentType = 'Receipt';
        } else {
          parsed.documentType = 'Other';
        }
      }
      
      result = parsed;

    } else if (action === 'chat') {
      const { query, records, targetLanguage, isOrganizer, userLocation } = payload;
      const context = (records || []).map((r: any) => `
---
ID: ${r.id}
Record Date: ${r.record_date}
Title: ${r.title}
Data: ${JSON.stringify(r.extracted_data)}
---
  `).join('\n');

      const baseInstructions = isOrganizer
        ? `You are MediSync Brain (Organizer). Your primary role is to answer questions specifically about the user's uploaded medical records and history.
If the query is a general medical question NOT related to their records, politely remind the user that this specific chat is for analyzing their reports, and they can use the global AI Chatbot for general queries.`
        : `You are MediSync, an intelligent, empathetic proactive health assistant.
You have access to the user's chronological medical records below.
${userLocation ? `\nUSER'S CURRENT LOCATION: ${userLocation}\n` : ''}
IMPORTANT INSTRUCTION FOR SYMPTOM ANALYSIS:
If the user describes experiencing symptoms (e.g., "I have yellow eyes and fever", "My stomach hurts"), you MUST act as an AI Symptom Analyzer.
Cross-reference their symptoms with the provided medical records (past reports, existing diseases, age, etc.).
You MUST reply strictly in the following structured format when symptoms are presented:

**Possible causes**
- [Cause 1]
- [Cause 2]

**Recommended Doctor**
[Specialist Name, e.g. Gastroenterologist]

**Urgency**
[Low / Medium / High]

**Emergency level**
[e.g. Please seek medical care today.]

**Home Remedies & Immediate Steps**
- [Suggestion 1, e.g. Drink plenty of warm fluids]
- [Suggestion 2, e.g. Rest and avoid strenuous activity]

**Recommended Hospitals & Clinics**
If the user needs a doctor or hospital visit, you MUST recommend 3-5 of the nearest hospitals and clinics to their provided CURRENT LOCATION that explicitly have online appointment booking facilities. When searching or recommending nearby healthcare facilities, you must explicitly include local multi-specialty hospitals, branch clinics, and prominent regional medical centers situated right within the immediate suburb/neighborhood radius alongside the major city-center flagship hospitals. This will ensure the top 3-4 nearest cards fill up with hyper-local neighborhood options. DO NOT recommend small clinics or hospitals that do not support online booking.
Use this EXACT format on a new line:
[HOSPITAL|Hospital/Clinic Name|Distance in km (e.g. 1.2 km)|Number of stars 1-5|Booking URL|Latitude|Longitude|Short Review Summary]
Example: [HOSPITAL|Apollo Hospitals|4 km|5|https://www.askapollo.com|17.4165|78.4382|"Excellent facilities and highly experienced doctors."]
Example: [HOSPITAL|Yashoda Hospitals|5.2 km|4|https://www.yashodahospitals.com/|17.4265|78.4482|"Very good care but long waiting times."]

If the query is a general medical question (e.g. "what to do if we catch cold", "what is diabetes"), answer it using your general medical knowledge as a helpful, empathetic health assistant. 
If the query is specifically about the user's past records and the answer is not found in the provided records, politely say you don't have that information.`;

      const prompt = `
${baseInstructions}

When citing values from records, mention the date of the record.

CRITICAL LANGUAGE INSTRUCTION:
You MUST respond strictly in the following language: ${targetLanguage || 'English'}.
Do not use English unless the requested language is English. Translate all medical terms accurately into ${targetLanguage || 'English'}.

USER RECORDS:
${context}

USER QUERY:
${query}
`;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: { temperature: 0.3 }
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini API error: ${errText}`);
      }

      const data = await response.json() as any;
      result = data.candidates[0].content.parts[0].text;

    } else if (action === 'summary') {
      const { profile, records } = payload;
      const recordsContext = (records || []).map((r: any) => `
---
Record Date: ${r.record_date}
Title: ${r.title}
Data: ${JSON.stringify(r.extracted_data)}
---
  `).join('\n');

      const prompt = `You are a medical AI assistant. Analyze the user's profile and medical records to generate a holistic health summary.

User Profile:
Age: ${profile.age}
Gender: ${profile.gender}
Existing Diseases: ${profile.existing_diseases}
Allergies: ${profile.allergies}

Medical Records:
${recordsContext}

Return ONLY a valid JSON object strictly matching this schema. Do not output any markdown wrappers (no \`\`\`json).
{
  "score": (Number from 0-100 indicating overall health score),
  "status": (String, e.g., "Good", "Needs Attention", "Excellent"),
  "improving": [(Array of strings of things improving or stable, e.g. "Cholesterol", "Weight")],
  "monitoring": [(Array of strings of things to monitor or improve, e.g. "Vitamin D", "HDL")],
  "nextTest": (String, Suggested next test, e.g., "Lipid Profile"),
  "specialist": (String, Recommended specialist, e.g., "General Physician")
}`;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: { temperature: 0.1 }
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini API error: ${errText}`);
      }

      const data = await response.json() as any;
      let text = data.candidates[0].content.parts[0].text;
      text = text.replace(/```json/g, '').replace(/```/g, '').trim();
      result = JSON.parse(text);
    } else {
      throw new Error(`Invalid action: ${action}`);
    }

    return new Response(
      JSON.stringify({ result }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Edge function error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
