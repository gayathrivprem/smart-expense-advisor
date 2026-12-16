import { useState } from "react";
import { motion } from "framer-motion";
import { MessageSquare, Send } from "lucide-react";
import api from "../api/client";
import { getErrorMessage } from "../utils/format";
import { MagneticButton } from "../components/CursorEffects";
import { ErrorBanner } from "../components/StateViews";

const QUICK_QUESTIONS = [
  "How much did I spend this month?",
  "Which category is highest?",
  "How much can I save?",
  "What is my predicted expense?",
  "How can I reduce expenses?",
];

export default function AdvisorPage() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hello! Ask me about your monthly spending, top category, savings capacity, predicted expense, or ways to reduce costs. All figures are calculated directly from your records.",
      disclaimer: "General budgeting guidance only — not investment, tax, or legal advice.",
    },
  ]);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const sendQuestion = async (qText) => {
    const trimmed = qText.trim();
    if (!trimmed || sending) return;
    setError("");
    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setQuestion("");
    setSending(true);

    try {
      const res = await api.post("/advisor/chat", { question: trimmed });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: res.data.answer,
          disclaimer: res.data.disclaimer,
        },
      ]);
    } catch (err) {
      setError(getErrorMessage(err, "Advisor could not answer right now."));
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuestion(question);
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
          <MessageSquare className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Financial Advisor Chat</h1>
          <p className="text-sm text-slate-500">
            Rule-based intent matching with numbers calculated live from your database.
          </p>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      <div className="flex flex-wrap gap-2">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => sendQuestion(q)}
            disabled={sending}
            className="text-xs px-3 py-1.5 bg-white border border-slate-300 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 text-slate-800 rounded-lg shadow-xs"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col h-[460px]">
        <div className="flex-1 p-5 overflow-y-auto space-y-4">
          {messages.map((msg, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-sm ${
                  msg.role === "user"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-900 border border-slate-200"
                }`}
              >
                <p className="leading-relaxed">{msg.text}</p>
                {msg.disclaimer && (
                  <p className="text-[11px] text-slate-500 mt-2 pt-1.5 border-t border-slate-200">
                    {msg.disclaimer}
                  </p>
                )}
              </div>
            </motion.div>
          ))}
          {sending && (
            <div className="text-xs text-slate-500">Calculating from your financial records...</div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-200 p-3 flex items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a budgeting question..."
            className="flex-1 px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <MagneticButton
            type="submit"
            disabled={sending || !question.trim()}
            spotlightColor="rgba(191, 219, 254, 0.35)"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
          >
            <Send className="w-4 h-4" />
            <span>Ask</span>
          </MagneticButton>
        </form>
      </div>
    </div>
  );
}
