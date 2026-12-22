import { createContext } from "react";

/** مكان أرقام الصفحة داخل صورتها، ومكان أزرارها */
export const HeroSlots = createContext<{ data: HTMLElement | null; acts: HTMLElement | null }>({ data: null, acts: null });
