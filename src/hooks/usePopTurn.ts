import { useEffect, useRef, useState } from "react";

/* الكروت اللي تطلع لحالها تمشي بالدور: وحدة بس على الشاشة، وما تطلع فوق كرت مفتوح ولا اجتماع ولا وأنتم تكتبون. */
let holder: symbol | null = null;
let shown = 0;
/** كم كرت طلع لحاله من فتح الموقع */
export const popsShown = () => shown;

const busy = () => {
  const on = document.activeElement;
  return !!document.querySelector('[aria-modal="true"], .wc-scrim, .mt-page') || !!on?.matches("input, textarea, [contenteditable='true']");
};

export function usePopTurn(want: boolean, wait = 0): boolean {
  const me = useRef(Symbol());
  const [mine, setMine] = useState(false);
  useEffect(() => {
    if (!want) return;
    const id = me.current;
    const from = Date.now();
    const t = setInterval(() => {
      if (holder || Date.now() - from < wait || busy()) return;
      clearInterval(t);
      holder = id;
      shown += 1;
      setMine(true);
    }, 400);
    return () => {
      clearInterval(t);
      if (holder === id) holder = null;
      setMine(false);
    };
  }, [want, wait]);
  return want && mine;
}
