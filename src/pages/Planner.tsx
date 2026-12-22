import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import PlannerSheet from "../components/PlannerSheet";
import Timeline from "./Timeline";

/** /planner = الجدول الزمني وفوقه كرت المخطط (طلب المالك 2026-12-22) */
export default function Planner() {
  const navigate = useNavigate();
  const close = useCallback(() => navigate("/timeline", { replace: true }), [navigate]);
  return (
    <>
      <Timeline />
      <PlannerSheet open onClose={close} />
    </>
  );
}
