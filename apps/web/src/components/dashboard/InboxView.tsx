"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Mail, Loader2, StickyNote, FolderKanban, RefreshCw, Star, Archive, Trash2, Pencil, ArrowSquareOut, Search, X, Paperclip, Download, Toolbox, Plus, Check, CheckCircle } from "@/lib/icons";
import { markThreadRead, markAllRead, replyToJob, markNotificationsRead } from "@/app/dashboard/inbox/actions";
import {
  gmailConnectUrl,
  listGmail,
  getGmailThread,
  sendGmail,
  modifyGmail,
  getGmailAttachment,
  type GmailMsg,
  type GmailAction,
} from "@/app/dashboard/inbox/gmail-actions";
import { readFileAsAttachment, downloadBase64, formatBytes, type OutgoingAttachment } from "@/lib/attachment-utils";
import {
  listLinkableJobs,
  linkEmailToJob,
  syncInboundEmailLinks,
  bulkLinkEmailsToJob,
  type EmailLinkState,
  type InboundEmail,
} from "@/app/dashboard/inbox/link-actions";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { Link as LinkIcon } from "@/lib/icons";
import { addProjectComment } from "@/app/dashboard/projects/comment-actions";
import type { ProjectInboxThread } from "@/lib/project-comments";
import { sanitizeEmailHtml } from "@/lib/sanitize-email";
import { signalInboxUnread } from "@/lib/inbox-events";
import { RowMenu, RowDots, CMItem, CMSub, CMSep } from "./ContextMenu";
import { tapSelects } from "@/lib/table";
import ComposeModal from "./ComposeModal";
import { createJobFromEmail } from "@/app/dashboard/inbox/job-from-email";
import { toast } from "@/lib/toast";
import PageHeader from "./PageHeader";
import Avatar from "./Avatar";
import type { InboxSource, InboxThread } from "@/lib/inbox";

const LIST_W_KEY = "tp.inbox.listWidth";
const LIST_W_MIN = 240;
const LIST_W_MAX = 640;

/**
 * Per-source mark (WEB-164): a small icon so the owner can tell at a glance where each
 * item came from. Distinct icon + muted tint (never blue — money-only). Simplicity first
 * (founder, 9 Oct 2026): the icon alone, the label is its accessible name.
 */
const SOURCE_META: Record<InboxSource, { label: string; Icon: typeof Mail; tint: string }> = {
  note: { label: "Job note", Icon: StickyNote, tint: "text-amber-600" },
  message: { label: "Message", Icon: Mail, tint: "text-zinc-500" },
  gmail: { label: "Gmail", Icon: Mail, tint: "text-rose-500" },
  outlook: { label: "Outlook", Icon: Mail, tint: "text-violet-500" },
  project: { label: "Project comment", Icon: FolderKanban, tint: "text-emerald-600" },
};

/** Source mark — the colourful Google icon for Gmail (WEB-193, a third-party-logo
 *  exception to neutral icons); a tinted Lucide icon for every other source. */
function SourceIcon({ source, className = "h-3.5 w-3.5 shrink-0" }: { source: InboxSource; className?: string }) {
  if (source === "gmail") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src="/icons/google.svg" alt={SOURCE_META.gmail.label} title={SOURCE_META.gmail.label} className={className} />;
  }
  const m = SOURCE_META[source];
  return <m.Icon role="img" aria-label={m.label} className={`${className} ${m.tint}`} />;
}

function SourceTag({ source, time, author }: { source: InboxSource; time?: string; author?: { name: string } }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-faint">
      <SourceIcon source={source} />
      {/* Note author (WEB-196) — avatar + name between the icon and the time. */}
      {author ? (
        <>
          <Avatar name={author.name} size="xs" />
          <span>{author.name}</span>
        </>
      ) : null}
      {time ? <span>{author ? `· ${time}` : time}</span> : null}
    </span>
  );
}

/** Auto-link status pill on an email row (WEB-257) — neutral when linked, amber when
 *  it needs manual linking. Never blue (money-only). */
function LinkBadge({ state }: { state?: EmailLinkState }) {
  if (!state || state.state === "none") return null;
  if (state.state === "linked") {
    return (
      <span
        title={state.jobLabel ? `Linked to ${state.jobLabel}` : "Linked to a job"}
        className="ml-auto flex shrink-0 items-center gap-1 rounded-full bg-canvas px-1.5 py-0.5 text-[10px] font-medium text-muted"
      >
        <LinkIcon className="h-2.5 w-2.5" />
        <span className="max-w-[90px] truncate">{state.jobLabel ?? "Linked"}</span>
      </span>
    );
  }
  return (
    <span
      title="From a known customer — link it to a job"
      className="ml-auto flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-700"
    >
      <LinkIcon className="h-2.5 w-2.5" />
      Needs linking
    </span>
  );
}

const REPLY_INPUT =
  "h-[44px] flex-1 rounded-lg border border-line bg-canvas px-3 text-[16px] text-ink lg:h-[40px] lg:text-[13px] outline-none focus:border-ink/40 focus:bg-paper";
const SEND_BTN =
  "flex h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 lg:h-[40px] text-[13px] font-medium text-white hover:bg-primary-hover disabled:opacity-50";
const BULK_BTN = "flex h-7 w-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink active:bg-ink/10";
const HEADER_ICON_BTN = "flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink active:bg-ink/10 disabled:opacity-50";

// ── Email helpers (parse "Name <email>" headers; format times) ───────────────
function emailOf(addr: string | null | undefined): string {
  const s = (addr ?? "").trim();
  const m = s.match(/<([^>]+)>/);
  return (m ? m[1] : s).trim().toLowerCase();
}
function nameOf(addr: string | null | undefined): string {
  const s = (addr ?? "").trim();
  const m = s.match(/^\s*"?([^"<]+?)"?\s*</);
  if (m && m[1].trim()) return m[1].trim();
  const email = emailOf(s);
  return email.split("@")[0] || email || "Unknown";
}
function reSubject(s: string): string {
  const t = (s || "").trim();
  return /^re:/i.test(t) ? t : `Re: ${t || "(no subject)"}`;
}
function ms(date: string): number {
  const t = Date.parse(date);
  return Number.isNaN(t) ? 0 : t;
}
const TIME_FMT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
function fmtTime(date: string): string {
  const t = ms(date);
  return t ? TIME_FMT.format(new Date(t)) : "";
}

type UiThread = {
  key: string;
  kind: "job" | "email" | "project";
  customer: string;
  preview: string;
  lastLabel: string;
  source: InboxSource;
  lastTs: number;
  unreadCount: number;
  job?: InboxThread;
  project?: ProjectInboxThread; // WEB-172
  threadId?: string;
  msgIds?: string[]; // email: the inbox message ids in this thread (WEB-186)
  starred?: boolean; // email: any message in the thread starred (WEB-186)
  fromEmail?: string; // email: latest sender address, for auto-link matching (WEB-257)
  subject?: string; // email: latest subject (WEB-257)
  snippet?: string; // email: latest snippet (WEB-257)
};

// Folders (WEB-192) — each maps to a Gmail `q`; `outgoing` shows the recipient
// (Sent); `showJobs` keeps internal job notes only in the Inbox view.
type FolderKey = "inbox" | "sent" | "archived";
const FOLDERS: { key: FolderKey; label: string; q?: string; outgoing: boolean; showJobs: boolean }[] = [
  { key: "inbox", label: "Inbox", outgoing: false, showJobs: true },
  { key: "sent", label: "Sent", q: "in:sent", outgoing: true, showJobs: false },
  { key: "archived", label: "Archived", q: "-in:inbox -in:trash -in:spam", outgoing: false, showJobs: false },
];

function groupEmails(msgs: GmailMsg[], outgoing = false): UiThread[] {
  const by = new Map<string, GmailMsg[]>();
  for (const m of msgs) {
    const a = by.get(m.threadId) ?? [];
    a.push(m);
    by.set(m.threadId, a);
  }
  const out: UiThread[] = [];
  for (const [threadId, list] of by) {
    list.sort((a, b) => ms(a.date) - ms(b.date));
    const latest = list[list.length - 1];
    out.push({
      key: `mail:${threadId}`,
      kind: "email",
      threadId,
      customer: nameOf(outgoing ? latest.to || latest.from : latest.from),
      preview: (latest.snippet || latest.subject || "").replace(/\s+/g, " ").trim(),
      lastLabel: fmtTime(latest.date),
      source: "gmail",
      lastTs: ms(latest.date),
      unreadCount: list.filter((m) => m.unread).length,
      msgIds: list.map((m) => m.id),
      starred: list.some((m) => m.starred),
      fromEmail: emailOf(latest.from),
      subject: latest.subject,
      snippet: (latest.snippet || latest.subject || "").slice(0, 2000),
    });
  }
  return out;
}

// "Load older" (WEB-421) — append an older Gmail page onto the current list. Keeps the
// already-loaded (newer) threads and their in-place state (read/star mutations), only
// adding threads not already shown; if a thread straddles the page boundary its older
// message ids are merged in. Final display order is re-sorted by `lastTs` in `allItems`.
function mergeOlderEmails(existing: UiThread[], older: UiThread[]): UiThread[] {
  const byKey = new Map(existing.map((t) => [t.key, t]));
  for (const t of older) {
    const cur = byKey.get(t.key);
    if (cur) {
      const ids = Array.from(new Set([...(cur.msgIds ?? []), ...(t.msgIds ?? [])]));
      byKey.set(t.key, { ...cur, msgIds: ids });
    } else {
      byKey.set(t.key, t);
    }
  }
  return Array.from(byKey.values());
}

export default function InboxView({
  threads,
  unreadCount,
  projectThreads,
  hasMore,
  nextCursor,
  query: serverQuery,
  initialOpen = null,
}: {
  threads: InboxThread[];
  unreadCount: number;
  projectThreads: ProjectInboxThread[];
  hasMore: boolean; // older threads exist beyond the activity cursor (WEB-414)
  nextCursor: number | null; // ?before=<n> to reveal the next page (WEB-414)
  /** `?open=job:<id>` — the thread a notification points at, opened on arrival. */
  initialOpen?: string | null;
  query: string; // active server-side search from the URL (WEB-414)
}) {
  const router = useRouter();
  const pathname = usePathname();

  // Opening the Inbox clears this user's unread notifications (WEB-268); the
  // notifications realtime UPDATE then drops the nav badge to 0.
  useEffect(() => {
    void markNotificationsRead();
  }, []);

  const [pending, start] = useTransition();
  const [loadingOlder, startOlder] = useTransition(); // "Load older conversations" (WEB-331)
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [draft, setDraft] = useState("");
  const [leftWidth, setLeftWidth] = useState(340); // list pane width (WEB-180, draggable)

  // Gmail (WEB-171): connection state + email threads + per-thread messages cache.
  const [gmailStatus, setGmailStatus] = useState<"loading" | "connected" | "off" | "error">("loading");
  const [gmailAccount, setGmailAccount] = useState<string | null>(null);
  const [emailThreads, setEmailThreads] = useState<UiThread[]>([]);
  const [emailMsgs, setEmailMsgs] = useState<Record<string, GmailMsg[]>>({});
  // "Load older emails" (WEB-421) — Gmail's own mailbox paging cursor + a fetch flag.
  const [gmailNextToken, setGmailNextToken] = useState<string | null>(null);
  const [loadingOlderEmails, setLoadingOlderEmails] = useState(false);
  const [connecting, startConnect] = useTransition();
  const [selectedEmails, setSelectedEmails] = useState<Set<string>>(new Set()); // bulk select (WEB-186)
  const [composing, setComposing] = useState(false); // compose modal (WEB-186)
  // Inbox search (WEB-191) — message/note search runs server-side across all pages
  // (WEB-414), seeded from + reflected into the URL (`?q`). Gmail search stays its own
  // server call (`listGmail`).
  const [query, setQuery] = useState(serverQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(serverQuery);
  const [searching, setSearching] = useState(false);
  const [folder, setFolder] = useState<FolderKey>("inbox"); // Sent/Archived folders (WEB-192)
  const folderCfg = FOLDERS.find((f) => f.key === folder)!;
  const [replyAttachments, setReplyAttachments] = useState<OutgoingAttachment[]>([]); // reply attach (WEB-189)
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const replyFileRef = useRef<HTMLInputElement>(null);
  const [linkJobs, setLinkJobs] = useState<{ id: string; label: string }[]>([]); // "Link to job" picker (WEB-190)
  // Email → job in one tap: the AI reads the thread and the job page opens (WEB-190 v2).
  const [creatingJob, setCreatingJob] = useState(false);
  // Auto-link + orphan recovery (WEB-257): per-thread link status + a "needs linking" filter.
  const [linkMap, setLinkMap] = useState<Record<string, EmailLinkState>>({});
  const [needsLinkingOnly, setNeedsLinkingOnly] = useState(false);

  const jobItems: UiThread[] = useMemo(
    () =>
      threads.map((t) => ({
        key: `job:${t.jobId}`,
        kind: "job" as const,
        customer: t.customer,
        preview: t.preview,
        lastLabel: t.lastLabel,
        source: t.lastSource,
        lastTs: t.lastTs,
        unreadCount: t.unreadCount,
        job: t,
      })),
    [threads],
  );

  // Project comment threads (WEB-172) — a third internal stream, grouped by project.
  const projectItems: UiThread[] = useMemo(
    () =>
      projectThreads.map((p) => ({
        key: `project:${p.projectId}`,
        kind: "project" as const,
        customer: p.name,
        preview: p.preview,
        lastLabel: p.lastLabel,
        source: "project" as InboxSource,
        lastTs: p.lastTs,
        unreadCount: 0,
        project: p,
      })),
    [projectThreads],
  );

  // Internal streams (job/message/note threads + project comments) show in the Inbox
  // folder only. Job threads arrive ALREADY filtered by the server (WEB-414) so the
  // search spans every page, not just the loaded window; project comments are a small
  // in-app stream, still filtered client-side. Email threads are the Gmail results.
  const allItems = useMemo(() => {
    const qq = debouncedQuery.toLowerCase();
    const projects = qq
      ? projectItems.filter((t) => {
          const bodies = (t.project?.entries ?? []).map((e) => e.body);
          return [t.customer, t.preview, ...bodies].join(" ").toLowerCase().includes(qq);
        })
      : projectItems;
    const internal = folderCfg.showJobs ? [...jobItems, ...projects] : [];
    return [...internal, ...emailThreads].sort((a, b) => b.lastTs - a.lastTs);
  }, [jobItems, projectItems, emailThreads, debouncedQuery, folderCfg.showJobs]);
  const [activeKey, setActiveKey] = useState<string | null>(initialOpen);
  // Phones and tablets (below lg): one pane at a time — the list, or the open
  // conversation full screen with a back arrow. Desktop keeps the two panes.
  const [mobileOpen, setMobileOpen] = useState(Boolean(initialOpen));
  // `?open=` — the conversation a notification points at (9 Oct 2026). Job and project
  // threads are here on arrival; an email arrives with the Gmail list, so the selection
  // waits for it, then opens it (which fetches its messages).
  const pendingOpen = useRef<string | null>(initialOpen);
  // Keep a valid selection — pick the first item when none is selected or the current
  // one falls out of view (archived, or filtered out by search — WEB-191).
  useEffect(() => {
    if (pendingOpen.current) return;
    if (allItems.length && !allItems.some((t) => t.key === activeKey)) setActiveKey(allItems[0].key);
  }, [allItems, activeKey]);
  useEffect(() => {
    const key = pendingOpen.current;
    if (!key) return;
    const t = allItems.find((x) => x.key === key);
    if (t) {
      pendingOpen.current = null;
      openThread(t);
      return;
    }
    if (key.startsWith("mail:") && gmailStatus === "loading") return;
    // Not there (read elsewhere, or older than the first page): back to the list.
    pendingOpen.current = null;
    setMobileOpen(false);
    if (allItems.length) setActiveKey(allItems[0].key);
    // openThread is a plain function of this render; the list and Gmail state drive this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allItems, gmailStatus]);

  // "Needs linking" (WEB-257) — email threads whose sender is a known contact but
  // couldn't be auto-attached to a single open job. Count feeds the filter chip.
  const needsLinkingKeys = useMemo(() => {
    const s = new Set<string>();
    for (const t of emailThreads) if (t.threadId && linkMap[t.threadId]?.state === "needs_linking") s.add(t.key);
    return s;
  }, [emailThreads, linkMap]);
  const needsLinkingCount = needsLinkingKeys.size;

  const visible = useMemo(() => {
    let list = filter === "unread" ? allItems.filter((t) => t.unreadCount > 0) : allItems;
    if (needsLinkingOnly) list = list.filter((t) => t.kind === "email" && needsLinkingKeys.has(t.key));
    return list;
  }, [allItems, filter, needsLinkingOnly, needsLinkingKeys]);
  const active = allItems.find((t) => t.key === activeKey) ?? null;

  // The canonical unread indicator is the sidebar nav badge (WEB-182) — signal it
  // whenever our email-unread or notes-unread totals change (load, read, reply,
  // refresh) so it updates/clears live. No count is shown in the panel header.
  const emailUnread = emailThreads.reduce((s, t) => s + t.unreadCount, 0);
  useEffect(() => {
    // Only the Inbox folder (no active search) feeds the inbox unread badge (WEB-182).
    if (folder !== "inbox" || debouncedQuery) return;
    signalInboxUnread(emailUnread);
  }, [emailUnread, unreadCount, folder, debouncedQuery]);

  // Load Gmail for the current view — `q` is a Gmail search/folder filter; `outgoing`
  // shows recipients (Sent). undefined q = inbox.
  const [refreshing, setRefreshing] = useState(false);
  // `pageToken` set = "load older" (WEB-421): append the older page instead of replacing,
  // and don't tip the whole view into an error state if just the extra page fails.
  const loadGmail = useCallback(async (q?: string, outgoing = false, pageToken?: string) => {
    const r = await listGmail(q, pageToken);
    if (!r.ok) {
      if (!pageToken) setGmailStatus(r.error === "not_connected" ? "off" : "error");
      return;
    }
    setGmailStatus("connected");
    setGmailAccount(r.account ?? null);
    setGmailNextToken(r.nextPageToken ?? null);
    const grouped = groupEmails(r.messages ?? [], outgoing);
    setEmailThreads((prev) => (pageToken ? mergeOlderEmails(prev, grouped) : grouped));
  }, []);

  // Fetch + append the next (older) mailbox page for the active folder + search (WEB-421).
  async function loadOlderEmails() {
    if (!gmailNextToken) return;
    const q = [folderCfg.q, debouncedQuery].filter(Boolean).join(" ").trim() || undefined;
    setLoadingOlderEmails(true);
    await loadGmail(q, folderCfg.outgoing, gmailNextToken);
    setLoadingOlderEmails(false);
  }

  // Debounce the search box, then (re)load emails for the active folder + query. The
  // folder's `q` (in:sent / archived) is ANDed with the search; "" = that folder's
  // default. Runs on mount and on every folder/search change.
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);
  // Reflect the debounced search into the URL (WEB-414) so the server re-queries the
  // message/note threads across ALL pages (not just the loaded window). Resets the
  // "load older" cursor (`before`) — a search shows every match. Skip when already in
  // sync with what the server rendered, to avoid a navigation loop.
  useEffect(() => {
    if (debouncedQuery === serverQuery) return;
    const params = new URLSearchParams();
    if (debouncedQuery) params.set("q", debouncedQuery);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [debouncedQuery, serverQuery, pathname, router]);
  useEffect(() => {
    const q = [folderCfg.q, debouncedQuery].filter(Boolean).join(" ").trim() || undefined;
    setSearching(true);
    void loadGmail(q, folderCfg.outgoing).finally(() => setSearching(false));
  }, [folderCfg.q, folderCfg.outgoing, debouncedQuery, loadGmail]);

  // Auto-link inbound emails on load (WEB-257) — resolve sender → contact → open job,
  // persist the unambiguous ones, and badge the rest as "needs linking". Inbox folder
  // only (inbound). Best-effort; failures leave the list untouched.
  useEffect(() => {
    if (folder !== "inbox" || emailThreads.length === 0) return;
    const batch: InboundEmail[] = emailThreads
      .filter((t) => t.threadId && (t.msgIds?.length ?? 0) > 0)
      .map((t) => ({
        messageId: t.msgIds![t.msgIds!.length - 1],
        threadId: t.threadId!,
        fromEmail: t.fromEmail ?? "",
        subject: t.subject,
        snippet: t.snippet,
      }));
    if (batch.length === 0) return;
    let cancelled = false;
    syncInboundEmailLinks(batch)
      .then((states) => {
        if (cancelled) return;
        setLinkMap(Object.fromEntries(states.map((s) => [s.threadId, s])));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [emailThreads, folder]);

  // Pull newly-arrived email + notes without a full page reload (WEB-185): re-fetch
  // Gmail (current folder + query) + revalidate the server-rendered notes.
  async function refresh() {
    setRefreshing(true);
    const q = [folderCfg.q, debouncedQuery].filter(Boolean).join(" ").trim() || undefined;
    await loadGmail(q, folderCfg.outgoing);
    router.refresh();
    setRefreshing(false);
  }

  // Walk the activity cursor back a page (WEB-414) — the server re-renders every
  // thread newer than `before` via the URL, so the accumulated depth survives
  // router.refresh (replies, mark-read). Only for the internal message/note streams
  // (Gmail's own list paging lives in the mailbox); hidden while searching (a search
  // already spans every page).
  const canLoadOlder = hasMore && nextCursor != null && !debouncedQuery;
  function loadOlder() {
    if (nextCursor == null) return;
    startOlder(() => router.push(`${pathname}?before=${nextCursor}`, { scroll: false }));
  }

  // Restore the persisted split width.
  useEffect(() => {
    const saved = Number(localStorage.getItem(LIST_W_KEY));
    if (saved >= LIST_W_MIN && saved <= LIST_W_MAX) setLeftWidth(saved);
  }, []);

  function startResize(e: React.MouseEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startW = leftWidth;
    const clamp = (w: number) => Math.min(LIST_W_MAX, Math.max(LIST_W_MIN, w));
    const onMove = (ev: MouseEvent) => setLeftWidth(clamp(startW + (ev.clientX - startX)));
    const onUp = (ev: MouseEvent) => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      document.body.style.userSelect = "";
      localStorage.setItem(LIST_W_KEY, String(Math.round(clamp(startW + (ev.clientX - startX)))));
    };
    document.body.style.userSelect = "none";
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }

  function openThread(t: UiThread) {
    setActiveKey(t.key);
    setMobileOpen(true);
    setDraft("");
    setReplyAttachments([]);
    if (t.kind === "job") {
      if (t.unreadCount > 0) start(async () => { await markThreadRead(t.job!.jobId); router.refresh(); });
    } else if (t.kind === "email" && !emailMsgs[t.threadId!]) {
      start(async () => {
        const r = await getGmailThread(t.threadId!);
        if (r.ok) setEmailMsgs((m) => ({ ...m, [t.threadId!]: r.messages ?? [] }));
      });
    }
    // project comment threads carry their entries already — nothing to fetch.
  }

  function connectGmail() {
    startConnect(async () => {
      const ret = window.location.origin + window.location.pathname; // back to the Inbox, no query
      const r = await gmailConnectUrl(ret);
      if (r.ok && r.url) window.location.href = r.url;
    });
  }

  function send() {
    if (!active || !draft.trim()) return;
    if (active.kind === "job") {
      start(async () => {
        const r = await replyToJob(active.job!.jobId, draft);
        if (!r.error) {
          setDraft("");
          router.refresh();
        }
      });
      return;
    }
    if (active.kind === "project") {
      const body = draft;
      start(async () => {
        const r = await addProjectComment(active.project!.projectId, body);
        if (!r.error) {
          setDraft("");
          router.refresh();
        }
      });
      return;
    }
    // Email reply — reply to the latest inbound message in the thread.
    const msgs = emailMsgs[active.threadId!] ?? [];
    const target = [...msgs].reverse().find((m) => emailOf(m.from) !== (gmailAccount ?? "").toLowerCase()) ?? msgs[msgs.length - 1];
    if (!target) return;
    const body = draft;
    start(async () => {
      const r = await sendGmail({
        to: target.from,
        subject: reSubject(target.subject),
        body,
        threadId: active.threadId,
        sourceMessageId: target.id,
        attachments: replyAttachments,
      });
      if (r.ok) {
        setDraft("");
        setReplyAttachments([]);
        const t = await getGmailThread(active.threadId!);
        if (t.ok) setEmailMsgs((m) => ({ ...m, [active.threadId!]: t.messages ?? [] }));
        setEmailThreads((arr) => arr.map((x) => (x.key === active.key ? { ...x, unreadCount: 0 } : x)));
      }
    });
  }

  // ── Email management (WEB-186) — write actions sync to the real mailbox ──────
  function applyOptimistic(keys: Set<string>, action: GmailAction) {
    setEmailThreads((prev) => {
      if (action === "archive" || action === "trash") return prev.filter((t) => !keys.has(t.key));
      return prev.map((t) =>
        keys.has(t.key)
          ? {
              ...t,
              unreadCount: action === "read" ? 0 : action === "unread" ? Math.max(1, t.unreadCount) : t.unreadCount,
              starred: action === "star" ? true : action === "unstar" ? false : t.starred,
            }
          : t,
      );
    });
  }

  function runGmail(targets: UiThread[], action: GmailAction) {
    const ids = targets.flatMap((t) => t.msgIds ?? []);
    if (!ids.length) return;
    const keys = new Set(targets.map((t) => t.key));
    applyOptimistic(keys, action);
    if ((action === "archive" || action === "trash") && activeKey && keys.has(activeKey)) setActiveKey(null);
    start(async () => {
      const r = await modifyGmail(ids, action);
      if (!r.ok) await loadGmail(); // resync from the mailbox on failure
    });
  }

  function emailAction(thread: UiThread, action: GmailAction) {
    // Archived / deleted: the conversation leaves the list, so go back to it.
    if (action === "archive" || action === "trash") setMobileOpen(false);
    runGmail([thread], action);
  }
  function bulkAction(action: GmailAction) {
    const targets = emailThreads.filter((t) => selectedEmails.has(t.key));
    setSelectedEmails(new Set());
    runGmail(targets, action);
  }

  // Bulk-link selected emails to one job (WEB-257) — the orphan-recovery action.
  function bulkLinkTo(jobId: string) {
    const targets = emailThreads.filter((t) => selectedEmails.has(t.key) && t.threadId && (t.msgIds?.length ?? 0) > 0);
    if (targets.length === 0) return;
    const batch: InboundEmail[] = targets.map((t) => ({
      messageId: t.msgIds![t.msgIds!.length - 1],
      threadId: t.threadId!,
      fromEmail: t.fromEmail ?? "",
      subject: t.subject,
      snippet: t.snippet,
    }));
    const label = linkJobs.find((j) => j.id === jobId)?.label;
    setSelectedEmails(new Set());
    setLinkMap((prev) => {
      const next = { ...prev };
      for (const t of targets) next[t.threadId!] = { threadId: t.threadId!, state: "linked", jobId, jobLabel: label };
      return next;
    });
    start(async () => {
      await bulkLinkEmailsToJob(batch, jobId);
      router.refresh();
    });
  }

  const emailItems = useMemo(() => visible.filter((t) => t.kind === "email"), [visible]);
  const allEmailsSelected = emailItems.length > 0 && emailItems.every((t) => selectedEmails.has(t.key));
  function toggleEmailSelect(key: string) {
    setSelectedEmails((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }
  function toggleSelectAllEmails() {
    setSelectedEmails(allEmailsSelected ? new Set() : new Set(emailItems.map((t) => t.key)));
  }

  // Attachments (WEB-189) — download an incoming file; attach files to a reply.
  function downloadAttachment(messageId: string, att: { filename: string; mimeType: string; attachmentId: string }) {
    setDownloadingId(att.attachmentId);
    start(async () => {
      const r = await getGmailAttachment(messageId, att.attachmentId);
      if (r.ok && r.data) downloadBase64(att.filename, att.mimeType, r.data);
      setDownloadingId(null);
    });
  }
  async function onReplyFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    const read = await Promise.all(files.map(readFileAsAttachment));
    setReplyAttachments((a) => [...a, ...read]);
  }

  // Turn an email into work (WEB-190) — link it to a job, or create a job from it.
  useEffect(() => {
    listLinkableJobs()
      .then(setLinkJobs)
      .catch(() => {});
  }, []);

  function activeEmailMeta() {
    if (!active || active.kind !== "email") return null;
    const msgs = emailMsgs[active.threadId!] ?? [];
    const target =
      [...msgs].reverse().find((m) => emailOf(m.from) !== (gmailAccount ?? "").toLowerCase()) ?? msgs[msgs.length - 1];
    return {
      messageId: target?.id ?? active.msgIds?.[0] ?? "",
      threadId: active.threadId,
      fromEmail: emailOf(target?.from ?? ""),
      fromName: nameOf(target?.from ?? active.customer),
      subject: target?.subject ?? "",
      snippet: (target?.snippet || target?.body || active.preview || "").slice(0, 2000),
      attachments: (target?.attachments ?? []).map((a) => a.filename),
    };
  }

  function linkActiveEmailToJob(jobId: string) {
    const m = activeEmailMeta();
    if (!m || !m.messageId) return;
    start(async () => {
      await linkEmailToJob({
        jobId,
        messageId: m.messageId,
        threadId: m.threadId,
        fromEmail: m.fromEmail,
        subject: m.subject,
        snippet: m.snippet,
      });
    });
  }

  /**
   * Create job (founder, 12 Oct 2026): one tap. The AI reads the whole thread — customer,
   * phone, address, a short title, what they want — the job is made with it, the email
   * is linked and the customer's photos are saved on it, and the job page opens to check
   * (every field there is editable). No form in between.
   */
  async function createJobFromActiveEmail() {
    const m = activeEmailMeta();
    if (!m || !m.messageId || creatingJob) return;
    setCreatingJob(true);
    try {
      const res = await createJobFromEmail({
        messageId: m.messageId,
        threadId: m.threadId ?? null,
        fromName: m.fromName,
        fromEmail: m.fromEmail,
        subject: m.subject,
        snippet: m.snippet,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        res.files
          ? `Job created, with ${res.files} file${res.files === 1 ? "" : "s"} from the email. Check the details.`
          : "Job created from the email. Check the details.",
      );
      router.push(`/dashboard/jobs/${res.jobId}`);
    } catch {
      toast.error("Couldn't create the job. Try again.");
    } finally {
      setCreatingJob(false);
    }
  }

  const folderSeg = (f: (typeof FOLDERS)[number]) => (
    <button
      key={f.key}
      onClick={() => {
        setFolder(f.key);
        setSelectedEmails(new Set());
        setNeedsLinkingOnly(false);
      }}
      className={`rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors ${
        folder === f.key ? "bg-ink/5 text-ink" : "text-muted hover:bg-ink/5 hover:text-ink"
      }`}
    >
      {f.label}
    </button>
  );

  // Inbox search (WEB-191) — Gmail `q` for email + client-filter notes.
  const searchBox = (
    <div className="relative w-full lg:w-auto">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search"
        className="h-10 w-full rounded-full border border-line bg-paper pl-8 pr-7 text-[16px] text-ink lg:h-8 lg:w-[170px] lg:text-[12px] outline-none placeholder:text-faint focus:border-ink/30"
      />
      {query ? (
        searching ? (
          <Loader2 className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-faint" />
        ) : (
          <button
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-1.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-faint hover:text-ink transition-colors hover:bg-ink/5 active:bg-ink/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )
      ) : null}
    </div>
  );

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Phones: an open conversation gets the whole screen (its own back arrow). */}
      <div className={`shrink-0 px-4 pt-4 sm:px-6 sm:pt-6 ${mobileOpen ? "max-lg:hidden" : ""}`}>
        <PageHeader
          breadcrumb={[{ label: "Inbox" }]}
          title="Inbox"
          tabs={
            // Toolbar grouped on the LEFT (WEB-194); the right edge is reserved for the
            // connected badge. De-cluttered: the All/Unread filter + Mark-all-read fold
            // into a small "view options" overflow.
            <div className="flex items-center gap-0.5 lg:gap-1.5">
              {/* Inbox search (WEB-191) — in the toolbar on computers; on phones it gets
                  the row under the title, so the folders sit beside "Inbox". */}
              <div className="hidden lg:block">{searchBox}</div>
              <div className="flex items-center gap-0.5">{FOLDERS.map(folderSeg)}</div>
              {/* Needs-linking filter (WEB-257) — inbox only, shown once there's a queue. */}
              {gmailStatus === "connected" && folder === "inbox" && (needsLinkingCount > 0 || needsLinkingOnly) ? (
                <button
                  onClick={() => setNeedsLinkingOnly((v) => !v)}
                  title="Emails from a known customer we couldn't auto-attach to a job"
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors ${
                    needsLinkingOnly ? "bg-amber-500/15 text-amber-700" : "text-muted hover:text-ink"
                  }`}
                >
                  <LinkIcon className="h-3.5 w-3.5" />
                  Needs linking
                  <span className="rounded-full bg-amber-500/20 px-1.5 text-[11px] text-amber-700">{needsLinkingCount}</span>
                </button>
              ) : null}
              <button onClick={refresh} disabled={refreshing} aria-label="Refresh inbox" title="Refresh" className={HEADER_ICON_BTN}>
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              </button>
              {gmailStatus === "connected" ? (
                <button onClick={() => setComposing(true)} aria-label="Compose email" title="Compose" className={HEADER_ICON_BTN}>
                  <Pencil className="h-4 w-4" />
                </button>
              ) : null}
              <RowDots
                label="View options"
                alwaysVisible
                width={190}
                menu={
                  <>
                    <CMItem onSelect={() => setFilter("all")}>
                      <span className="flex w-full items-center justify-between gap-2">
                        All {filter === "all" ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                      </span>
                    </CMItem>
                    <CMItem onSelect={() => setFilter("unread")}>
                      <span className="flex w-full items-center justify-between gap-2">
                        Unread {filter === "unread" ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                      </span>
                    </CMItem>
                    {unreadCount > 0 ? (
                      <>
                        <CMSep />
                        <CMItem onSelect={() => start(async () => { await markAllRead(); router.refresh(); })}>
                          Mark all read
                        </CMItem>
                      </>
                    ) : null}
                  </>
                }
              />
            </div>
          }
          actions={
            gmailStatus === "connected" ? (
              <span
                title={gmailAccount ?? "Gmail connected"}
                className="hidden items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 text-[12px] font-medium text-muted lg:flex"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icons/google.svg" alt="" className="h-3.5 w-3.5" />
                Connected
              </span>
            ) : null
          }
        />
        {/* Phones: the search gets its own row under the title and folders. */}
        <div className="mt-3 lg:hidden">{searchBox}</div>
      </div>

      {/* Single-canvas two-pane (WEB-180): list ↔ conversation in one white box. */}
      <div
        className="flex min-h-0 flex-1 flex-col lg:flex-row"
        style={{ "--inbox-left": `${leftWidth}px` } as React.CSSProperties}
      >
        {/* Left — thread list */}
        <div
          className={`${mobileOpen ? "hidden lg:flex" : "flex"} min-h-0 w-full flex-1 flex-col overflow-hidden lg:w-[var(--inbox-left)] lg:flex-none lg:shrink-0`}
        >
          {/* Bulk-action bar for selected emails (WEB-186). */}
          {selectedEmails.size > 0 ? (
            <div className="flex shrink-0 items-center gap-1 border-b border-line px-3 py-2">
              <input
                type="checkbox"
                checked={allEmailsSelected}
                onChange={toggleSelectAllEmails}
                aria-label="Select all emails"
                className="h-3.5 w-3.5 cursor-pointer accent-ink"
              />
              <span className="ml-1 mr-1 text-[12px] font-medium text-ink">{selectedEmails.size}</span>
              <button onClick={() => bulkAction("read")} title="Mark read" className={BULK_BTN}>
                <Mail className="h-4 w-4" />
              </button>
              <button onClick={() => bulkAction("archive")} title="Archive" className={BULK_BTN}>
                <Archive className="h-4 w-4" />
              </button>
              <button onClick={() => bulkAction("trash")} title="Delete" className={BULK_BTN}>
                <Trash2 className="h-4 w-4" />
              </button>
              {/* Bulk-link selected emails to a job (WEB-257). */}
              <Menu>
                <MenuButton title="Link to job" className={BULK_BTN}>
                  <LinkIcon className="h-4 w-4" />
                </MenuButton>
                <MenuItems align="start" width={220} className="max-h-64 overflow-y-auto">
                  {linkJobs.length === 0 ? (
                    <div className="px-4 py-2 text-[13px] text-faint">No jobs yet</div>
                  ) : (
                    linkJobs.map((j) => (
                      <button
                        key={j.id}
                        onClick={() => bulkLinkTo(j.id)}
                        className="flex w-full items-center px-4 py-2 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink"
                      >
                        <span className="truncate">{j.label}</span>
                      </button>
                    ))
                  )}
                </MenuItems>
              </Menu>
              <button
                onClick={() => setSelectedEmails(new Set())}
                className="ml-auto rounded-md px-2 py-1 text-[12px] text-muted hover:text-ink"
              >
                Clear
              </button>
            </div>
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto py-1">
            {visible.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] text-faint">
                {needsLinkingOnly
                  ? "Nothing needs linking — every customer email is attached to a job."
                  : debouncedQuery
                    ? `No results for "${debouncedQuery}".`
                    : filter === "unread"
                      ? "No unread conversations."
                      : "No conversations yet."}
              </p>
            ) : (
              visible.map((t) => {
                const selected = selectedEmails.has(t.key);
                const row = (
                  <div
                    key={t.key}
                    onClick={() =>
                      t.kind === "email" && tapSelects(selectedEmails.size > 0) ? toggleEmailSelect(t.key) : openThread(t)
                    }
                    role="button"
                    tabIndex={0}
                    className={`group/row flex w-full cursor-pointer items-start gap-2 px-4 py-3 text-left transition-colors lg:py-2.5 ${
                      selected ? "bg-canvas" : t.key === activeKey ? "hover:bg-canvas lg:bg-canvas" : "hover:bg-canvas"
                    }`}
                  >
                    {t.kind === "email" ? (
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleEmailSelect(t.key)}
                        onClick={(e) => e.stopPropagation()}
                        aria-label="Select email"
                        className={`mt-1 h-3.5 w-3.5 shrink-0 cursor-pointer accent-ink transition-opacity max-lg:h-4 max-lg:w-4 ${
                          selected || selectedEmails.size > 0 ? "opacity-100" : "max-lg:hidden opacity-0 group-hover/row:opacity-100"
                        }`}
                      />
                    ) : (
                      <span className="mt-1 h-3.5 w-3.5 shrink-0 max-lg:hidden" aria-hidden />
                    )}
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          {t.unreadCount > 0 ? <span className="h-2 w-2 shrink-0 rounded-full bg-ink" /> : null}
                          {t.kind === "email" && t.starred ? (
                            <Star className="h-3 w-3 shrink-0 text-amber-500" weight="fill" />
                          ) : null}
                          <span className={`truncate text-[15px] lg:text-[13px] ${t.unreadCount > 0 ? "font-semibold text-ink" : "font-medium text-ink"}`}>
                            {t.customer}
                          </span>
                        </span>
                        <span className="shrink-0 text-[11px] text-faint">{t.lastLabel}</span>
                      </div>
                      <div className="flex min-w-0 items-center gap-1.5">
                        <SourceIcon source={t.source} />
                        <span className="truncate text-[13px] text-muted lg:text-[12px]">
                          {t.preview}
                        </span>
                        {t.kind === "email" && t.threadId ? <LinkBadge state={linkMap[t.threadId]} /> : null}
                      </div>
                    </div>
                  </div>
                );
                // An email's menu (right-click, or long-press on a phone) — on a phone it's
                // where selecting starts.
                return t.kind === "email" ? (
                  <RowMenu
                    key={t.key}
                    width={190}
                    menu={
                      <>
                        <CMItem icon={CheckCircle} onSelect={() => toggleEmailSelect(t.key)}>
                          {selected ? "Deselect" : "Select"}
                        </CMItem>
                        <CMItem icon={Archive} onSelect={() => emailAction(t, "archive")}>
                          Archive
                        </CMItem>
                        <CMItem icon={Trash2} danger onSelect={() => emailAction(t, "trash")}>
                          Delete
                        </CMItem>
                      </>
                    }
                  >
                    {row}
                  </RowMenu>
                ) : (
                  row
                );
              })
            )}

            {/* Load older notes + captured emails (WEB-331) — internal streams only
                (the Inbox folder); Gmail's own list paging lives in the mailbox. */}
            {folderCfg.showJobs && canLoadOlder ? (
              <div className="px-4 py-3">
                <button
                  onClick={loadOlder}
                  disabled={loadingOlder}
                  className="flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-50"
                >
                  {loadingOlder ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Load older conversations
                </button>
              </div>
            ) : null}

            {/* Load older emails (WEB-421) — walks Gmail's own mailbox paging for the
                active folder + search; appends the older page. Shown whenever the
                connected mailbox reports another (older) page to fetch. */}
            {gmailStatus === "connected" && gmailNextToken ? (
              <div className="px-4 py-3">
                <button
                  onClick={loadOlderEmails}
                  disabled={loadingOlderEmails}
                  className="flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-50"
                >
                  {loadingOlderEmails ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Load older emails
                </button>
              </div>
            ) : null}
          </div>

          {/* Connect row — only when not connected (the "Connected" badge lives in the
              header top-right now, WEB-193). */}
          {gmailStatus !== "connected" ? (
            <button
              onClick={connectGmail}
              disabled={connecting || gmailStatus === "loading"}
              className="flex shrink-0 items-center gap-2 px-4 py-3 text-left text-[12px] text-muted hover:text-ink disabled:opacity-50"
            >
              {connecting ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/icons/google.svg" alt="" className="h-4 w-4 shrink-0" />
              )}
              {gmailStatus === "loading" ? "Checking email…" : "Connect a Gmail account"}
            </button>
          ) : null}
        </div>

        {/* Draggable divider (lg only) — a subtle full-height line; highlights on hover. */}
        <div
          onMouseDown={startResize}
          role="separator"
          aria-orientation="vertical"
          className="group/resize hidden w-3 shrink-0 cursor-col-resize items-stretch justify-center lg:flex"
        >
          <span className="w-px bg-line transition-colors group-hover/resize:bg-ink/30" />
        </div>

        {/* Right — conversation */}
        <div className={`${mobileOpen ? "flex" : "hidden lg:flex"} min-h-0 min-w-0 flex-1 flex-col overflow-hidden`}>
          {!active && pendingOpen.current ? (
            <div className="flex min-h-[260px] flex-1 items-center justify-center gap-2 text-[13px] text-faint">
              <Loader2 className="h-4 w-4 animate-spin" /> Opening…
            </div>
          ) : !active ? (
            <div className="flex min-h-[260px] flex-1 flex-col items-center justify-center text-center">
              <Mail className="h-8 w-8 text-faint" strokeWidth={1.5} />
              <p className="mt-3 text-[13px] font-medium text-ink">No conversation selected</p>
              <p className="mt-1 max-w-sm text-[13px] text-faint">
                Pick a thread on the left to read it and reply. Customer emails, Gmail and staff job-notes land here.
              </p>
            </div>
          ) : active.kind === "job" ? (
            <>
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-3 py-3 lg:px-5">
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Back to inbox"
                  className="-ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/5 lg:hidden transition-colors active:bg-ink/10"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-ink lg:text-[13px] lg:font-medium">{active.customer}</p>
                  <p className="text-[11px] text-faint">
                    {active.job!.entries.length} message{active.job!.entries.length === 1 ? "" : "s"}
                  </p>
                </div>
                <Link
                  href={`/dashboard/jobs/${active.job!.jobId}`}
                  className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-medium text-muted hover:text-ink"
                >
                  View job
                </Link>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 lg:p-5">
                {active.job!.entries.map((e) => {
                  const mine = e.kind === "message" && e.senderType === "electrician";
                  return (
                    <div key={e.id} className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
                      <SourceTag source={e.source} time={e.createdAtLabel} author={e.author} />
                      {e.kind === "note" ? (
                        <div className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5">
                          <p className="whitespace-pre-wrap text-[13px] text-muted">{e.body}</p>
                        </div>
                      ) : (
                        <div
                          className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[13px] ${
                            mine ? "bg-ink text-paper" : "border border-line bg-canvas text-ink"
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{e.body}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center gap-2 border-t border-line p-3">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && send()}
                  placeholder="Write a reply…"
                  className={REPLY_INPUT}
                />
                <button onClick={send} disabled={pending || !draft.trim()} className={SEND_BTN}>
                  {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send
                </button>
              </div>
            </>
          ) : active.kind === "project" ? (
            <>
              {/* Project comment thread (WEB-172) */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-3 py-3 lg:px-5">
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Back to inbox"
                  className="-ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/5 lg:hidden transition-colors active:bg-ink/10"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-ink lg:text-[13px] lg:font-medium">{active.customer}</p>
                  <p className="text-[11px] text-faint">
                    {active.project!.entries.length} comment{active.project!.entries.length === 1 ? "" : "s"}
                  </p>
                </div>
                <Link
                  href={`/dashboard/projects/${active.project!.projectId}`}
                  className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-medium text-muted hover:text-ink"
                >
                  View project
                </Link>
              </div>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 lg:p-5">
                {active.project!.entries.map((c) => (
                  <div key={c.id} className={`flex flex-col gap-1 ${c.isSelf ? "items-end" : "items-start"}`}>
                    <span className="flex items-center gap-1.5 text-[11px] text-faint">
                      <SourceIcon source="project" />
                      <span>{c.authorName}</span>
                      {c.createdAtLabel ? <span>· {c.createdAtLabel}</span> : null}
                    </span>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] ${
                        c.isSelf ? "bg-ink text-paper" : "border border-line bg-canvas text-ink"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{c.body}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex shrink-0 items-center gap-2 border-t border-line p-3">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && send()}
                  placeholder={`Comment on ${active.customer}…`}
                  className={REPLY_INPUT}
                />
                <button onClick={send} disabled={pending || !draft.trim()} className={SEND_BTN}>
                  {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-3 py-3 lg:px-5">
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Back to inbox"
                  className="-ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/5 lg:hidden transition-colors active:bg-ink/10"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-ink lg:text-[13px] lg:font-medium">{active.customer}</p>
                  <p className="truncate text-[11px] text-faint">
                    {emailMsgs[active.threadId!]?.[0]?.subject || "Email thread"}
                  </p>
                </div>
                {/* Per-email actions (WEB-186) — star + a Radix menu, sync to the mailbox.
                    "Create job" sits out front: turning an enquiry into a job is the
                    main thing done here, so it isn't buried in the menu. */}
                <div className="flex shrink-0 items-center gap-0.5">
                  {active.threadId && linkMap[active.threadId]?.state === "linked" ? null : (
                    <button
                      type="button"
                      onClick={createJobFromActiveEmail}
                      disabled={creatingJob}
                      aria-busy={creatingJob}
                      className="mr-1 flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-[13px] font-semibold text-white hover:bg-primary-hover disabled:opacity-80 lg:h-8 lg:text-[12px]"
                    >
                      {creatingJob ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                      {creatingJob ? "Creating…" : "Create job"}
                    </button>
                  )}
                  <button
                    onClick={() => emailAction(active, active.starred ? "unstar" : "star")}
                    aria-label={active.starred ? "Unstar" : "Star"}
                    title={active.starred ? "Unstar" : "Star"}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink max-lg:hidden"
                  >
                    <Star className={`h-4 w-4 ${active.starred ? "text-amber-500" : ""}`} weight={active.starred ? "fill" : "regular"} />
                  </button>
                  <RowDots
                    label="Email actions"
                    alwaysVisible
                    menu={
                      <>
                        <CMItem icon={Mail} onSelect={() => emailAction(active, active.unreadCount > 0 ? "read" : "unread")}>
                          {active.unreadCount > 0 ? "Mark as read" : "Mark as unread"}
                        </CMItem>
                        <CMSub icon={Toolbox} label="Link to job">
                          {linkJobs.length === 0 ? (
                            <CMItem onSelect={() => {}} disabled>
                              No jobs yet
                            </CMItem>
                          ) : (
                            linkJobs.map((j) => (
                              <CMItem key={j.id} onSelect={() => linkActiveEmailToJob(j.id)}>
                                {j.label}
                              </CMItem>
                            ))
                          )}
                        </CMSub>
                        <CMItem icon={Plus} onSelect={createJobFromActiveEmail} disabled={creatingJob}>
                          Create job from email
                        </CMItem>
                        <CMItem icon={Archive} onSelect={() => emailAction(active, "archive")}>
                          Archive
                        </CMItem>
                        <CMItem icon={Trash2} onSelect={() => emailAction(active, "trash")} danger>
                          Delete
                        </CMItem>
                        <CMSep />
                        <CMItem
                          icon={ArrowSquareOut}
                          onSelect={() => window.open(`https://mail.google.com/mail/u/0/#all/${active.threadId}`, "_blank", "noopener")}
                        >
                          Open in Gmail
                        </CMItem>
                      </>
                    }
                  />
                </div>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 lg:p-5">
                {!emailMsgs[active.threadId!] ? (
                  <p className="flex items-center gap-2 text-[13px] text-faint">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                  </p>
                ) : (
                  emailMsgs[active.threadId!].map((m) => {
                    const mine = emailOf(m.from) === (gmailAccount ?? "").toLowerCase();
                    // Inbound HTML emails render sanitised + richly (WEB-184); our own
                    // plain-text replies (and any text-only mail) stay as bubbles.
                    const html = mine ? "" : sanitizeEmailHtml(m.bodyHtml);
                    return (
                      <div key={m.id} className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
                        <SourceTag source="gmail" time={`${mine ? "You" : nameOf(m.from)} · ${fmtTime(m.date)}`} />
                        {html ? (
                          <div
                            className="w-full overflow-x-auto rounded-2xl border border-line bg-paper px-4 py-3 text-[15px] leading-relaxed lg:text-[13px] text-ink [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-3 [&_blockquote]:text-muted [&_img]:my-1 [&_img]:h-auto [&_img]:max-w-full [&_p]:my-1.5 [&_table]:max-w-full"
                            dangerouslySetInnerHTML={{ __html: html }}
                          />
                        ) : (
                          <div
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] ${
                              mine ? "bg-ink text-paper" : "border border-line bg-canvas text-ink"
                            }`}
                          >
                            <p className="whitespace-pre-wrap">{(m.body || m.snippet || "").trim()}</p>
                          </div>
                        )}
                        {m.attachments?.length ? (
                          <div className={`flex flex-wrap gap-1.5 ${mine ? "justify-end" : ""}`}>
                            {m.attachments.map((att) => (
                              <button
                                key={att.attachmentId}
                                onClick={() => downloadAttachment(m.id, att)}
                                disabled={downloadingId === att.attachmentId}
                                title={`Download ${att.filename}`}
                                className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] text-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-50"
                              >
                                {downloadingId === att.attachmentId ? (
                                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                                ) : (
                                  <Paperclip className="h-3.5 w-3.5 shrink-0 text-faint" />
                                )}
                                <span className="max-w-[180px] truncate">{att.filename}</span>
                                {att.size ? <span className="text-faint">{formatBytes(att.size)}</span> : null}
                                <Download className="h-3.5 w-3.5 shrink-0 text-faint" />
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="flex shrink-0 flex-col gap-2 border-t border-line p-3">
                {replyAttachments.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {replyAttachments.map((a, i) => (
                      <span
                        key={i}
                        className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-2 py-1 text-[12px] text-muted"
                      >
                        <Paperclip className="h-3 w-3 shrink-0 text-faint" />
                        <span className="max-w-[160px] truncate">{a.filename}</span>
                        <button
                          onClick={() => setReplyAttachments((arr) => arr.filter((_, j) => j !== i))}
                          aria-label="Remove attachment"
                          className="text-faint hover:text-ink"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => replyFileRef.current?.click()}
                    aria-label="Attach files"
                    title="Attach files"
                    className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full text-muted hover:bg-ink/5 hover:text-ink transition-colors active:bg-ink/10"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>
                  <input ref={replyFileRef} type="file" multiple onChange={onReplyFiles} className="hidden" />
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && send()}
                    placeholder={`Reply to ${active.customer}…`}
                    className={REPLY_INPUT}
                  />
                  <button onClick={send} disabled={pending || !draft.trim() || !emailMsgs[active.threadId!]} className={SEND_BTN}>
                    {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {composing ? <ComposeModal onClose={() => setComposing(false)} onSent={() => void refresh()} /> : null}
    </div>
  );
}
