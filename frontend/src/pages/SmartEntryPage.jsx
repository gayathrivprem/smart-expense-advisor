import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Mic, MicOff, Sparkles } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { formatDate, formatINR, getErrorMessage } from "../utils/format";
import { MagneticButton } from "../components/CursorEffects";
import { ErrorBanner } from "../components/StateViews";

const SAMPLE_PROMPTS = [
  "Paid 1200 for petrol yesterday",
  "Spent ₹450 on lunch at restaurant today",
  "Bought groceries for 1850",
  "Electricity bill payment",
];

function getSpeechRecognition() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export default function SmartEntryPage() {
  const { showToast } = useToast();
  const [text, setText] = useState("");
  const [categories, setCategories] = useState([]);
  const [parsed, setParsed] = useState(null);

  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");

  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");

  const recognitionRef = useRef(null);
  const speechSupported = Boolean(getSpeechRecognition());

  useEffect(() => {
    api
      .get("/categories")
      .then((res) => setCategories(res.data))
      .catch((err) => setError(getErrorMessage(err, "Failed to load categories.")));

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const analyzeSentence = async (sentenceText) => {
    const cleaned = sentenceText.trim();
    if (!cleaned) return;
    setError("");
    setAnalyzing(true);
    try {
      const res = await api.post("/smart-entry/parse", { text: cleaned });
      const data = res.data;
      setParsed(data);
      setAmount(data.amount !== null && data.amount !== undefined ? String(data.amount) : "");
      setCategoryId(String(data.predicted_category_id));
      setDescription(data.description);
      setDate(data.date);
    } catch (err) {
      setError(getErrorMessage(err, "Could not analyze sentence."));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    await analyzeSentence(text);
  };

  const handleVoiceToggle = () => {
    const SpeechRec = getSpeechRecognition();
    if (!SpeechRec) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    setError("");
    const recognition = new SpeechRec();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = (event) => {
      setListening(false);
      if (event.error !== "aborted") {
        setError(`Voice input error: ${event.error}. Please try again or type your expense.`);
      }
    };
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setText(transcript);
        analyzeSentence(transcript);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleConfirmSave = async (e) => {
    e.preventDefault();
    setError("");
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setError("Amount is required. Please enter a valid amount greater than ₹0.");
      return;
    }

    setSaving(true);
    try {
      const res = await api.post("/expenses", {
        amount: numAmount,
        category_id: Number(categoryId),
        description: description.trim(),
        date,
      });
      const chosenCat = categories.find((c) => c.id === Number(categoryId))?.name || "selected";
      if (res.headers?.["x-offline-queued"] === "true") {
        showToast("Saved offline — will sync automatically when back online.", "info");
      } else {
        showToast(`Saved ${formatINR(numAmount)} under ${chosenCat} (${formatDate(date)}).`, "success");
      }
      window.dispatchEvent(new Event("expense-updated"));
      setText("");
      setParsed(null);
      setAmount("");
      setDescription("");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save expense."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Smart Entry</h1>
          <p className="text-sm text-slate-500">
            Type{speechSupported ? " or speak" : ""} a sentence and let TF-IDF + Logistic Regression extract details and predict the category.
          </p>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      <form
        onSubmit={handleAnalyze}
        className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-4"
      >
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Describe your expense
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              required
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder='e.g. "Paid 1200 for petrol yesterday"'
              className="flex-1 px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {speechSupported && (
              <button
                type="button"
                onClick={handleVoiceToggle}
                title={listening ? "Stop voice input" : "Speak expense"}
                aria-label={listening ? "Stop voice input" : "Speak expense"}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 border text-sm font-medium rounded-lg shrink-0 ${
                  listening
                    ? "bg-red-50 border-red-300 text-red-700"
                    : "bg-white border-slate-300 hover:bg-slate-50 text-slate-700"
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{listening ? "Listening..." : "Voice"}</span>
              </button>
            )}
            <MagneticButton
              type="submit"
              disabled={analyzing}
              spotlightColor="rgba(191, 219, 254, 0.35)"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>{analyzing ? "Analyzing..." : "Analyze"}</span>
            </MagneticButton>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Try:</span>
          {SAMPLE_PROMPTS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setText(sample)}
              className="text-xs px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md"
            >
              {sample}
            </button>
          ))}
        </div>
      </form>

      <AnimatePresence>
        {parsed && (
          <motion.form
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: "easeOut" }}
            onSubmit={handleConfirmSave}
            className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Confirm Extracted Expense</h2>
                <p className="text-xs text-slate-600 mt-0.5">{parsed.message}</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 self-start">
                Confidence: {(parsed.confidence * 100).toFixed(0)}%
              </span>
            </div>

            {parsed.amount_missing && (
              <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg px-3.5 py-2.5 text-xs font-medium">
                Amount was missing from your sentence. Please enter the amount in ₹ below.
              </div>
            )}

            {parsed.needs_confirmation && !parsed.amount_missing && (
              <div className="bg-slate-100 border border-slate-300 text-slate-800 rounded-lg px-3.5 py-2.5 text-xs font-medium">
                Low confidence prediction — defaulted to &quot;{parsed.predicted_category}&quot;. Please verify or change the category before saving.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Amount (₹) {parsed.amount_missing && <span className="text-red-600">*Required</span>}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="1"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Enter amount in ₹"
                  className={`w-full min-h-[44px] px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                    parsed.amount_missing ? "border-red-400 bg-red-50/40" : "border-slate-300"
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Category (Predicted: {parsed.predicted_category})
                </label>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Date ({formatDate(date)})
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <MagneticButton
                type="submit"
                disabled={saving}
                spotlightColor="rgba(191, 219, 254, 0.35)"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
              >
                <Check className="w-4 h-4" />
                <span>{saving ? "Saving..." : "Confirm & Save Expense"}</span>
              </MagneticButton>
              <button
                type="button"
                onClick={() => setParsed(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg"
              >
                Discard
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
