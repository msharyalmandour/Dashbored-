import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import MeetRoom from "../components/meet/MeetRoom";
import { joinAsGuest, meetStatus, type MeetStatus } from "../lib/meet";
import { loadTeams } from "../lib/supervisorLocal";
import { tr } from "../lib/i18n";
import LinkExpired from "../components/supervisor/LinkExpired";
import { fetchLinkStatus, type SupervisorLinkStatus } from "../lib/supervisorLink";

/** المشرف/ة يدخل اجتماع الفريق برابطه — بدون حساب */
export default function SupervisorMeet() {
  const { token = "" } = useParams<{ token: string }>();
  const nav = useNavigate();
  const [status, setStatus] = useState<MeetStatus | null>(null);
  const [link, setLink] = useState<SupervisorLinkStatus | null>(null);
  const saved = loadTeams().find((t) => t.token === token);
  const [name] = useState(() => {
    try {
      return localStorage.getItem("wesync-supervisor-name") ?? "";
    } catch {
      return "";
    }
  });
  useEffect(() => {
    void meetStatus(token).then(setStatus);
    void fetchLinkStatus(token).then((l) => {
      if (l && (l.state === "expired" || l.state === "revoked")) setLink(l);
    });
  }, [token]);
  if (link && (link.state === "expired" || link.state === "revoked"))
    return (
      <div style={{ padding: 16 }}>
        <LinkExpired state={link.state} teamName={link.teamName} />
      </div>
    );
  return (
    <MeetRoom
      title={saved?.teamName || tr("اجتماع الفريق")}
      me={name}
      guest
      getJoin={(n) => {
        try {
          localStorage.setItem("wesync-supervisor-name", n);
        } catch {
          /* بدون تخزين */
        }
        return joinAsGuest(token, n);
      }}
      status={status}
      onExit={() => nav(`/supervisor?t=${token}`)}
    />
  );
}
