"use client";

import { useEffect, useState } from "react";
import { listConversations, newConversationId } from "@/lib/assistant-store";
import { useAuth } from "./AuthProvider";
import AssistantChat from "./AssistantChat";

/**
 * Standalone `/dashboard/assistant` page wrapper (WEB-161). The full-page assistant
 * has no dock chrome to manage threads, so it just resumes the most recent saved
 * conversation (or starts a fresh one) and persists as you chat — same local store
 * as the dock, so both surfaces share history.
 */
export default function AssistantPageChat() {
  const { ctx } = useAuth();
  const [id, setId] = useState("");

  useEffect(() => {
    void (async () => {
      const list = await listConversations(ctx.userId);
      setId(list[0]?.id ?? newConversationId());
    })();
  }, [ctx.userId]);

  return id ? <AssistantChat key={id} conversationId={id} /> : null;
}
