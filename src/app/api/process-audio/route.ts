import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { audio_base64 } = body;

        if (!audio_base64) {
            return NextResponse.json({ error: 'No audio file uploaded' }, { status: 400 });
        }

        // Convert base64 to Blob/Buffer
        const buffer = Buffer.from(audio_base64, 'base64');
        const audioBlob = new Blob([buffer], { type: 'audio/webm' });

        console.log("Audio received, size:", audioBlob.size);

        // 1. Sarvam AI Speech-to-Text
        const sarvamFormData = new FormData();
        sarvamFormData.append('file', audioBlob, 'audio.webm');
        sarvamFormData.append('language_code', 'gu-IN');
        sarvamFormData.append('model', 'saarika:v2.5');

        console.log("Sending to Sarvam AI...");
        const sarvamApiKey = process.env.SARVAM_API_KEY;
        if (!sarvamApiKey) throw new Error('SARVAM_API_KEY not configured');

        const sarvamRes = await fetch('https://api.sarvam.ai/speech-to-text', {
            method: 'POST',
            headers: {
                'api-subscription-key': sarvamApiKey,
            },
            body: sarvamFormData,
        });

        if (!sarvamRes.ok) {
            const err = await sarvamRes.text();
            console.error("Sarvam Error:", err);
            return NextResponse.json({ error: `Sarvam API failed: ${err}` }, { status: 500 });
        }

        const sarvamData = await sarvamRes.json();
        const transcript = sarvamData.transcript;
        console.log("Transcript:", transcript);

        // 2. Groq (via SDK) Intent Extraction
        const systemPrompt = `
      You are a professional Gujarati accountant/bookkeeper. Analyze the transaction text and extract:
      - entity: Name of the person (Party).
      - amount: The amount (number).
      - type: 'credit' or 'debit' based on the specific accounting action from the user's perspective.
      
      RULES FOR TYPE:
      1. **CREDIT (JAMA)**:
         - Keywords: "lidha" (received), "malyra" (got), "aavya" (came), "jama" (deposit).
         - Meaning: Cash came IN from the party. The party gave money.
      
      2. **DEBIT (UDHAR)**:
         - Keywords: "aapya" (gave), "didha" (gave), "levana che" (need to take/receivable), "magvana che" (demand), "udhar" (loaned).
         - Context: "levana che" implies the party OWES money (Receivable Asset). In Hisab/Khata, this creates a DEBIT balance for the party.
         - Meaning: Cash went OUT or an obligation was created for the party to pay.
      
      Return ONLY valid JSON.
      Example: {"entity": "Ramesh", "amount": 500, "type": "debit"}
    `;

        const groqApiKey = process.env.GROQ_API_KEY;
        if (!groqApiKey) throw new Error('GROQ_API_KEY not configured');

        console.log("Sending to Groq (SDK)...");

        // Lazy import or assume it's available since we are in API route context where we can use imports at top level usually,
        // but here I'll stick to variable instantiation.
        const Groq = require('groq-sdk');
        const groq = new Groq({ apiKey: groqApiKey });

        const chatCompletion = await groq.chat.completions.create({
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: `Text: "${transcript}"` }
            ],
            model: "openai/gpt-oss-120b", // User specified model
            temperature: 0,
            response_format: { type: "json_object" },
            stream: false
        });

        const content = chatCompletion.choices[0]?.message?.content || "{}";
        console.log("Groq Response:", content);

        let extraction = JSON.parse(content);

        // Normalize keys just in case (e.g. Entity -> entity)
        const normalizedExtraction = {
            entity: extraction.entity || extraction.Entity || extraction.PERSON || "",
            amount: extraction.amount || extraction.Amount || extraction.AMOUNT || 0,
            type: extraction.type || extraction.Type || extraction.TYPE || "debit"
        };

        return NextResponse.json({
            transcript,
            extraction: normalizedExtraction
        });
    } catch (error: any) {
        console.error("API Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
