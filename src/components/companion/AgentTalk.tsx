import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useWesyAgent } from "../../hooks/useWesyAgent";

type Talk = ReturnType<typeof useWesyAgent> & { projectId?: string; bind: (projectId: string | undefined) => void };
const Ctx = createContext<Talk | null>(null);

/** محادثة وحدة لويسي الوكيل: نفسها بصفحته وبالمرافق، فالتصغير ما يضيّع شي */
export function AgentTalkProvider({ children }: { children: ReactNode }) {
  const [projectId, bind] = useState<string>();
  const agent = useWesyAgent(projectId);
  const value = useMemo(() => ({ ...agent, projectId, bind }), [agent, projectId]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAgentTalk(projectId: string | undefined) {
  const talk = useContext(Ctx);
  if (!talk) throw new Error("useAgentTalk needs AgentTalkProvider");
  const { bind } = talk;
  useEffect(() => {
    if (projectId) bind(projectId);
  }, [bind, projectId]);
  return talk;
}

/** هل فيه قرار ينتظر الطالب؟ (نقطة على الزر المصغّر) */
// eslint-disable-next-line react-refresh/only-export-components
export const useAgentWaiting = () => useContext(Ctx)?.waitingForDecision ?? false;
