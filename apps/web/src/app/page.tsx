"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { request, token } from "@/lib/api";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowUpRight, Bot, Check, ChevronDown, FileText, FileUp, FolderOpen,
  LockKeyhole, LogOut, MessageCircle, MoreHorizontal, Plus, Search,
  Send, ShieldCheck, Sparkles, Trash2, UploadCloud, X, PanelLeftClose,
  Menu, Download, AlertCircle, LoaderCircle, CheckCircle2, Clock3
} from "lucide-react";

type Doc = { id: string; filename: string; size_bytes: number; page_count: number; status: string; created_at: string; chunk_count: number };
type Citation = { chunkId: string; documentId: string; filename: string; page: number; excerpt: string; score: number };
type Message = { role: "user" | "assistant"; content: string; citations?: Citation[]; confidence?: string };

const fmtSize = (n: number) => n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;

function formatExcerpt(value: string) {
  let text = (value || "").replace(/\\s+/g, " ").trim();
  // Remove a clipped first token when it is clearly a fragment.
  text = text.replace(/^[a-z]{1,5}(?=[,;:.])/i, "");
  // If the API excerpt was truncated at a character limit, remove its partial final token.
  if (value.length >= 350 && !/[.!?)]$/.test(text)) {
    text = text.replace(/\\s+\\S*$/, "");
  }
  return text.trim();
}


export default function Home() {
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [docs, setDocs] = useState<Doc[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [selectedDoc, setSelectedDoc] = useState("all");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (token()) {
      request<{user:{email:string}}>("/me").then(r => { setAuthed(true); setUserEmail(r.user.email); loadDocs(); }).catch(() => localStorage.removeItem("documind_token")).finally(() => setChecking(false));
    } else setChecking(false);
  }, []);
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy]);

  async function loadDocs() {
    try { const r = await request<{documents:Doc[]}>("/documents"); setDocs(r.documents); }
    catch (e) { setError((e as Error).message); }
  }

  async function authenticate(e: React.FormEvent) {
    e.preventDefault(); setAuthBusy(true); setAuthError("");
    try {
      const r = await request<{token:string;user:{email:string}}>(`/auth/${mode}`, { method:"POST", body:JSON.stringify({email,password}) });
      localStorage.setItem("documind_token", r.token); setUserEmail(r.user.email); setSelectedDoc("all"); setMessages([]); setAuthed(true); await loadDocs();
    } catch (e) { setAuthError((e as Error).message); }
    finally { setAuthBusy(false); }
  }

  function logout() {
    localStorage.removeItem("documind_token"); setAuthed(false); setDocs([]); setMessages([]); setQuestion(""); setSelectedDoc("all"); setUserEmail("");
  }

  async function uploadFile(file?: File) {
    if (!file) return;
    setUploadBusy(true); setError(""); setNotice("");
    const body = new FormData(); body.append("file", file);
    try {
      const r = await request<{document:{filename:string;chunk_count:number}}>("/documents", { method:"POST", body });
      setNotice(`${r.document.filename} is ready. ${r.document.chunk_count} searchable sections indexed.`);
      setSelectedDoc("all"); setMessages([]);
      await loadDocs(); setShowUpload(false);
    } catch (e) { setError((e as Error).message); }
    finally { setUploadBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  async function deleteDoc(doc: Doc) {
    if (!confirm(`Delete "${doc.filename}" and all its indexed content? This cannot be undone.`)) return;
    try {
      await request(`/documents/${doc.id}`, { method:"DELETE" });
      setDocs(d => d.filter(x => x.id !== doc.id));
      if (selectedDoc === doc.id) setSelectedDoc("all");
      setMessages([]); setNotice(`${doc.filename} and its indexed content were deleted.`);
    } catch (e) { setError((e as Error).message); }
  }

  async function ask(q = question) {
    const clean = q.trim(); if (!clean || busy) return;
    setQuestion(""); setError(""); setMessages(m => [...m, { role:"user", content:clean }]); setBusy(true);
    try {
      const r = await request<{answer:string;citations:Citation[];confidence:string}>("/chat", { method:"POST", body:JSON.stringify({question:clean, ...(selectedDoc !== "all" ? { documentId: selectedDoc } : {})}) });
      setMessages(m => [...m, { role:"assistant", content:r.answer, citations:r.citations, confidence:r.confidence }]);
    } catch (e) {
      setMessages(m => [...m, { role:"assistant", content:(e as Error).message }]);
    } finally { setBusy(false); }
  }

  const totalPages = useMemo(() => docs.reduce((n,d) => n + Number(d.page_count || 0), 0), [docs]);
  const activeDoc = docs.find(d => d.id === selectedDoc);
  const suggestions = ["Summarise the key points in my documents", "What are the important dates and deadlines?", "Are there any risks or obligations I should know about?"];

  if (checking) return <div className="min-h-screen grid place-items-center text-forest"><LoaderCircle className="animate-spin" /></div>;

  if (!authed) return (
    <main className="min-h-screen grid lg:grid-cols-[1.05fr_.95fr] bg-[#F4EDE0]">
      <section className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-forest p-12 text-[#FFFAF2]">
        <div className="absolute inset-0 opacity-25 soft-grid" />
        <div className="relative flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-sand text-forest"><FileText size={21}/></div><span className="text-xl font-semibold tracking-tight">documind<span className="text-[#FFB0A7]">.</span></span></div>
        <div className="relative max-w-xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 px-3 py-1.5 text-xs text-sand"><Sparkles size={13}/> YOUR KNOWLEDGE, UNLOCKED</div>
          <h1 className="text-5xl font-semibold leading-[1.12] tracking-tight xl:text-6xl">Every answer is already <span className="text-[#FFB0A7]">in your documents.</span></h1>
          <p className="mt-6 max-w-md text-base leading-7 text-white/65">A quieter, smarter way to find what matters. Ask naturally. Get answers grounded in your own files, with sources you can verify.</p>
          <div className="mt-10 flex items-center gap-5 text-sm text-white/70"><div className="flex -space-x-2">{["A","M","J"].map(x=><div key={x} className="grid h-8 w-8 place-items-center rounded-full border-2 border-forest bg-sand text-xs font-semibold text-forest">{x}</div>)}</div><span>Built for clarity. Designed for trust.</span></div>
        </div>
        <div className="relative flex items-center justify-between text-xs text-white/45"><span>© 2026 DocuMind AI</span><span className="flex items-center gap-2"><LockKeyhole size={13}/> Your documents stay private</span></div>
        <div className="absolute -bottom-28 -right-20 h-80 w-80 rounded-full border border-white/10" /><div className="absolute -bottom-16 -right-8 h-56 w-56 rounded-full border border-white/10"/>
      </section>
      <section className="flex min-h-screen items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-12 flex items-center gap-3 lg:hidden"><div className="grid h-10 w-10 place-items-center rounded-xl bg-forest text-sand"><FileText size={21}/></div><span className="text-xl font-semibold">documind<span className="text-electric">.</span></span></div>
          <div className="mb-8"><p className="mb-3 text-xs font-semibold uppercase tracking-[.2em] text-muted">Welcome to DocuMind</p><h2 className="text-3xl font-semibold tracking-tight text-ink">{mode === "signup" ? "Create your workspace" : "Welcome back"}</h2><p className="mt-2 text-sm leading-6 text-muted">{mode === "signup" ? "Your documents. Your answers. All in one place." : "Sign in to continue your document conversations."}</p></div>
          <form onSubmit={authenticate} className="space-y-5">
            <label className="block text-sm font-medium text-ink">Email address<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" className="mt-2 w-full rounded-xl border border-[#ded8cb] bg-white/80 px-4 py-3.5 outline-none transition focus:border-forest focus:ring-4 focus:ring-forest/10"/></label>
            <label className="block text-sm font-medium text-ink">Password<input required minLength={mode==="signup"?10:1} type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==="signup"?"At least 10 characters":"Your password"} className="mt-2 w-full rounded-xl border border-[#ded8cb] bg-white/80 px-4 py-3.5 outline-none transition focus:border-forest focus:ring-4 focus:ring-forest/10"/>{mode==="signup"&&<span className="mt-1 block text-xs text-muted">Use at least 10 characters.</span>}</label>
            {authError&&<p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{authError}</p>}
            <button disabled={authBusy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-4 font-medium text-white shadow-soft transition hover:bg-[#24395E] disabled:opacity-60">{authBusy?<LoaderCircle className="animate-spin" size={18}/>:null}{mode==="signup"?"Create account":"Sign in"}<ArrowUpRight size={17}/></button>
          </form>
          <p className="mt-7 text-center text-sm text-muted">{mode==="signup"?"Already have an account?":"New to DocuMind?"} <button onClick={()=>{setMode(mode==="signup"?"login":"signup");setAuthError("");}} className="font-semibold text-forest hover:underline">{mode==="signup"?"Sign in":"Create an account"}</button></p>
          <div className="mt-12 flex items-center justify-center gap-2 text-xs text-muted"><ShieldCheck size={15}/> Private by design · Your files are never public</div>
        </div>
      </section>
    </main>
  );

  return (
    <main className="min-h-screen bg-[#F4EDE0]">
      <div className="flex min-h-screen">
        {mobileMenu && <button aria-label="Close menu" onClick={()=>setMobileMenu(false)} className="fixed inset-0 z-30 bg-black/30 lg:hidden"/>}
        <aside className={`${mobileMenu?"translate-x-0":"-translate-x-full"} fixed inset-y-0 left-0 z-40 flex w-[290px] flex-col border-r border-[#e7e0d4] bg-[#FFFAF2] transition-transform lg:static lg:translate-x-0`}>
          <div className="flex h-[76px] items-center justify-between border-b border-[#e9e3d9] px-6"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-forest text-sand"><FileText size={19}/></div><span className="text-lg font-semibold tracking-tight">documind<span className="text-electric">.</span></span></div><button className="lg:hidden" onClick={()=>setMobileMenu(false)}><X size={18}/></button></div>
          <div className="px-4 pt-6"><button onClick={()=>{setMessages([]);setSelectedDoc("all");setMobileMenu(false);}} className="flex w-full items-center gap-3 rounded-xl bg-forest px-4 py-3.5 text-sm font-medium text-white shadow-sm hover:bg-[#24395E]"><Plus size={17}/> New conversation</button></div>
          <div className="px-5 pt-8"><div className="mb-3 flex items-center justify-between"><span className="text-[11px] font-semibold uppercase tracking-[.16em] text-muted">Your library</span><span className="rounded-md bg-[#eee9df] px-2 py-0.5 text-[11px] text-muted">{docs.length}</span></div>
            <button onClick={()=>{setSelectedDoc("all");setMessages([]);}} className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm ${selectedDoc==="all"?"bg-[#eae6dc] font-semibold text-forest":"text-[#657080] hover:bg-[#EEE5D7]"}`}><FolderOpen size={16}/> All documents</button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            {docs.map(d=><div key={d.id} className={`group mb-1 flex items-center gap-2 rounded-lg px-3 py-2.5 ${selectedDoc===d.id?"bg-[#eae6dc]":"hover:bg-[#EEE5D7]"}`}><button onClick={()=>{setSelectedDoc(d.id);setMessages([]);setMobileMenu(false);}} className="flex min-w-0 flex-1 items-center gap-3 text-left"><FileText className="shrink-0 text-[#FF6B5B]" size={16}/><span className="min-w-0"><span className="block truncate text-[13px] font-medium text-[#26364E]">{d.filename}</span><span className="text-[11px] text-muted">{d.page_count} pages · {d.chunk_count} sections</span></span></button><button title="Delete document" onClick={()=>deleteDoc(d)} className="rounded p-1 text-muted opacity-0 hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"><Trash2 size={14}/></button></div>)}
            {!docs.length&&<div className="px-3 py-5 text-xs leading-5 text-muted">Your library is empty. Upload a PDF to get started.</div>}
          </div>
          <div className="border-t border-[#e9e3d9] p-4"><div className="flex items-center gap-3 rounded-xl bg-[#EEE5D7] p-3"><div className="grid h-9 w-9 place-items-center rounded-full bg-[#E7D8C5] text-sm font-semibold text-forest">{userEmail.charAt(0).toUpperCase()}</div><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-ink">{userEmail}</p><p className="text-[11px] text-muted">Personal workspace</p></div><button title="Sign out" onClick={logout} className="rounded-lg p-2 text-muted hover:bg-white"><LogOut size={16}/></button></div></div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-[76px] items-center justify-between border-b border-[#e7e0d4] bg-[#FBF7EF]/90 px-5 md:px-8">
            <div className="flex items-center gap-3"><button onClick={()=>setMobileMenu(true)} className="lg:hidden"><Menu size={20}/></button><div><p className="text-base font-bold text-ink md:text-lg">{activeDoc?activeDoc.filename:"Document workspace"}</p><p className="mt-0.5 text-[11px] text-muted">{activeDoc?"Focused document":"Your private knowledge space"}</p></div></div>
            <div className="flex items-center gap-3"><div className="hidden items-center gap-2 rounded-full border border-[#e3ddd1] bg-white/70 px-3 py-2 text-xs text-muted sm:flex"><LockKeyhole size={13} className="text-forest"/> Private workspace</div><button onClick={()=>setShowUpload(true)} className="flex items-center gap-2 rounded-lg bg-forest px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#24395E]"><Plus size={15}/> <span className="hidden sm:inline">Add documents</span><span className="sm:hidden">Add</span></button></div>
          </header>

          <div className="flex min-h-0 flex-1 flex-col">
            <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-3 px-5 py-5 md:px-8">
              <div className="flex items-center gap-2 rounded-xl border border-[#e6dfd3] bg-white/70 px-3.5 py-2.5"><div className="grid h-7 w-7 place-items-center rounded-lg bg-[#F8DDD8] text-forest"><FileText size={15}/></div><div><p className="text-[11px] text-muted">Documents</p><p className="text-sm font-semibold text-ink">{docs.length}</p></div></div>
              <div className="flex items-center gap-2 rounded-xl border border-[#e6dfd3] bg-white/70 px-3.5 py-2.5"><div className="grid h-7 w-7 place-items-center rounded-lg bg-[#FFE4DF] text-electric"><FolderOpen size={15}/></div><div><p className="text-[11px] text-muted">Pages indexed</p><p className="text-sm font-semibold text-ink">{totalPages}</p></div></div>
              <div className="ml-auto hidden items-center gap-2 text-xs text-muted md:flex"><span className="h-2 w-2 rounded-full bg-emerald-500"/>{docs.length?"Knowledge base ready":"Waiting for your first upload"}</div>
            </div>

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 pb-5 md:px-8">
              {notice&&<div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"><CheckCircle2 size={15}/>{notice}<button onClick={()=>setNotice("")} className="ml-auto"><X size={14}/></button></div>}
              {error&&<div className="mb-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"><AlertCircle size={15}/>{error}<button onClick={()=>setError("")} className="ml-auto"><X size={14}/></button></div>}
              <div className="flex-1 overflow-y-auto pb-6">
                {!messages.length ? (
                  <div className="flex min-h-[470px] flex-col items-center justify-center py-10 text-center">
                    <div className="relative mb-7"><div className="grid h-20 w-20 place-items-center rounded-[26px] bg-forest text-sand shadow-soft"><Bot size={34}/></div><div className="absolute -right-3 -top-3 grid h-9 w-9 place-items-center rounded-xl border-4 border-[#F4EDE0] bg-electric text-white"><Sparkles size={15}/></div></div>
                    <p className="mb-3 text-xs font-semibold uppercase tracking-[.2em] text-muted">Your documents, understood</p><h1 className="max-w-xl text-3xl font-semibold leading-tight tracking-tight text-ink md:text-4xl">Good questions deserve <span className="text-forest">clear answers.</span></h1><p className="mt-4 max-w-md text-sm leading-6 text-muted">Upload your PDFs and ask anything. DocuMind finds the relevant passages and shows you exactly where each answer came from.</p>
                    {!docs.length ? <button onClick={()=>setShowUpload(true)} className="mt-8 flex items-center gap-2 rounded-xl bg-forest px-5 py-3.5 text-sm font-semibold text-white shadow-soft hover:bg-[#24395E]"><UploadCloud size={17}/> Upload your first document</button> :
                    <div className="mt-8 grid w-full max-w-2xl gap-2 sm:grid-cols-3">{suggestions.map((s,i)=><button key={s} onClick={()=>ask(s)} className="rounded-xl border border-[#e3dccf] bg-white/65 p-4 text-left text-xs leading-5 text-[#657080] transition hover:border-electric/50 hover:bg-white"><span className="mb-3 block text-electric">{[<Sparkles size={15}/>,<Clock3 size={15}/>,<ShieldCheck size={15}/>][i]}</span>{s}<ArrowUpRight className="mt-3 text-muted" size={14}/></button>)}</div>}
                    <div className="mt-9 flex items-center gap-2 text-[11px] text-muted"><ShieldCheck size={14} className="text-forest"/> Answers are grounded in your files, with source references.</div>
                  </div>
                ) : (
                  <div className="space-y-9 pt-6">
                    {messages.map((m, i) => (
                      <article key={i} className="space-y-4">
                        {m.role === "user" ? (
                          <div className="flex justify-end">
                            <div className="max-w-[88%] rounded-2xl rounded-tr-md bg-[#14213D] px-5 py-4 text-base font-medium leading-8 text-white shadow-md md:max-w-[78%] md:px-6">
                              <div className="mb-1.5 text-xs font-bold uppercase tracking-[.14em] text-white/60">Your question</div>
                              <p className="whitespace-pre-wrap break-words">{m.content}</p>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start gap-3 md:gap-4">
                            <div className="mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#14213D] text-[#F4EDE0] shadow-sm md:h-11 md:w-11">
                              <Bot size={21}/>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="rounded-2xl border border-[#E5DDD0] bg-white/90 p-5 shadow-sm md:p-7">
                                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#EEE8DE] pb-3">
                                  <span className="text-sm font-bold tracking-wide text-[#14213D]">DocuMind AI</span>
                                  <span className="text-xs font-medium text-[#7A8492]">Answer based on your documents</span>
                                </div>

                                <div className="max-w-none break-words text-[16px] leading-[1.9] text-[#26364E] md:text-[17px]
                                  [&_h1]:mb-3 [&_h1]:mt-6 [&_h1]:text-2xl [&_h1]:font-bold
                                  [&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-bold
                                  [&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:text-lg [&_h3]:font-bold
                                  [&_p]:my-3 [&_strong]:font-bold [&_strong]:text-[#14213D]
                                  [&_ul]:my-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6
                                  [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6
                                  [&_li]:pl-1 [&_blockquote]:my-4 [&_blockquote]:border-l-4
                                  [&_blockquote]:border-[#FF6B5B] [&_blockquote]:bg-[#FFF7F3]
                                  [&_blockquote]:px-4 [&_blockquote]:py-2
                                  [&_table]:my-5 [&_table]:w-full [&_table]:border-collapse
                                  [&_th]:border [&_th]:border-[#DED7CA] [&_th]:bg-[#F4EDE0]
                                  [&_th]:p-3 [&_th]:text-left [&_td]:border [&_td]:border-[#DED7CA]
                                  [&_td]:p-3">
                                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                                </div>

                                {m.confidence && (
                                  <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#FCE5E0] px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-[#14213D]">
                                    <ShieldCheck size={15}/>
                                    {m.confidence === "strong" ? "Evidence found" : m.confidence === "review" ? "Review sources" : "Insufficient evidence"}
                                  </div>
                                )}

                                {!!m.citations?.length && (
                                  <details className="group mt-6 overflow-hidden rounded-2xl border border-[#E4DDD1] bg-[#FFFAF2]">
                                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 transition hover:bg-[#F4EDE0] md:px-6">
                                      <div className="min-w-0">
                                        <span className="block text-base font-bold text-[#14213D]">Sources · {m.citations.length} passages</span>
                                        <span className="mt-1 block text-sm text-[#697586]">Open to inspect the document evidence and page references</span>
                                      </div>
                                      <ChevronDown size={20} className="shrink-0 text-[#14213D] transition group-open:rotate-180"/>
                                    </summary>
                                    <div className="grid gap-3 border-t border-[#E4DDD1] p-4 md:p-5">
                                      {m.citations.map((c, j) => (
                                        <article key={c.chunkId} className="rounded-xl border border-[#E7E0D5] bg-white p-4 md:p-5">
                                          <div className="flex flex-wrap items-center gap-3">
                                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#FCE5E0] text-sm font-extrabold text-[#14213D]">{j + 1}</span>
                                            <span className="min-w-0 flex-1 break-all text-sm font-bold text-[#14213D] md:text-base" title={c.filename}>{c.filename}</span>
                                            <span className="rounded-full bg-[#F4EDE0] px-3 py-1.5 text-xs font-bold text-[#455166]">Page {c.page}</span>
                                          </div>
                                          <p className="mt-4 break-words text-sm leading-7 text-[#4D596B] md:text-[15px]">{formatExcerpt(c.excerpt)}{c.excerpt.length >= 350 ? "…" : ""}</p>
                                        </article>
                                      ))}
                                    </div>
                                  </details>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </article>
                    ))}
                    {busy && (
                      <div className="flex items-center gap-3 rounded-2xl border border-[#E5DDD0] bg-white/80 p-5">
                        <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#14213D] text-[#F4EDE0]"><Bot size={20}/></div>
                        <span className="text-sm font-medium text-[#657080] md:text-base">Searching your documents and checking sources…</span>
                        <LoaderCircle size={18} className="ml-auto animate-spin text-[#FF6B5B]"/>
                      </div>
                    )}
                    <div ref={chatEnd}/>
                  </div>
                )}
              </div>
              <div className="sticky bottom-0 pb-1 pt-3">
                <div className="rounded-2xl border border-[#D9D0C2] bg-white/95 p-3 shadow-lg backdrop-blur md:p-4">
                  <textarea value={question} onChange={e=>setQuestion(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();ask();}}} placeholder={docs.length?"Ask a question about your documents…":"Upload a PDF to start asking questions"} rows={3} className="w-full resize-none bg-transparent px-4 py-3 text-base leading-7 text-[#14213D] outline-none placeholder:text-[#9298A3] md:text-[17px]" />
                  <div className="flex items-center justify-between px-2 pb-1"><span className="flex items-center gap-2 text-xs text-[#697586]"><LockKeyhole size={12}/> {selectedDoc === "all" ? "Answers use all your private documents" : "Answers use the selected document only"}</span><button disabled={!question.trim()||busy||!docs.length} onClick={()=>ask()} className="flex items-center gap-2 rounded-xl bg-[#14213D] px-5 py-3 text-sm font-bold text-white hover:bg-[#24395E] disabled:cursor-not-allowed disabled:opacity-40">Ask <Send size={13}/></button></div>
                </div>
                <p className="mt-3 text-center text-xs text-[#7A8492]">AI can make mistakes. Always verify important information against the cited page.</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {showUpload&&<div className="fixed inset-0 z-50 grid place-items-center bg-[#0D172B]/45 p-4 backdrop-blur-sm"><div className="w-full max-w-lg rounded-2xl border border-white/70 bg-[#FFFAF2] p-6 shadow-2xl">
        <div className="flex items-start justify-between"><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-muted">Build your knowledge base</p><h2 className="mt-2 text-xl font-semibold text-ink">Add a document</h2><p className="mt-1 text-sm text-muted">Upload a text-based PDF to make it searchable.</p></div><button onClick={()=>setShowUpload(false)} className="rounded-lg p-2 text-muted hover:bg-[#eee9df]"><X size={18}/></button></div>
        <button disabled={uploadBusy} onClick={()=>fileRef.current?.click()} className="mt-6 flex w-full flex-col items-center rounded-2xl border-2 border-dashed border-[#cfc8ba] bg-white/60 px-5 py-10 text-center transition hover:border-forest hover:bg-white disabled:opacity-50"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#F8DDD8] text-forest"><FileUp size={22}/></div><span className="mt-4 text-sm font-semibold text-ink">{uploadBusy?"Processing your document…":"Choose a PDF to upload"}</span><span className="mt-1 text-xs text-muted">PDF only · Up to 20 MB</span>{uploadBusy&&<LoaderCircle className="mt-4 animate-spin text-electric"/>}</button>
        <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={e=>uploadFile(e.target.files?.[0])}/>
        <div className="mt-4 flex gap-2 rounded-xl bg-[#EEE5D7] p-3 text-[11px] leading-5 text-muted"><AlertCircle className="mt-0.5 shrink-0 text-electric" size={15}/><span>Scanned PDFs and complex tables may not extract perfectly in this first version. Your file is private to your account.</span></div>
        <button onClick={()=>setShowUpload(false)} className="mt-5 w-full rounded-xl border border-[#ded7ca] py-3 text-sm font-medium text-muted hover:bg-white">Cancel</button>
      </div></div>}
    </main>
  );
}
