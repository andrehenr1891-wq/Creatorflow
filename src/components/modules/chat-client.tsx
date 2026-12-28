"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCheck,
  Download,
  MessageCircle,
  Paperclip,
  Search,
  Send,
  ShieldCheck,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/db/supabase-browser";
import {
  CONVERSATION_STATUSES,
  MESSAGE_CATEGORIES,
  formatDateBR,
} from "@/lib/domain/constants";
import {
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  cn,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface AttachmentItem {
  id: string;
  file_id: string;
  file_name: string;
  size_bytes: number;
}

interface MessageItem {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: "creator" | "super_admin";
  body: string;
  category: string;
  delivery_status: "enviada" | "entregue" | "lida";
  created_at: string;
  attachments?: AttachmentItem[];
}

interface ConversationItem {
  id: string;
  creator_user_id: string;
  status: string;
  last_message_at: string;
  last_message_preview: string;
  unread_by_creator: number;
  unread_by_admin: number;
  creator_name?: string;
  creator_email?: string;
}

export function ChatClient({
  mode,
  initialConversations,
}: {
  mode: "creator" | "super_admin";
  initialConversations: ConversationItem[];
}) {
  const { notify } = useToast();
  const [conversations, setConversations] = useState<ConversationItem[]>(
    initialConversations
  );
  const [selectedId, setSelectedId] = useState<string>(
    initialConversations[0]?.id || ""
  );
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  // Admin filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Composer
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("mensagem");
  const [pendingFiles, setPendingFiles] = useState<
    Array<{ id: string; file_name: string }>
  >([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const selectedConv = useMemo(
    () => conversations.find((c) => c.id === selectedId) || null,
    [conversations, selectedId]
  );

  const filteredConvs = useMemo(() => {
    return conversations.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${c.creator_name || ""} ${c.creator_email || ""} ${c.last_message_preview || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [conversations, statusFilter, search]);

  const loadConversations = useCallback(async () => {
    const res = await fetch("/api/chat/conversations");
    const json = await res.json();
    if (res.ok && json.ok) {
      setConversations(json.data || []);
      if (!selectedId && json.data?.[0]?.id) {
        setSelectedId(json.data[0].id);
      }
    }
  }, [selectedId]);

  const loadMessages = useCallback(
    async (convId: string, silent = false) => {
      if (!convId) return;
      if (!silent) setLoadingMsgs(true);
      try {
        const res = await fetch(`/api/chat/conversations/${convId}`);
        const json = await res.json();
        if (res.ok && json.ok) {
          setMessages(json.data.messages || []);
          setConversations((prev) =>
            prev.map((c) =>
              c.id === convId
                ? {
                    ...c,
                    ...(mode === "super_admin"
                      ? { unread_by_admin: 0 }
                      : { unread_by_creator: 0 }),
                  }
                : c
            )
          );
        }
      } finally {
        if (!silent) setLoadingMsgs(false);
      }
    },
    [mode]
  );

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    fetch(`/api/chat/conversations/${selectedId}`)
      .then((res) => res.json())
      .then((json) => {
        if (!active || !json.ok) return;
        setMessages(json.data.messages || []);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === selectedId
              ? {
                  ...c,
                  ...(mode === "super_admin"
                    ? { unread_by_admin: 0 }
                    : { unread_by_creator: 0 }),
                }
              : c
          )
        );
      })
      .finally(() => {
        if (active) setLoadingMsgs(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId, mode]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Tempo real via Supabase Realtime + fallback de atualização periódica leve
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (supabase && selectedId) {
      const channel = supabase
        .channel(`chat-${selectedId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "messages",
            filter: `conversation_id=eq.${selectedId}`,
          },
          () => {
            loadMessages(selectedId, true);
            loadConversations();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }

    const timer = setInterval(() => {
      if (selectedId) loadMessages(selectedId, true);
      if (mode === "super_admin") loadConversations();
    }, 5000);

    return () => clearInterval(timer);
  }, [selectedId, mode, loadMessages, loadConversations]);

  async function handleAttachFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("entity_type", "chat");
      if (selectedId) fd.append("entity_id", selectedId);
      const res = await fetch("/api/files", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao anexar arquivo." });
        return;
      }
      setPendingFiles((prev) => [
        ...prev,
        { id: json.data.id, file_name: json.data.file_name },
      ]);
      notify({ type: "success", title: "Anexo pronto para envio." });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() || !selectedId) return;
    setSending(true);
    try {
      const res = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation_id: selectedId,
          body: body.trim(),
          category,
          attachment_file_ids: pendingFiles.map((f) => f.id),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify({ type: "error", title: json.error || "Erro ao enviar mensagem." });
        return;
      }
      setMessages((prev) => [...prev, json.data]);
      setBody("");
      setPendingFiles([]);
      loadConversations();
    } finally {
      setSending(false);
    }
  }

  async function handleChangeStatus(nextStatus: string) {
    if (!selectedId) return;
    const res = await fetch(`/api/chat/conversations/${selectedId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setConversations((prev) =>
        prev.map((c) => (c.id === selectedId ? { ...c, status: nextStatus } : c))
      );
      notify({ type: "success", title: "Status da conversa atualizado." });
    }
  }

  function renderDeliveryIcon(msg: MessageItem) {
    const isMine =
      (mode === "super_admin" && msg.sender_role === "super_admin") ||
      (mode === "creator" && msg.sender_role === "creator");
    if (!isMine) return null;
    if (msg.delivery_status === "lida") {
      return (
        <span className="inline-flex items-center gap-0.5 text-[10px] text-[#A78BFA]">
          <CheckCheck className="h-3 w-3" /> Lida
        </span>
      );
    }
    if (msg.delivery_status === "entregue") {
      return (
        <span className="inline-flex items-center gap-0.5 text-[10px] opacity-70">
          <CheckCheck className="h-3 w-3" /> Entregue
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] opacity-70">
        <Check className="h-3 w-3" /> Enviada
      </span>
    );
  }

  return (
    <div className="space-y-5 cf-animate-in">
      <PageHeader
        title={
          mode === "super_admin"
            ? "Central de Chat com Criadoras"
            : "Chat Privado com a Administração"
        }
        subtitle={
          mode === "super_admin"
            ? "Converse diretamente com cada criadora aprovada, acompanhe pendências, envie anexos e resolva solicitações em tempo real."
            : "Seu canal direto, privado e protegido com a equipe CreatorFlow para dúvidas, ideias, problemas ou sugestões."
        }
      />

      <div
        className={cn(
          "grid gap-4",
          mode === "super_admin" ? "lg:grid-cols-12" : "lg:grid-cols-1"
        )}
      >
        {/* Lista de Conversas (Super Admin) */}
        {mode === "super_admin" && (
          <Card className="p-4 lg:col-span-4 flex flex-col max-h-[72vh]">
            <div className="space-y-2 mb-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#8E98AB]" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Pesquisar criadora ou assunto..."
                  className="pl-9"
                />
              </div>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">Todos os status</option>
                {CONVERSATION_STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5">
              {filteredConvs.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#6B768B]">
                  Nenhuma conversa encontrada.
                </p>
              ) : (
                filteredConvs.map((c) => {
                  const active = c.id === selectedId;
                  const meta =
                    CONVERSATION_STATUSES.find((s) => s.key === c.status) ||
                    CONVERSATION_STATUSES[0];
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className={cn(
                        "w-full rounded-xl border p-3 text-left transition cursor-pointer",
                        active
                          ? "border-[#A78BFA] bg-[#F5F2FF]"
                          : "border-[#EDF0F4] bg-white hover:bg-[#FAFBFD]"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-[#172238]">
                          {c.creator_name || "Criadora"}
                        </p>
                        {c.unread_by_admin > 0 && (
                          <span className="rounded-full bg-[#7C5CE6] px-2 py-0.5 text-[10px] font-bold text-white">
                            {c.unread_by_admin}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs text-[#5C667A]">
                        {c.last_message_preview || "Sem mensagens"}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <Badge tone={meta.tone} className="text-[10px]">
                          {meta.label}
                        </Badge>
                        <span className="font-mono text-[10px] text-[#8B95A8]">
                          {formatDateBR(c.last_message_at)}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </Card>
        )}

        {/* Área da Conversa */}
        <Card
          className={cn(
            "flex flex-col h-[72vh] overflow-hidden",
            mode === "super_admin" ? "lg:col-span-8" : "max-w-4xl w-full"
          )}
        >
          {/* Header da conversa */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF0F4] bg-white px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE9FE] text-[#6D4AFF]">
                <MessageCircle className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#172238]">
                  {mode === "super_admin"
                    ? selectedConv?.creator_name || "Selecione uma criadora"
                    : "Administração CreatorFlow"}
                </p>
                <p className="flex items-center gap-1 text-[11px] text-[#6B768B]">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Conversa privada isolada por RLS
                </p>
              </div>
            </div>

            {mode === "super_admin" && selectedConv && (
              <Select
                value={selectedConv.status}
                onChange={(e) => handleChangeStatus(e.target.value)}
                className="h-8 w-44 py-1 text-xs"
              >
                {CONVERSATION_STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </Select>
            )}
          </div>

          {/* Lista de mensagens */}
          <div className="flex-1 overflow-y-auto bg-[#FAFBFD] p-4 sm:p-5 space-y-3">
            {!selectedId ? (
              <p className="py-16 text-center text-xs text-[#6B768B]">
                Selecione uma conversa à esquerda para visualizar o histórico.
              </p>
            ) : loadingMsgs ? (
              <p className="py-12 text-center text-xs text-[#6B768B]">
                Carregando mensagens...
              </p>
            ) : messages.length === 0 ? (
              <p className="py-12 text-center text-xs text-[#6B768B]">
                Envie sua primeira mensagem abaixo — respondemos por aqui mesmo!
              </p>
            ) : (
              messages.map((m) => {
                const isMine =
                  (mode === "super_admin" && m.sender_role === "super_admin") ||
                  (mode === "creator" && m.sender_role === "creator");
                return (
                  <div
                    key={m.id}
                    className={cn(
                      "flex flex-col max-w-[85%] sm:max-w-[72%]",
                      isMine ? "ml-auto items-end" : "mr-auto items-start"
                    )}
                  >
                    <div
                      className={cn(
                        "rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs",
                        isMine
                          ? "bg-[#172238] text-white rounded-br-md"
                          : "bg-white border border-[#E7EAF0] text-[#172238] rounded-bl-md"
                      )}
                    >
                      {m.category !== "mensagem" && (
                        <span
                          className={cn(
                            "mb-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            isMine
                              ? "bg-white/15 text-[#EDE9FE]"
                              : "bg-[#EDE9FE] text-[#4C1D95]"
                          )}
                        >
                          {MESSAGE_CATEGORIES.find((c) => c.key === m.category)
                            ?.label || m.category}
                        </span>
                      )}
                      <p className="whitespace-pre-wrap">{m.body}</p>

                      {m.attachments && m.attachments.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {m.attachments.map((att) => (
                            <a
                              key={att.id}
                              href={`/api/files/${att.file_id}/download`}
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs underline",
                                isMine
                                  ? "bg-white/10 text-[#EDE9FE]"
                                  : "bg-[#F4F5F7] text-[#172238]"
                              )}
                            >
                              <Download className="h-3.5 w-3.5" />
                              {att.file_name}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-2 px-1 text-[10px] text-[#8B95A8]">
                      <span>
                        {new Date(m.created_at).toLocaleTimeString("pt-BR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      {renderDeliveryIcon(m)}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer */}
          {selectedId && (
            <form
              onSubmit={handleSend}
              className="border-t border-[#EDF0F4] bg-white p-3 sm:p-4 space-y-2"
            >
              {pendingFiles.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {pendingFiles.map((f) => (
                    <Badge key={f.id} tone="lavender">
                      📎 {f.file_name}
                    </Badge>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                {mode === "creator" && (
                  <Select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="sm:w-36"
                    aria-label="Tipo de mensagem"
                  >
                    {MESSAGE_CATEGORIES.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                )}

                <label className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-[#DCE1EA] px-3 py-2.5 text-xs font-medium text-[#4B5568] hover:bg-[#F4F5F7]">
                  <Paperclip className="h-4 w-4" />
                  <input
                    type="file"
                    className="hidden"
                    onChange={handleAttachFile}
                    disabled={uploading}
                  />
                </label>

                <Input
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Digite sua mensagem..."
                  className="flex-1"
                />
                <Button type="submit" loading={sending} disabled={!body.trim()}>
                  <Send className="h-4 w-4" />
                  Enviar
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
