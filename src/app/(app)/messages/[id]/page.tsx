"use client";

import { useParams } from "next/navigation";
import { ChatThread } from "@/components/messaging/chat-thread";

export default function ConversationPage() {
  const { id } = useParams<{ id: string }>();
  return <ChatThread convId={id} />;
}
