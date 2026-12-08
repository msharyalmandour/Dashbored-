import { useEffect, useState, type ReactNode } from "react";
import { ConfirmModal } from "./WesyModals";
import { tr } from "../../lib/i18n";

/* askConfirm(): بديل window.confirm بنافذة «المسرح». ترجع Promise<boolean>.
   ConfirmHost لازم يكون مركّب مرة وحدة (App). لو ما كان مركّب نرجع لـ window.confirm عشان ما يتعطل شي. */

export interface ConfirmOptions {
  title: string;
  sub?: ReactNode;
  name?: string;
  details?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  img?: string;
}

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };
let push: ((p: Pending) => void) | null = null;

export function askConfirm(opts: ConfirmOptions): Promise<boolean> {
  if (!push) return Promise.resolve(window.confirm(opts.title));
  return new Promise((resolve) => push!({ ...opts, resolve }));
}

export default function ConfirmHost() {
  const [cur, setCur] = useState<Pending | null>(null);
  useEffect(() => {
    push = (p) =>
      setCur((prev) => {
        prev?.resolve(false);
        return p;
      });
    return () => {
      push = null;
    };
  }, []);
  const done = (ok: boolean) => {
    cur?.resolve(ok);
    setCur(null);
  };
  if (!cur) return null;
  return (
    <ConfirmModal
      open
      onCancel={() => done(false)}
      onConfirm={() => done(true)}
      title={cur.title}
      sub={cur.sub}
      name={cur.name}
      details={cur.details}
      danger={cur.danger}
      img={cur.img}
      confirmLabel={cur.confirmLabel ?? (cur.danger ? tr("احذفوه نهائيًا") : tr("نكمل"))}
      cancelLabel={cur.cancelLabel}
    />
  );
}
