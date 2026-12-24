import { useEffect, useState } from "react";
import LuxGift from "./LuxGift";
import { calm } from "../brand/pixels";

/** هدية كرت التجربة: توصل مقفلة، وبعد لحظة تنفتح لحالها ويطلع الرقم من النور */
export default function GiftArt({ n }: { n: string }) {
  const [open, setOpen] = useState(calm);
  useEffect(() => {
    const t = setTimeout(() => setOpen(true), 1300);
    return () => clearTimeout(t);
  }, []);
  return <span className={`ga${open ? " open" : ""}`} aria-hidden><LuxGift open={open} /><b>{n}</b></span>;
}
