import { WSpin } from "./brand/WLogo";
import { useRef, useState, type DragEvent } from "react";
import { AlertTriangle, Check, Paperclip } from "lucide-react";
import clsx from "clsx";
import { useAuth } from "../context/AuthContext";
import type { FileItem } from "../data/types";
import { g, isFemaleUser } from "../lib/gender";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { tr } from "../lib/i18n";
import Pond from "./hero/Pond";
import "../styles/files26.css";

type Kind = FileItem["kind"];
type AttachState = "idle" | "dragging" | "uploading" | "done" | "error";

export interface AttachedFileMeta {
  name: string;
  size: string;
  kind: Kind;
  /** رابط الملف الحقيقي بدرايف — موجود فقط لما يكون الرفع حقيقي (وضع Supabase) */
  driveViewLink?: string;
  driveFileId?: string;
  /** id الصف الحقيقي بجدول files — موجود فقط لما يكون الرفع حقيقي */
  fileRowId?: string;
}

function detectKind(file: File): Kind {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return "pdf";
  if (["doc", "docx"].includes(ext)) return "doc";
  if (["xls", "xlsx", "csv"].includes(ext)) return "sheet";
  if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext) || file.type.startsWith("image/")) {
    return "image";
  }
  return "doc";
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FileAttach({
  onAttach,
  label,
  compact = false,
  category = "general",
  buttonClassName,
}: {
  onAttach: (meta: AttachedFileMeta) => void;
  label?: string;
  compact?: boolean;
  /** يستبدل شكل زر الوضع المختصر (مثلًا زر زجاجي بصفحات v3) */
  buttonClassName?: string;
  category?: "general" | "ethical-approval";
}) {
  const { currentUser } = useAuth();
  const isFemale = isFemaleUser(currentUser);
  const [state, setState] = useState<AttachState>("idle");
  const inputRef = useRef<HTMLInputElement>(null);

  const defaultLabel = g(isFemale, tr("أرفقي ملف"), tr("أرفق ملف"));
  const btnLabel = label ?? defaultLabel;

  const handleFile = async (file: File) => {
    setState("uploading");

    // بوضع العرض التجريبي (بدون Supabase) ما فيه مجلد Drive حقيقي نرفع له —
    // نبقي المحاكاة القديمة فقط لهذا الوضع
    if (!isSupabaseConfigured || !supabase) {
      window.setTimeout(() => {
        onAttach({ name: file.name, size: formatSize(file.size), kind: detectKind(file) });
        setState("done");
        window.setTimeout(() => setState("idle"), 1400);
      }, 650);
      return;
    }

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("category", category);
      const { data, error } = await supabase.functions.invoke("drive-upload", { body: formData });
      const uploaded = data?.file as
        | { id?: string; drive_view_link?: string; drive_file_id?: string }
        | undefined;
      if (error || !uploaded) {
        setState("error");
        window.setTimeout(() => setState("idle"), 2200);
        return;
      }
      onAttach({
        name: file.name,
        size: formatSize(file.size),
        kind: detectKind(file),
        driveViewLink: uploaded.drive_view_link,
        driveFileId: uploaded.drive_file_id,
        fileRowId: uploaded.id,
      });
      setState("done");
      window.setTimeout(() => setState("idle"), 1400);
    } catch {
      setState("error");
      window.setTimeout(() => setState("idle"), 2200);
    }
  };

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setState("idle");
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  if (compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => state !== "uploading" && inputRef.current?.click()}
          disabled={state === "uploading"}
          className={buttonClassName ?? clsx(
            "flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all",
            state === "done"
              ? "bg-brand-500 text-white"
              : state === "error"
                ? "bg-rose-50 text-rose-600"
                : "bg-surface-muted text-brand-950/60 hover:bg-brand-50 hover:text-brand-700",
          )}
        >
          {state === "uploading" ? (
            <WSpin size={14} />
          ) : state === "done" ? (
            <Check size={14} />
          ) : state === "error" ? (
            <AlertTriangle size={14} />
          ) : (
            <Paperclip size={14} />
          )}
          {state === "uploading"
            ? g(isFemale, tr("جاري الإرفاق..."), tr("جاري الإرفاق..."))
            : state === "done"
              ? tr("تم الإرفاق")
              : state === "error"
                ? tr("فشل الرفع — حاول ثانية")
                : btnLabel}
        </button>
        <input ref={inputRef} type="file" className="hidden" onChange={onInputChange} />
      </>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (state !== "uploading") setState("dragging");
      }}
      onDragLeave={() => setState((s) => (s === "dragging" ? "idle" : s))}
      onDrop={onDrop}
      className="upz has-pond"
      data-state={state}
    >
      <Pond />
      {/* ورق وصور تنزل للمجلد: تطلع مرة، وتتحرك وقت السحب والرفع */}
      <div className="upz-s" aria-hidden>
        <i className="a"><s /><s /><s /></i>
        <i className="b"><svg viewBox="0 0 60 60"><circle cx="42" cy="17" r="7" fill="var(--wx-blue-light)" /><path d="M4 54 22 26l12 16 7-8 15 20z" fill="#2F6BFF" /></svg></i>
        <i className="c"><s /><s /><s /><s /></i>
        <i className="d"><u /><u /><u /></i>
        <svg className="f" viewBox="0 0 220 130"><path d="M6 26q0-14 14-14h56l18 18h108q12 0 12 12v76H6z" fill="#8FB4F5" /><path className="lid" d="M2 58q-1-12 11-12h194q12 0 11 12l-8 60q-1 10-12 10H22q-11 0-12-10z" fill="#fff" /></svg>
      </div>
      <div className="upz-t">
        <b role="status">
          {state === "uploading"
            ? tr("جاري الإرفاق...")
            : state === "done"
              ? tr("تم الإرفاق بنجاح!")
              : state === "error"
                ? tr("فشل الرفع لدرايف — حاول مرة ثانية")
                : state === "dragging"
                  ? tr("اتركه هنا")
                  : tr("ارموا ملفكم هنا")}
        </b>
        <button type="button" className="hbtn" disabled={state === "uploading"} onClick={() => inputRef.current?.click()}>{tr("اختاروا ملف")}</button>
      </div>
      <input ref={inputRef} type="file" className="hidden" onChange={onInputChange} aria-label={btnLabel} tabIndex={-1} />
    </div>
  );
}
