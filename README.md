# Hisab Voice 🎙️💼

**Hisab Voice** is a voice-first, AI-powered bookkeeping and ledger web application built for local businesses. It allows shopkeepers and merchants to maintain their record books (Hisab/Khata) by simply speaking in their regional language.

Currently optimized for **Gujarati (gu-IN)** transcription, the app listens to spoken phrases (e.g., *"રમેશને ૫૦૦ રૂપિયા આપ્યા"*), automatically transcribes it, extracts the accounting intent, and updates the ledger in real-time.

---

## 🚀 Features

- **Voice-First Data Entry**: Record entries hands-free by speaking in Gujarati.
- **AI-Powered Intent Extraction**: Transcribes voice commands and extracts the target person, transaction amount, and transaction type (Debit/Credit).
- **Validation Modal**: A quick verification window to review and adjust extracted data before saving it to the database.
- **Dynamic Bookkeeping Dashboard**:
  - **Net Balance**: Instant overview of what you owe or have.
  - **Total Received (Credit)** and **Total Given (Debit)** summaries.
  - **Recent Transactions Ledger** with easy deletion and settlement.
- **Customer Record Book**:
  - Track customer contact information.
  - Set trust status classifications (**Good Customer**, **Neutral**, **High Risk**).
- **WhatsApp Reminders**: One-click sharing to send transaction notifications or payment reminders to customers.
- **Auto-Calculating Database**: Automatic balance calculations via a PostgreSQL database trigger, keeping ledger balances mathematically in sync.

---

## 🛠️ Tech Stack

- **Frontend Framework**: Next.js 15+ (App Router, Tailwind CSS, TypeScript)
- **Database & Backend Services**: Supabase (PostgreSQL)
- **Speech-to-Text (STT) Service**: [Sarvam AI](https://www.sarvam.ai/) (`saarika:v2.5` model optimized for Indian languages)
- **Intent Extraction Engine**: [Groq SDK](https://groq.com/) (LLM reasoning to parse unstructured Gujarati transcriptions into strict transaction JSON schemas)
- **Icons**: Lucide React

---

## 🏗️ Architecture Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend as Next.js Web App
    participant API as Next.js Route (/api/process-audio)
    participant Sarvam as Sarvam AI (STT)
    participant Groq as Groq AI (Intent Parse)
    participant DB as Supabase DB

    User->>Frontend: Records Voice Command (Gujarati)
    Frontend->>API: Send Audio (Base64)
    API->>Sarvam: Transcribe WebM Audio (gu-IN)
    Sarvam-->>API: Return Transcript Text
    API->>Groq: Parse Transcript (Context Prompt)
    Groq-->>API: Return JSON { entity, amount, type }
    API-->>Frontend: Return Extracted Data
    Frontend->>User: Show Validation Modal
    User->>Frontend: Confirm & Save
    Frontend->>DB: Write Customer & Transaction Records
    DB-->>DB: Execute trigger to update total_balance
    DB-->>Frontend: Success Response
    Frontend->>User: Refresh Ledger UI
```

---

## 💾 Database Schema Setup

Run the following SQL commands in your **Supabase SQL Editor** to set up the necessary tables, relations, and auto-calculating triggers:

```sql
-- Customers Table
CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    phone TEXT,
    trust_status TEXT DEFAULT 'neutral' CHECK (trust_status IN ('neutral', 'reliable', 'risky')),
    total_balance DECIMAL DEFAULT 0,
    user_id UUID REFERENCES auth.users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Transactions Table
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
    amount DECIMAL NOT NULL,
    type TEXT CHECK (type IN ('credit', 'debit')),
    raw_transcript TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Disable RLS for public testing (MVP mode). 
-- Enable and configure policies when moving to production with Auth.
ALTER TABLE customers DISABLE ROW LEVEL SECURITY;
ALTER TABLE transactions DISABLE ROW LEVEL SECURITY;

-- Trigger: Automatically calculate and update customer total_balance
CREATE OR REPLACE FUNCTION update_customer_balance()
RETURNS TRIGGER AS $$
BEGIN
    -- Debit (+) customer owes you, Credit (-) you owe customer / payment received
    UPDATE customers
    SET total_balance = 
        COALESCE((SELECT SUM(amount) FROM transactions WHERE customer_id = id AND type = 'debit'), 0) -
        COALESCE((SELECT SUM(amount) FROM transactions WHERE customer_id = id AND type = 'credit'), 0)
    WHERE id = COALESCE(NEW.customer_id, OLD.customer_id);
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_customer_balance ON transactions;
CREATE TRIGGER trg_update_customer_balance
AFTER INSERT OR UPDATE OR DELETE ON transactions
FOR EACH ROW
EXECUTE FUNCTION update_customer_balance();
```

---

## ⚙️ Environment Configuration

Create a `.env.local` file in the root of the project with the following configuration:

```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# AI API Keys
SARVAM_API_KEY=your_sarvam_ai_api_key
GROQ_API_KEY=your_groq_api_key
```

---

## 🚀 Running the App Locally

1. **Clone the Repository:**
   ```bash
   git clone https://github.com/your-username/hisab-voice.git
   cd hisab-voice
   ```

2. **Install Dependencies:**
   ```bash
   npm install
   ```

3. **Run the Development Server:**
   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your web browser.

---

## 💡 How Voice Bookkeeping Works

The underlying LLM system understands natural bookkeeping phrasing. In Gujarati:
- **Debit / Udhar (ઉધાર):** Using terms like *"આપ્યા"* (gave), *"દીધા"* (lent), or *"લેવાના"* (receivable) registers a debit, indicating the customer owes you money.
- **Credit / Jama (જમા):** Using terms like *"લીધા"* (received), *"મળ્યા"* (got), or *"જમા"* (deposit) registers a credit, indicating payment received from the customer.

**Example Phrases:**
- *"રમેશભાઈ ને ૫૦૦ રૂપિયા ઉધાર આપ્યા"* (Debited ₹500 to Ramesh)
- *"હિતેશ પાસેથી ૨૦૦ રૂપિયા જમા મળ્યા"* (Credited ₹200 from Hitesh)
