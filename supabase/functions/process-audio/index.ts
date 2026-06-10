import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
    // Handle CORS preflight requests
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders })
    }

    try {
        const { audio_base64 } = await req.json()

        if (!audio_base64) {
            throw new Error('No audio file uploaded')
        }

        // Convert base64 to Blob for Sarvam
        // Note: Deno's fetch and FormData handle standard Blobs/Files
        const binaryStr = atob(audio_base64)
        const bytes = new Uint8Array(binaryStr.length)
        for (let i = 0; i < binaryStr.length; i++) {
            bytes[i] = binaryStr.charCodeAt(i)
        }
        const audioBlob = new Blob([bytes], { type: 'audio/webm' }) // Assuming webm from MediaRecorder

        console.log("Audio received, size:", audioBlob.size)

        // 1. Sarvam AI Speech-to-Text
        const sarvamFormData = new FormData()
        sarvamFormData.append('file', audioBlob, 'audio.webm')
        sarvamFormData.append('language_code', 'gu-IN')
        sarvamFormData.append('model', 'saarika:v2.5')

        console.log("Sending to Sarvam AI...")
        const sarvamRes = await fetch('https://api.sarvam.ai/speech-to-text', {
            method: 'POST',
            headers: {
                'api-subscription-key': Deno.env.get('SARVAM_API_KEY') ?? '',
            },
            body: sarvamFormData,
        })

        if (!sarvamRes.ok) {
            const err = await sarvamRes.text()
            console.error("Sarvam Error:", err)
            throw new Error(`Sarvam API failed: ${err}`)
        }

        const sarvamData = await sarvamRes.json()
        const transcript = sarvamData.transcript
        console.log("Transcript:", transcript)

        // 2. Gemini 1.5 Flash Intent Extraction
        const systemPrompt = `
      You are a financial clerk. Extract the following fields from the Gujarati transaction text:
      - entity: The person name (string)
      - amount: The amount (number)
      - type: 'credit' (if I received money/lidha) or 'debit' (if I gave money/aapya).
      
      Return ONLY raw JSON. No markdown, no "json" fence.
      Example: {"entity": "Ramesh", "amount": 500, "type": "credit"}
    `

        console.log("Sending to Gemini...")
        const geminiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${Deno.env.get('GEMINI_API_KEY')}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{ text: systemPrompt + `\n\nText: "${transcript}"` }]
                }]
            })
        })

        if (!geminiRes.ok) {
            const err = await geminiRes.text()
            console.error("Gemini Error:", err)
            throw new Error(`Gemini API failed: ${err}`)
        }

        const geminiData = await geminiRes.json()
        // Extract JSON string from Gemini response
        const rawText = geminiData.candidates[0].content.parts[0].text
        // Clean up typical LLM markdown hazards
        const jsonStr = rawText.replace(/```json/g, '').replace(/```/g, '').trim()
        const extraction = JSON.parse(jsonStr)

        return new Response(
            JSON.stringify({
                transcript,
                extraction
            }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 200,
            },
        )

    } catch (error) {
        console.error("Function Error:", error)
        return new Response(
            JSON.stringify({ error: error.message }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 400,
            },
        )
    }
})
