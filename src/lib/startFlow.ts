/** خطوات استقبال ويسي. التخطي والإنهاء ما يرجعون. */
export type StartStep = "welcome" | "topic" | "deadline" | "team" | "templates" | "done" | "skipped";

const ORDER: StartStep[] = ["welcome", "topic", "deadline", "team", "templates"];

export function isStartFinished(step: StartStep | null | undefined): boolean {
  return step === "done" || step === "skipped";
}

export function resumeStep(step: StartStep | null | undefined): StartStep {
  if (!step || step === "welcome") return "welcome";
  if (isStartFinished(step)) return step;
  return ORDER.includes(step) ? step : "welcome";
}

export function advanceStart(step: StartStep): StartStep {
  const i = ORDER.indexOf(step);
  if (i < 0 || i >= ORDER.length - 1) return "done";
  return ORDER[i + 1];
}

export const START_KEY = (uid: string) => `wesync.start.${uid}`;
