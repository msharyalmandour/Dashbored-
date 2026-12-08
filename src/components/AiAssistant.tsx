import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { ArrowRight, Bot, History, ImagePlus, MessageSquarePlus, Send, Wand2, Trash2, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabaseClient";
import { hasAiAccess } from "../lib/plans";
import { formatDateLong } from "../lib/date";
import { useAiConversations } from "../hooks/useAiConversations";
import AiLockedCard from "./AiLockedCard";
import ProjectAgentChat from "./ProjectAgentChat";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  imageDataUrl?: string;
}

interface PendingImage {
  dataUrl: string;
  mediaType: string;
}

type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } };

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const DEFAULT_IMAGE_PROMPT = "اشرح لي هذي الصورة";

const coachPrompts = [
  "وش أهم ٣ أشياء نسويها هالأسبوع؟",
  "قيّمي وضعنا: وين متأخرين وين ماشيين تمام؟",
  "مين عنده مهام متأخرة، وكيف نعيد التوازن؟",
  "جهّزيني لاجتماع الفريق الجاي",
];
const helpPrompts = [
  "وش الفرق بين Cross-sectional و Cohort Study؟",
  "اقترحي صياغة أوضح للفجوة البحثية عندنا",
];

function contentFor(m: ChatMessage): string | ContentBlock[] {
  if (!m.imageDataUrl) return m.content;
  const [header, base64Data] = m.imageDataUrl.split(",");
  const mediaType = header.match(/data:(.*);base64/)?.[1] ?? "image/jpeg";
  const blocks: ContentBlock[] = [
    { type: "image", source: { type: "base64", media_type: mediaType, data: base64Data ?? "" } },
  ];
  blocks.push({ type: "text", text: m.content || DEFAULT_IMAGE_PROMPT });
  return blocks;
}

/** مساعد بحثي عائم — يشتغل فقط بوضع Supabase الحقيقي عبر Edge Function
    (supabase/functions/ai-assist) عشان مفتاح Anthropic ما يظهر بالمتصفح.
    يقدر يفهم صور ترفعينها (زي سكرين شوت تعليمات المشرفة) مو بس نص. */
export default function AiAssistant() {
  const { mode, currentUser, team } = useAuth();
  const location = useLocation();
  const history = useAiConversations();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"chat" | "history">("chat");
  const [tab, setTab] = useState<"agent" | "coach">("agent");
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const aiOk = hasAiAccess(team);
  const canChat = mode === "supabase" && !!currentUser;

  useEffect(() => {
    if (open && canChat && aiOk && !history.loaded) history.refresh();
  }, [open, canChat, aiOk, history.loaded]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading, open, view]);

  if (!canChat || !currentUser) return null;

  const setActive = (id: string | null) => {
    activeIdRef.current = id;
    setActiveId(id);
  };

  const newChat = () => {
    setActive(null);
    setMessages([]);
    setError(null);
    setInput("");
    setPendingImage(null);
    setView("chat");
  };

  const openConversation = async (id: string) => {
    setActive(id);
    setError(null);
    setView("chat");
    const stored = await history.loadMessages(id);
    if (activeIdRef.current !== id) return;
    setMessages(
      stored.map((m) => ({
        role: m.role,
        content: m.hadImage ? `📷 (صورة مرفقة)\n${m.content}` : m.content,
      })),
    );
  };

  const removeConversation = async (id: string) => {
    await history.deleteConversation(id);
    if (activeIdRef.current === id) newChat();
  };

  const pickImage = () => fileInputRef.current?.click();

  const onImageSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("الملف لازم يكون صورة (JPG أو PNG مثلًا).");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("الصورة أكبر من 5 ميجا — جربي صورة أصغر.");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setPendingImage({ dataUrl: reader.result as string, mediaType: file.type });
    };
    reader.readAsDataURL(file);
  };

  const send = async (override?: string) => {
    const text = (override ?? input).trim();
    if ((!text && !pendingImage) || loading) return;
    setError(null);
    const userMessage: ChatMessage = { role: "user", content: text, imageDataUrl: pendingImage?.dataUrl };
    const next = [...messages, userMessage];
    setMessages(next);
    setInput("");
    setPendingImage(null);
    setLoading(true);

    let convId = activeIdRef.current;
    if (!convId) {
      convId = await history.createConversation(currentUser.id, text || DEFAULT_IMAGE_PROMPT);
      if (convId) setActive(convId);
    }
    if (convId) {
      void history.saveMessage(convId, {
        role: "user",
        content: text || DEFAULT_IMAGE_PROMPT,
        hadImage: !!userMessage.imageDataUrl,
      });
    }
    const sentIn = convId;

    const { data, error: fnError } = await supabase!.functions.invoke("ai-assist", {
      body: {
        action: "chat",
        page: location.pathname,
        messages: next.map((m) => ({ role: m.role, content: contentFor(m) })),
      },
    });

    setLoading(false);
    const stillHere = activeIdRef.current === sentIn;
    if (fnError || data?.error) {
      if (stillHere) setError("ما وصل الرد — تأكدي من اتصالك بالإنترنت وحاولي ترسلين سؤالك مرة ثانية.");
      return;
    }
    if (sentIn) void history.saveMessage(sentIn, { role: "assistant", content: data.text, hadImage: false });
    if (stillHere) setMessages((prev) => [...prev, { role: "assistant", content: data.text }]);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={`fixed bottom-20 start-4 z-40 flex h-14 w-14 md:bottom-6 md:start-6 items-center justify-center rounded-full bg-[#0c0c0c] text-[#3c62b4] ring-1 ring-white/10 transition-transform animate-[orb-pulse_3.2s_ease-in-out_infinite] hover:scale-105 motion-reduce:animate-none print:hidden ${open ? "hidden" : ""}`}
        title="الوكيل والكوتش"
      >
        <span className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-br from-[#3250a9]/25 via-transparent to-transparent" />
        <Bot size={24} className="relative" />
      </button>
      {open && (
        <div className="fixed inset-y-0 start-0 z-40 flex w-full max-w-sm flex-col border-e border-brand-100/50 bg-paper/75 shadow-2xl backdrop-blur-2xl backdrop-saturate-150">
          <p className="p-4 text-sm">المساعد رجع مؤقتًا حتى ما ينكسر الموقع.</p>
        </div>
      )}
    </>
  );
}
