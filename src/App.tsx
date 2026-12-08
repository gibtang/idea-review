import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowDownToLine, ArrowRight, ArrowUpRight, Check, CheckCircle2, ChevronDown, CircleAlert,
  Clock3, Command, Copy, Eye, EyeOff, FileText, FlaskConical, Lightbulb, LoaderCircle, LogOut, Menu,
  MessageSquareText, Plus, RefreshCw, Search, Settings2, ShieldCheck, Sparkles, SquarePen,
  StickyNote, X,
} from "lucide-react";
import { api, retryResponse, runRound, type IdeaDraft } from "./api";
import { MODELS, REVIEW_TEMPLATE, type Idea, type IdeaSummary, type ModelKey, type ModelResponse, type ResearchSource, type Round, type Settings } from "./types";

function dateLabel(value: string) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

function shortDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(value));
}

function getSelectedText(fallback: string) {
  const selection = window.getSelection()?.toString().trim();
  return selection || fallback;
}

type AuthView = "login" | "register" | "forgot" | "reset";

function PasswordField(props: {
  label?: string;
  ariaLabel?: string;
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minLength?: number;
  required?: boolean;
}) {
  const [shown, setShown] = useState(false);
  const input = (
    <span className="password-box">
      <input
        type={shown ? "text" : "password"}
        autoComplete={props.autoComplete}
        aria-label={props.ariaLabel}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        placeholder={props.placeholder}
        minLength={props.minLength}
        required={props.required}
      />
      <button
        type="button"
        className="password-toggle"
        aria-label={shown ? "Hide password" : "Show password"}
        onClick={() => setShown(!shown)}
      >
        {shown ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>
    </span>
  );
  return props.label ? <label>{props.label}{input}</label> : input;
}

function AuthShell(props: { eyebrow: string; heading: string; intro: string; children: ReactNode }) {
  return <main className="auth-shell">
    <div className="auth-art">
      <div className="auth-brand"><span className="brand-mark"><Sparkles size={18} /></span> idea review</div>
      <div className="auth-art-copy">
        <span className="eyebrow eyebrow-light">A clearer way to think</span>
        <h1>Good ideas get<br />better questions.</h1>
        <p>Bring a few sharp minds to the table. Compare perspectives, follow the thread, and decide what to do next.</p>
      </div>
      <div className="auth-orbit orbit-one" /><div className="auth-orbit orbit-two" />
      <div className="auth-art-foot"><span>ONE IDEA, MANY ANGLES</span><span>01 — 04</span></div>
    </div>
    <section className="auth-form-wrap">
      <div className="auth-mobile-brand"><span className="brand-mark"><Sparkles size={18} /></span> idea review</div>
      <div className="auth-form-card">
        <span className="eyebrow">{props.eyebrow}</span>
        <h2>{props.heading}</h2>
        <p className="muted auth-intro">{props.intro}</p>
        {props.children}
        <div className="auth-private"><ShieldCheck size={16} /> Private workspace · Your ideas stay yours</div>
      </div>
      <div className="auth-footnote">Made for the ideas worth taking seriously.</div>
    </section>
  </main>;
}

function AuthLinks(props: { onNavigate: (view: AuthView) => void; views: AuthView[]; labels: Record<AuthView, string> }) {
  return <div className="auth-links">
    {props.views.map((view) => (
      <button key={view} type="button" className="text-link" onClick={() => props.onNavigate(view)}>{props.labels[view]}</button>
    ))}
  </div>;
}

const AUTH_LINK_LABELS: Record<AuthView, string> = {
  login: "Sign in",
  register: "Create account",
  forgot: "Forgot password?",
  reset: "Reset password",
};

function Login({ onLogin, onNavigate }: { onLogin: (email: string, password: string) => Promise<void>; onNavigate: (view: AuthView) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try { await onLogin(email, password); }
    catch (e) { setError(e instanceof Error ? e.message : "Sign-in failed."); }
    finally { setBusy(false); }
  }
  return <AuthShell eyebrow="Your private workspace" heading="Welcome back" intro="Sign in to pick up where your thinking left off.">
    <form className="stack-form" onSubmit={submit}>
      <label>Email address<input autoComplete="username" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required /></label>
      <PasswordField label="Password" autoComplete="current-password" value={password} onChange={setPassword} placeholder="Enter your password" required />
      {error && <div className="inline-error"><CircleAlert size={16} />{error}</div>}
      <button className="button button-primary button-wide" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17} /> : <>Sign in <ArrowRight size={17} /></>}</button>
    </form>
    <AuthLinks onNavigate={onNavigate} views={["forgot", "register"]} labels={AUTH_LINK_LABELS} />
  </AuthShell>;
}

function Register({ onRegister, onNavigate }: { onRegister: (email: string, password: string) => Promise<void>; onNavigate: (view: AuthView) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 12) { setError("Password must contain at least 12 characters."); return; }
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setBusy(true);
    try { await onRegister(email, password); }
    catch (e) { setError(e instanceof Error ? e.message : "Sign-up failed."); }
    finally { setBusy(false); }
  }
  return <AuthShell eyebrow="Get started" heading="Create your workspace" intro="One account keeps every idea, round, and decision in one place.">
    <form className="stack-form" onSubmit={submit}>
      <label>Email address<input autoComplete="username" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required /></label>
      <PasswordField label="Password" autoComplete="new-password" value={password} onChange={setPassword} placeholder="At least 12 characters" minLength={12} required />
      <PasswordField label="Confirm password" autoComplete="new-password" value={confirm} onChange={setConfirm} placeholder="Repeat your password" minLength={12} required />
      {error && <div className="inline-error"><CircleAlert size={16} />{error}</div>}
      <button className="button button-primary button-wide" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17} /> : <>Create account <ArrowRight size={17} /></>}</button>
    </form>
    <AuthLinks onNavigate={onNavigate} views={["login"]} labels={AUTH_LINK_LABELS} />
  </AuthShell>;
}

function Forgot({ onNavigate }: { onNavigate: (view: AuthView) => void }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      await api.forgotPassword(email);
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally { setBusy(false); }
  }
  return <AuthShell eyebrow="Password help" heading="Reset your password" intro="We email you a link to choose a new password.">
    {sent ? <>
      <p className="muted auth-intro">If an account exists for <strong>{email}</strong>, the reset link is on its way. It expires in 1 hour.</p>
      <AuthLinks onNavigate={onNavigate} views={["login"]} labels={AUTH_LINK_LABELS} />
    </> : <form className="stack-form" onSubmit={submit}>
      <label>Email address<input autoComplete="username" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required /></label>
      {error && <div className="inline-error"><CircleAlert size={16} />{error}</div>}
      <button className="button button-primary button-wide" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17} /> : <>Send reset link <ArrowRight size={17} /></>}</button>
    </form>}
    {!sent && <AuthLinks onNavigate={onNavigate} views={["login"]} labels={AUTH_LINK_LABELS} />}
  </AuthShell>;
}

function Reset({ token, onNavigate }: { token: string; onNavigate: (view: AuthView) => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 12) { setError("Password must contain at least 12 characters."); return; }
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      await api.resetPassword(token, password);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reset failed.");
    } finally { setBusy(false); }
  }
  if (!token || done) return <AuthShell
    eyebrow={done ? "All set" : "Password help"}
    heading={done ? "Password updated" : "Reset link needed"}
    intro={done
      ? "Sign in with your new password. All other sessions were signed out."
      : "Open the reset link from your email, or request a new one."}>
    <AuthLinks onNavigate={onNavigate} views={["forgot", "login"]} labels={AUTH_LINK_LABELS} />
  </AuthShell>;
  return <AuthShell eyebrow="Password help" heading="Choose a new password" intro="At least 12 characters. You will sign in again afterward.">
    <form className="stack-form" onSubmit={submit}>
      <PasswordField label="New password" autoComplete="new-password" value={password} onChange={setPassword} placeholder="At least 12 characters" minLength={12} required />
      <PasswordField label="Confirm password" autoComplete="new-password" value={confirm} onChange={setConfirm} placeholder="Repeat your password" minLength={12} required />
      {error && <div className="inline-error"><CircleAlert size={16} />{error}</div>}
      <button className="button button-primary button-wide" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17} /> : <>Update password <ArrowRight size={17} /></>}</button>
    </form>
  </AuthShell>;
}

function ModelBadge({ modelKey, compact = false }: { modelKey: ModelKey; compact?: boolean }) {
  const model = MODELS.find((item) => item.key === modelKey)!;
  return <span className={`model-badge badge-${model.hue} ${compact ? "badge-compact" : ""}`}><span className="model-dot" />{model.label}</span>;
}

function SourceList({ sources }: { sources: ResearchSource[] }) {
  if (!sources.length) return <p className="muted small">No matching sources found.</p>;
  return <div className="source-list">{sources.map((source, i) => <a className="source-item" href={source.url} target="_blank" rel="noreferrer" key={`${source.url}-${i}`}>
    <span className="source-index">{String(i + 1).padStart(2, "0")}</span>
    <span className="source-copy"><strong>{source.title}</strong><small>{new URL(source.url).hostname}{source.publishedDate ? ` · ${source.publishedDate}` : ""}</small></span>
    <ArrowUpRight size={15} />
  </a>)}</div>;
}

function ResponseCard({ response, onRetry, onNotes, onInclude, retrying }: {
  response: ModelResponse; onRetry: (response: ModelResponse) => void;
  onNotes: (text: string) => void; onInclude: (text: string, key: ModelKey) => void; retrying: boolean;
}) {
  const model = MODELS.find((item) => item.key === response.model_key)!;
  const selectionOrAll = () => getSelectedText(response.content);
  return <article className={`response-card response-${model.hue}`}>
    <header className="response-head">
      <div className="response-model"><span className={`provider-glyph glyph-${model.hue}`}>{model.label.slice(0, 1)}</span><div><strong>{model.label}</strong><small title={response.model_id}>{response.model_id}</small></div></div>
      <div className="response-state">
        {response.status === "pending" ? <span className="state-pending"><LoaderCircle size={14} className="spin" /> Thinking</span> : null}
        {response.status === "complete" ? <span className="state-done"><CheckCircle2 size={14} /> Ready</span> : null}
        {response.status === "failed" ? <span className="state-failed"><CircleAlert size={14} /> Failed</span> : null}
      </div>
    </header>
    {response.status === "pending" && <div className="response-loading"><span /><span /><span /><small>Working through the prompt…</small></div>}
    {response.status === "failed" && <div className="response-error"><p>{response.error}</p>{response.error.startsWith("Research failed:") ? <small>Update the search query and start a new round.</small> : <button className="button button-subtle button-small" disabled={retrying} onClick={() => onRetry(response)}>{retrying ? <LoaderCircle size={14} className="spin" /> : <RefreshCw size={14} />} Retry this model</button>}</div>}
    {response.status === "complete" && <>
      <div className="markdown-body"><ReactMarkdown remarkPlugins={[remarkGfm]}>{response.content}</ReactMarkdown></div>
      <footer className="response-foot">
        <span>{response.cost !== null ? `$${Number(response.cost).toFixed(5)}` : "Cost unavailable"}{response.duration_ms ? ` · ${(response.duration_ms / 1000).toFixed(1)}s` : ""}{response.attempt > 1 ? ` · Attempt ${response.attempt}` : ""}</span>
        <div><button title="Add selected text, or the full answer, to your notes" onClick={() => onNotes(selectionOrAll())}><StickyNote size={14} /> Note</button><button title="Include selected text, or the full answer, in the next prompt" onClick={() => onInclude(selectionOrAll(), response.model_key)}><MessageSquareText size={14} /> Follow up</button></div>
      </footer>
    </>}
  </article>;
}

export default function App() {
  const [user, setUser] = useState<{ email: string } | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authView, setAuthView] = useState<AuthView>(() =>
    location.pathname === "/register" ? "register"
      : location.pathname === "/forgot" ? "forgot"
      : location.pathname === "/reset" ? "reset" : "login");
  const [resetToken, setResetToken] = useState(() =>
    location.pathname === "/reset" ? new URLSearchParams(location.search).get("token") ?? "" : "");
  const [ideas, setIdeas] = useState<IdeaSummary[]>([]);
  const [activeId, setActiveId] = useState("");
  const [idea, setIdea] = useState<Idea | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [passwordCurrent, setPasswordCurrent] = useState("");
  const [passwordNew, setPasswordNew] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [createMode, setCreateMode] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [prompt, setPrompt] = useState("");
  const [selectedModels, setSelectedModels] = useState<ModelKey[]>(["gpt", "claude"]);
  const [researchEnabled, setResearchEnabled] = useState(false);
  const [researchQuery, setResearchQuery] = useState("");
  const [draftReadyKey, setDraftReadyKey] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [searchText, setSearchText] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const saveTimer = useRef<number | undefined>(undefined);
  const draftTimer = useRef<number | undefined>(undefined);
  const draftWriteQueue = useRef<Promise<void>>(Promise.resolve());
  const draftWriteVersion = useRef(0);
  const workspaceRef = useRef<HTMLElement>(null);
  const draftStateRef = useRef({ user, activeId, createMode, draftReadyKey, newTitle, newDescription, prompt, selectedModels, researchEnabled, researchQuery });
  draftStateRef.current = { user, activeId, createMode, draftReadyKey, newTitle, newDescription, prompt, selectedModels, researchEnabled, researchQuery };

  const loadIdeas = useCallback(async () => {
    const data = await api.ideas(); setIdeas(data.ideas);
  }, []);
  const loadIdea = useCallback(async (id: string, skipDraftFlush = false) => {
    if (!skipDraftFlush) await flushCurrentDraft();
    setDraftReadyKey("");
    const [detail, saved] = await Promise.all([api.idea(id), api.draft(id)]);
    const draft = saved.draft as IdeaDraft | null;
    setIdea(detail); setActiveId(id); setCreateMode(false); setError("");
    setPrompt(draft?.prompt ?? (detail.rounds.length ? "" : REVIEW_TEMPLATE));
    setSelectedModels(draft?.selectedModels ?? ["gpt", "claude"]);
    setResearchQuery(draft?.researchQuery ?? ""); setResearchEnabled(draft?.researchEnabled ?? false);
    setDraftReadyKey(id);
    setSidebarOpen(false);
  }, []);

  async function openNewIdea() {
    await flushCurrentDraft();
    setDraftReadyKey("");
    const saved = await api.draft("new");
    const draft = saved.draft as { newTitle: string; newDescription: string } | null;
    setNewTitle(draft?.newTitle ?? ""); setNewDescription(draft?.newDescription ?? "");
    setCreateMode(true); setIdea(null); setActiveId(""); setError(""); setSidebarOpen(false);
    setDraftReadyKey("new");
  }

  function enqueueDraftSave(key: string, payload: IdeaDraft | { newTitle: string; newDescription: string }) {
    const next = draftWriteQueue.current.catch(() => undefined).then(() => api.saveDraft(key, payload)).then(() => undefined);
    draftWriteQueue.current = next;
    return next;
  }

  async function flushCurrentDraft() {
    const current = draftStateRef.current;
    const key = current.createMode ? "new" : current.activeId;
    if (!current.user || !key || current.draftReadyKey !== key) return;
    if (draftTimer.current) window.clearTimeout(draftTimer.current);
    const payload = key === "new"
      ? { newTitle: current.newTitle, newDescription: current.newDescription }
      : { prompt: current.prompt, selectedModels: current.selectedModels, researchEnabled: current.researchEnabled, researchQuery: current.researchQuery };
    await enqueueDraftSave(key, payload).then(() => setDraftStatus("Saved"))
      .catch((e) => setError(e instanceof Error ? e.message : "Draft could not be saved."));
  }

  useEffect(() => {
    api.me().then(({ user: found }) => setUser(found)).catch(() => setUser(null)).finally(() => setAuthReady(true));
  }, []);

  useEffect(() => {
    if (!user) return;
    Promise.all([loadIdeas(), api.settings().then(setSettings)]).catch((e) => setError(e.message));
  }, [user, loadIdeas]);

  const draftTargetKey = createMode ? "new" : activeId;
  useEffect(() => {
    if (!user || !draftTargetKey || draftReadyKey !== draftTargetKey) return;
    const key = draftTargetKey;
    const payload = key === "new"
      ? { newTitle, newDescription }
      : { prompt, selectedModels, researchEnabled, researchQuery };
    const version = ++draftWriteVersion.current;
    setDraftStatus("Saving…");
    if (draftTimer.current) window.clearTimeout(draftTimer.current);
    draftTimer.current = window.setTimeout(() => {
      enqueueDraftSave(key, payload).then(() => {
        if (draftWriteVersion.current === version) setDraftStatus("Saved");
      }).catch((e) => {
        if (draftWriteVersion.current === version) { setDraftStatus("Save failed"); setError(e instanceof Error ? e.message : "Draft could not be saved."); }
      });
    }, 450);
    return () => { if (draftTimer.current) window.clearTimeout(draftTimer.current); };
  }, [user, draftTargetKey, draftReadyKey, newTitle, newDescription, prompt, selectedModels, researchEnabled, researchQuery]);

  useEffect(() => {
    if (!activeId || !user) return;
    let cancelled = false;
    api.idea(activeId).then((item) => { if (!cancelled) setIdea(item); }).catch((e) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [activeId, user]);

  const filteredIdeas = useMemo(() => ideas.filter((item) => `${item.title} ${item.description}`.toLowerCase().includes(searchText.toLowerCase())), [ideas, searchText]);

  const navigateAuth = useCallback((view: AuthView) => {
    setAuthView(view);
    history.pushState(null, "", view === "login" ? "/" : `/${view}`);
  }, []);

  useEffect(() => {
    const onPop = () => {
      const path = location.pathname;
      setAuthView(path === "/register" ? "register" : path === "/forgot" ? "forgot" : path === "/reset" ? "reset" : "login");
      if (path === "/reset") setResetToken(new URLSearchParams(location.search).get("token") ?? "");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  async function login(email: string, password: string) {
    const data = await api.login(email, password); setUser(data.user);
  }

  async function register(email: string, password: string) {
    const data = await api.register(email, password); setUser(data.user);
  }

  async function logout() {
    await api.logout().catch(() => undefined);
    setUser(null); setIdea(null); setIdeas([]); setActiveId(""); setSettings(null); setDraftReadyKey("");
  }

  async function createIdea(event: FormEvent) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const created = await api.createIdea(newTitle, newDescription);
      setDraftReadyKey("");
      await loadIdeas();
      setNewTitle(""); setNewDescription("");
      await loadIdea(created.id, true);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create idea."); }
    finally { setBusy(false); }
  }

  function mergeRound(roundId: string, update: (current: Round) => Round, create?: Round) {
    setIdea((current) => {
      if (!current) return current;
      const found = current.rounds.some((round) => round.id === roundId);
      const rounds = found ? current.rounds.map((round) => round.id === roundId ? update(round) : round) : create ? [...current.rounds, create] : current.rounds;
      return { ...current, rounds };
    });
  }

  function streamHandlers(submittedPrompt: string, query: string, clearDraftOnStart = false) {
    let streamedRoundId = "";
    return {
      started: ({ roundId, roundNumber, responses }: { roundId: string; roundNumber: number; responses: ModelResponse[] }) => {
        streamedRoundId = roundId;
        if (clearDraftOnStart) {
          ++draftWriteVersion.current;
          draftWriteQueue.current = draftWriteQueue.current.catch(() => undefined)
            .then(() => api.deleteDraft(activeId)).then(() => undefined);
        }
        const existing = idea?.rounds.find((round) => round.id === roundId);
        if (existing) {
          mergeRound(roundId, (round) => ({ ...round, responses: [...round.responses, ...responses] }));
        } else {
          const next: Round = { id: roundId, idea_id: activeId, round_number: roundNumber, prompt: submittedPrompt,
            research_query: query, research: [], created_at: new Date().toISOString(), responses };
          mergeRound(roundId, (round) => round, next);
        }
      },
      research: ({ sources }: { sources: ResearchSource[] }) => {
        if (streamedRoundId) mergeRound(streamedRoundId, (round) => ({ ...round, research: sources }));
      },
      research_error: ({ error: message }: { error: string }) => setError(`Research failed: ${message}`),
      response: (response: ModelResponse) => {
        mergeRound(response.round_id, (round) => ({ ...round, responses: round.responses.map((item) => item.id === response.id ? response : item) }));
      },
      complete: () => {
        setRunning(false);
        draftWriteQueue.current.catch(() => undefined).then(() => loadIdea(activeId, true).catch((e) => setError(e.message)));
        loadIdeas().catch(() => undefined);
      },
    };
  }

  async function submitRound(event: FormEvent) {
    event.preventDefault();
    if (!idea || running) return;
    if (!selectedModels.length) { setError("Select at least one model."); return; }
    if (researchEnabled && !researchQuery.trim()) { setError("Write the search query that Exa will receive."); return; }
    const submittedPrompt = prompt.trim(); const query = researchEnabled ? researchQuery.trim() : "";
    setError(""); setNotice(""); setRunning(true);
    try {
      if (draftTimer.current) window.clearTimeout(draftTimer.current);
      await enqueueDraftSave(idea.id, { prompt, selectedModels, researchEnabled, researchQuery }).catch((e) => setError(e instanceof Error ? e.message : "Draft could not be saved."));
      await runRound(idea.id, { prompt: submittedPrompt, modelKeys: selectedModels, researchEnabled, researchQuery: query }, streamHandlers(submittedPrompt, query, true));
    } catch (e) { setRunning(false); setError(e instanceof Error ? e.message : "Could not start this round."); loadIdea(idea.id).catch(() => undefined); }
  }

  async function retry(response: ModelResponse) {
    if (running) return;
    setRunning(true); setError("");
    try { await retryResponse(response.round_id, response.model_key, streamHandlers("", "")); }
    catch (e) { setRunning(false); setError(e instanceof Error ? e.message : "Retry failed."); loadIdea(activeId).catch(() => undefined); }
  }

  function updateIdea(patch: Record<string, unknown>) {
    if (!idea) return;
    const local: Partial<Idea> = {};
    for (const [key, value] of Object.entries(patch)) {
      if (key === "decisionReason") local.decision_reason = value as string;
      else if (key === "nextStep") local.next_step = value as string;
      else if (["notes", "decision", "title", "description"].includes(key)) Object.assign(local, { [key]: value });
    }
    setIdea((current) => current ? { ...current, ...local } : current);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    const id = idea.id;
    setNotice("Saving…");
    saveTimer.current = window.setTimeout(() => {
      api.patchIdea(id, patch).then(() => {
        setNotice("Saved"); window.setTimeout(() => setNotice((value) => value === "Saved" ? "" : value), 1800);
        loadIdeas().catch(() => undefined);
      }).catch((e) => setError(e.message));
    }, 450);
  }

  function addToNotes(text: string) {
    if (!idea || !text) return;
    const heading = "\n\n---\n";
    const next = idea.notes ? `${idea.notes}${heading}${text}` : text;
    updateIdea({ notes: next }); setNotice("Added to working draft");
  }

  function includeInPrompt(text: string, key: ModelKey) {
    if (!text) return;
    const label = MODELS.find((model) => model.key === key)?.label ?? key;
    setPrompt((current) => `${current}${current ? "\n\n" : ""}Context from ${label}:\n${text}`);
    setNotice("Added to follow-up prompt");
    workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }

  async function exportIdea() {
    if (!idea) return;
    setError("");
    try {
      const file = await api.exportIdea(idea.id);
      const blob = new Blob([file.text], { type: "text/markdown;charset=utf-8" });
      const link = document.createElement("a"); link.href = URL.createObjectURL(blob);
      link.download = decodeURIComponent(file.filename); link.click(); URL.revokeObjectURL(link.href);
    } catch (e) { setError(e instanceof Error ? e.message : "Export failed."); }
  }

  async function saveSettings(event: FormEvent) {
    event.preventDefault(); if (!settings) return;
    setSettingsError(""); setSettingsSaved(false);
    try { const saved = await api.saveSettings(settings); setSettings(saved); setSettingsSaved(true); }
    catch (e) { setSettingsError(e instanceof Error ? e.message : "Could not save settings."); }
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault(); setPasswordMessage("");
    try {
      await api.password(passwordCurrent, passwordNew);
      setPasswordMessage("Password changed. Sign in with the new password."); setPasswordCurrent(""); setPasswordNew("");
      setTimeout(logout, 1300);
    } catch (e) { setPasswordMessage(e instanceof Error ? e.message : "Password change failed."); }
  }

  if (!authReady) return <div className="boot-screen"><span className="brand-mark"><Sparkles size={18} /></span><LoaderCircle size={20} className="spin" /></div>;
  if (!user) {
    if (authView === "register") return <Register onRegister={register} onNavigate={navigateAuth} />;
    if (authView === "forgot") return <Forgot onNavigate={navigateAuth} />;
    if (authView === "reset") return <Reset token={resetToken} onNavigate={navigateAuth} />;
    return <Login onLogin={login} onNavigate={navigateAuth} />;
  }

  return <div className="app-shell">
    <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
      <div className="sidebar-brand"><span className="brand-mark"><Sparkles size={17} /></span><span>idea review</span><button className="sidebar-close icon-button" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={18} /></button></div>
      <button className="new-idea-button" disabled={running} onClick={() => openNewIdea().catch((e) => setError(e.message))}><Plus size={17} /> New idea <span>⌘ K</span></button>
      <div className="sidebar-section-head"><span>Your ideas</span><span className="count-pill">{ideas.length}</span></div>
      <label className="sidebar-search"><Search size={15} /><input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Find an idea" /></label>
      <div className="idea-list">
        {filteredIdeas.map((item) => <button key={item.id} disabled={running} className={`idea-nav-item ${activeId === item.id ? "active" : ""}`} onClick={() => loadIdea(item.id).catch((e) => setError(e.message))}>
          <span className="idea-nav-icon"><Lightbulb size={16} /></span><span className="idea-nav-copy"><strong>{item.title}</strong><small>{item.decision ? item.decision : shortDate(item.updated_at)}</small></span><ChevronDown size={14} className="nav-chevron" />
        </button>)}
        {!filteredIdeas.length && <div className="sidebar-empty">{ideas.length ? "No matching ideas." : "Your first idea starts here."}</div>}
      </div>
      <div className="sidebar-bottom">
        <button className="settings-nav" onClick={() => { setSettingsOpen(true); setSettingsError(""); }}><Settings2 size={17} /><span>Settings</span><span className="nav-spacer" /> <span className="shortcut">⌘ ,</span></button>
        <div className="profile-row"><div className="avatar">{user.email.slice(0, 1).toUpperCase()}</div><div className="profile-copy"><strong>{user.email}</strong><small>Private workspace</small></div><button className="icon-button logout-button" onClick={logout} title="Sign out"><LogOut size={16} /></button></div>
      </div>
    </aside>
    {sidebarOpen && <button className="sidebar-scrim" onClick={() => setSidebarOpen(false)} aria-label="Close menu" />}

    <main className="main-shell">
      <header className="topbar"><button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu size={19} /></button><div className="breadcrumb"><span>Workspace</span><span className="crumb-divider">/</span><strong>{createMode ? "New idea" : idea?.title ?? "Ideas"}</strong></div><div className="topbar-actions"><span className="secure-label"><span /> Private</span>{idea && <button className="button button-outline button-small" onClick={exportIdea}><ArrowDownToLine size={15} /> Export MD</button>}<button className="icon-button top-settings" onClick={() => setSettingsOpen(true)} title="Settings"><Settings2 size={18} /></button></div></header>
      <div className="page-content">
        {error && <div className="global-alert"><CircleAlert size={16} />{error}<button onClick={() => setError("")} aria-label="Dismiss"><X size={15} /></button></div>}
        {notice && <div className="save-notice"><Check size={14} />{notice}</div>}
        {createMode ? <section className="create-view">
          <div className="page-heading"><span className="eyebrow">A new line of thinking</span><h1>What are you exploring?</h1><p>Give the idea a name and enough context for useful feedback.</p></div>
          <form className="create-card" onSubmit={createIdea}>
            <label>Idea name<input autoFocus value={newTitle} onChange={(e) => setNewTitle(e.target.value)} maxLength={140} placeholder="e.g. A calmer way to manage team handoffs" required /></label>
            <label>Describe the idea<textarea value={newDescription} onChange={(e) => setNewDescription(e.target.value)} rows={7} maxLength={20000} placeholder="What is the problem? Who has it? How might your product help? Add any assumptions you want the models to challenge." required /></label>
            <div className="create-footer"><span><ShieldCheck size={15} /> Private draft · {draftStatus || "Autosaves as you type"}</span><button className="button button-primary" disabled={busy || draftReadyKey !== "new"}>{busy ? <LoaderCircle size={16} className="spin" /> : <>Create idea <ArrowRight size={16} /></>}</button></div>
          </form>
        </section> : idea ? <>
          <section className="idea-overview">
            <div className="overview-topline"><div className="idea-kicker"><span className="kicker-mark"><Lightbulb size={16} /></span> PRODUCT IDEA <span className="kicker-sep">·</span> STARTED {shortDate(idea.created_at).toUpperCase()}</div><span className="autosave-label">{notice === "Saving…" ? <><LoaderCircle size={13} className="spin" /> Saving</> : <><Check size={13} /> Autosaved</>}</span></div>
            <h1>{idea.title}</h1>
            <p className="idea-description">{idea.description}</p>
            <div className="overview-bottom"><div className="round-count"><span className="round-count-icon"><MessageSquareText size={15} /></span>{idea.rounds.length} {idea.rounds.length === 1 ? "round" : "rounds"} of thinking</div>{idea.decision && <span className={`decision-chip decision-${idea.decision}`}>{idea.decision === "pursue" ? "↗" : idea.decision === "pause" ? "Ⅱ" : "×"} {idea.decision}</span>}</div>
          </section>

          {idea.rounds.map((round) => <section className="round-section" key={round.id}>
            <div className="round-heading"><span className="round-number">{String(round.round_number).padStart(2, "0")}</span><div><h2>Round {round.round_number}</h2><p><Clock3 size={13} /> {dateLabel(round.created_at)}</p></div><span className="round-heading-rule" /></div>
            <article className="prompt-card"><div className="prompt-label"><span><SquarePen size={14} /> PROMPT</span><button className="icon-button prompt-copy" title="Copy prompt" onClick={() => navigator.clipboard.writeText(round.prompt)}><Copy size={14} /></button></div><div className="prompt-copy-text">{round.prompt}</div>{round.research_query && <div className="research-inline"><Search size={14} /><span>Researched: “{round.research_query}”</span></div>}</article>
            {!!round.research.length && <div className="research-block"><div className="research-title"><span className="research-symbol"><FlaskConical size={15} /></span><div><strong>Shared research</strong><small>One Exa search · same sources for each model</small></div><span className="source-count">{round.research.length} sources</span></div><SourceList sources={round.research} /></div>}
            <div className="response-grid">{round.responses.map((response) => <ResponseCard key={response.id} response={response} retrying={running} onRetry={retry} onNotes={addToNotes} onInclude={includeInPrompt} />)}</div>
          </section>)}

          <section className="draft-panel">
            <div className="section-title-row"><div className="section-glyph draft-glyph"><StickyNote size={17} /></div><div><h2>Working draft</h2><p>Keep the details you want to carry forward.</p></div><span className="autosave-mini"><Check size={13} /> Autosaved</span></div>
            <textarea className="draft-textarea" value={idea.notes} onChange={(e) => updateIdea({ notes: e.target.value })} placeholder="Capture useful passages, patterns, open questions, and your own thinking…" rows={5} />
            <div className="draft-hint">Select a passage in a response and choose <strong>Note</strong> to add it here.</div>
          </section>

          <section className="decision-panel">
            <div className="section-title-row"><div className="section-glyph decision-glyph"><Command size={17} /></div><div><h2>Your call</h2><p>Turn the discussion into a next move.</p></div></div>
            <div className="decision-options" role="group" aria-label="Idea decision">
              {[{ key: "pursue", label: "Pursue", icon: <ArrowRight size={15} />, description: "Worth a next step" }, { key: "pause", label: "Pause", icon: <Clock3 size={15} />, description: "Come back later" }, { key: "drop", label: "Drop", icon: <X size={15} />, description: "Not the right idea" }].map((option) => <button key={option.key} className={`decision-option ${idea.decision === option.key ? `selected selected-${option.key}` : ""}`} onClick={() => updateIdea({ decision: idea.decision === option.key ? "" : option.key })}><span className="decision-option-icon">{option.icon}</span><strong>{option.label}</strong><small>{option.description}</small>{idea.decision === option.key && <Check size={15} className="option-check" />}</button>)}
            </div>
            <div className="decision-fields"><label>Why this decision?<textarea value={idea.decision_reason} onChange={(e) => updateIdea({ decisionReason: e.target.value })} rows={3} placeholder="What tipped the balance? Which response or assumption mattered most?" /></label><label>Next step<textarea value={idea.next_step} onChange={(e) => updateIdea({ nextStep: e.target.value })} rows={3} placeholder="What will you do next? Keep it concrete." /></label></div>
          </section>

          <section className="composer-section" ref={workspaceRef}>
            <div className="composer-heading"><div className="section-glyph composer-glyph"><MessageSquareText size={17} /></div><div><span className="eyebrow">Keep the conversation going</span><h2>{idea.rounds.length ? "Ask a follow-up" : "Start your first round"}</h2><p>Every selected model gets the same prompt. Replies arrive independently.</p></div></div>
            <form className="composer-card" onSubmit={submitRound}>
              <label className="sr-only" htmlFor="round-prompt">Prompt for the selected models</label>
              <textarea id="round-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={6} maxLength={20000} placeholder="What do you want to understand, challenge, or develop next?" required />
              <div className="composer-tools"><button type="button" className="template-button" onClick={() => setPrompt(REVIEW_TEMPLATE)}><Sparkles size={14} />{prompt === REVIEW_TEMPLATE ? "Review template" : "Use review template"}</button><span className="draft-save-status">{draftStatus || "Draft autosaves"}</span><span>{prompt.length.toLocaleString()} / 20,000</span></div>
              <div className="model-select-head"><div><strong>Ask these models</strong><small>Select one to four</small></div>{selectedModels.length > 0 && <button type="button" className="select-all" onClick={() => setSelectedModels(selectedModels.length === 4 ? [] : MODELS.map((m) => m.key))}>{selectedModels.length === 4 ? "Clear all" : "Select all"}</button>}</div>
              <div className="model-select-grid">{MODELS.map((model) => <button key={model.key} type="button" className={`model-select model-${model.hue} ${selectedModels.includes(model.key) ? "chosen" : ""}`} onClick={() => setSelectedModels((current) => current.includes(model.key) ? current.filter((key) => key !== model.key) : current.length < 4 ? [...current, model.key] : current)}><span className={`provider-glyph glyph-${model.hue}`}>{model.label.slice(0, 1)}</span><span className="model-select-copy"><strong>{model.label}</strong><small>{settings?.modelIds[model.key] ?? "Loading model…"}</small></span><span className="model-check">{selectedModels.includes(model.key) ? <Check size={14} /> : null}</span></button>)}</div>
              <div className="research-toggle-row"><div className="research-toggle-copy"><span className="research-icon"><Search size={15} /></span><span><strong>Ground this round in web research</strong><small>Search once with Exa and share sources with every selected model.</small></span></div><button type="button" role="switch" aria-checked={researchEnabled} className={`switch ${researchEnabled ? "switch-on" : ""}`} onClick={() => setResearchEnabled((value) => !value)}><span /></button></div>
              {researchEnabled && <div className="research-query-wrap"><label htmlFor="research-query">Search query <span>Exa may use queries to improve its models.</span></label><textarea id="research-query" value={researchQuery} onChange={(e) => setResearchQuery(e.target.value)} rows={2} maxLength={1200} placeholder="Write only the query you want Exa to receive. The product idea is not sent automatically." required /></div>}
              <div className="composer-submit-row"><div className="private-note"><ShieldCheck size={15} /> Provider data collection blocked <button type="button" onClick={() => setSettingsOpen(true)}>Privacy settings</button></div><button className="button button-primary send-button" disabled={running || !prompt.trim() || !selectedModels.length}>{running ? <><LoaderCircle size={16} className="spin" /> Models are thinking</> : <>Send to {selectedModels.length || "—"} {selectedModels.length === 1 ? "model" : "models"} <ArrowRight size={16} /></>}</button></div>
            </form>
          </section>
          <footer className="page-foot"><span>IDEA REVIEW</span><span>{idea.rounds.length ? `${idea.rounds.length} ROUND${idea.rounds.length === 1 ? "" : "S"} SAVED` : "READY FOR A FIRST PASS"}</span></footer>
        </> : <section className="empty-home">
          <div className="empty-stamp"><Lightbulb size={23} /></div><span className="eyebrow">A workspace for your next big thing</span><h1>Start with the idea.<br /><em>Find the better question.</em></h1><p>Set your thinking beside GPT, Claude, Gemini, and Grok. Compare their perspectives, keep what matters, and make the call yourself.</p><button className="button button-primary" onClick={() => openNewIdea().catch((e) => setError(e.message))}><Plus size={16} /> Explore an idea <ArrowRight size={16} /></button>
          <div className="empty-model-row">{MODELS.map((model) => <ModelBadge modelKey={model.key} key={model.key} />)}</div>
        </section>}
      </div>
    </main>

    {settingsOpen && settings && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSettingsOpen(false); }}>
      <section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-heading">
        <header className="modal-heading"><div><span className="eyebrow">Workspace controls</span><h2 id="settings-heading">Settings</h2></div><button className="icon-button" onClick={() => setSettingsOpen(false)} aria-label="Close settings"><X size={19} /></button></header>
        <form onSubmit={saveSettings} className="settings-form"><div className="settings-section"><div className="settings-section-head"><span className="settings-icon"><Command size={16} /></span><div><strong>Model defaults</strong><small>OpenRouter model ID for each choice</small></div></div>{MODELS.map((model) => <label className="model-setting" key={model.key}><span><ModelBadge modelKey={model.key} compact /></span><input value={settings.modelIds[model.key]} onChange={(e) => setSettings({ ...settings, modelIds: { ...settings.modelIds, [model.key]: e.target.value } })} spellCheck={false} /></label>)}
          <label className="zdr-setting"><span><strong>Require zero data retention</strong><small>Stricter routing. Some models may become unavailable.</small></span><button type="button" role="switch" aria-checked={settings.requireZdr} className={`switch ${settings.requireZdr ? "switch-on" : ""}`} onClick={() => setSettings({ ...settings, requireZdr: !settings.requireZdr })}><span /></button></label><p className="setting-note"><ShieldCheck size={15} /> Provider data collection is denied for all requests.</p>
        </div><div className="settings-actions">{settingsError && <div className="inline-error"><CircleAlert size={15} />{settingsError}</div>}{settingsSaved && <span className="success-line"><Check size={15} /> Saved</span>}<button className="button button-primary button-small">Save settings</button></div></form>
        <form className="password-section" onSubmit={changePassword}><div className="settings-section-head"><span className="settings-icon"><ShieldCheck size={16} /></span><div><strong>Change password</strong><small>At least 12 characters. You will sign in again.</small></div></div><div className="password-inputs"><PasswordField ariaLabel="Current password" autoComplete="current-password" value={passwordCurrent} onChange={setPasswordCurrent} placeholder="Current password" required /><PasswordField ariaLabel="New password" autoComplete="new-password" value={passwordNew} onChange={setPasswordNew} placeholder="New password" minLength={12} required /></div>{passwordMessage && <p className="settings-message">{passwordMessage}</p>}<button className="button button-outline button-small">Update password</button></form>
        <div className="modal-foot"><ShieldCheck size={14} /> Only you can access this workspace.</div>
      </section>
    </div>}
  </div>;
}
