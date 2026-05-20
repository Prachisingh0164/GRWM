"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import {
  Download,
  Copy,
  Sun,
  Moon,
  Check,
  Share2,
  RefreshCw,
  ChevronRight,
} from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

type Stage = "landing" | "analysis" | "readme";
type StyleOption = "professional" | "creative" | "minimal" | "storytelling";

interface AgentStatus {
  detective: "idle" | "working" | "done" | "error";
  cto: "idle" | "working" | "done" | "error";
  ghostwriter: "idle" | "working" | "done" | "error";
}

interface DetectiveData {
  repos?: number;
  languages?: string[];
}

interface CTOData {
  primary_languages?: string[];
  experience_level?: string;
  domains?: string[];
}

const STYLE_OPTIONS: {
  id: StyleOption;
  label: string;
  desc: string;
  color: string;
}[] = [
  {
    id: "professional",
    label: "PROFESSIONAL",
    desc: "Clean, formal, achievement-focused",
    color: "#b5a4f5",
  },
  {
    id: "creative",
    label: "CREATIVE",
    desc: "Expressive, colorful, personality-driven",
    color: "#ffd60a",
  },
  {
    id: "minimal",
    label: "MINIMAL",
    desc: "Clean, concise, essentials only",
    color: "#2dc653",
  },
  {
    id: "storytelling",
    label: "STORYTELLING",
    desc: "Narrative journey, personal, inspiring",
    color: "#e63946",
  },
];

export default function GRWMApp() {
  const [stage, setStage] = useState<Stage>("landing");
  const [username, setUsername] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [agentStatus, setAgentStatus] = useState<AgentStatus>({
    detective: "idle",
    cto: "idle",
    ghostwriter: "idle",
  });
  const [detectiveData, setDetectiveData] = useState<DetectiveData | null>(null);
  const [ctoData, setCTOData] = useState<CTOData | null>(null);
  const [agentMessages, setAgentMessages] = useState<string[]>([]);
  const [awaitingStyle, setAwaitingStyle] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState<StyleOption>("professional");
  const [customDesc, setCustomDesc] = useState("");
  const [readme, setReadme] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const readmeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem("grwm-dark");
    if (saved === "true") setDarkMode(true);
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("grwm-dark", String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [agentMessages]);

  const addMessage = useCallback((msg: string) => {
    setAgentMessages((prev) => [...prev, msg]);
  }, []);

  const handleStart = async () => {
    if (!username.trim()) return;
    setError(null);
    setIsLoading(true);
    setAgentMessages([]);
    setDetectiveData(null);
    setCTOData(null);
    setReadme("");
    setAwaitingStyle(false);

    try {
      const res = await fetch(`${API_BASE}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ github_username: username.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed to start");

      setSessionId(data.session_id);
      setStage("analysis");
      setIsLoading(false);

      // Stream events
      const eventSource = new EventSource(
        `${API_BASE}/api/generate/${data.session_id}/stream`
      );

      eventSource.onmessage = (e) => {
        const event = JSON.parse(e.data);

        if (event.event === "detective_progress") {
          setAgentStatus((s) => ({ ...s, detective: "working" }));
          addMessage(event.message);
        } else if (event.event === "detective_complete") {
          setAgentStatus((s) => ({ ...s, detective: "done" }));
          setDetectiveData(event.data);
          addMessage(event.message);
        } else if (event.event === "cto_progress") {
          setAgentStatus((s) => ({ ...s, cto: "working" }));
          addMessage(event.message);
        } else if (event.event === "cto_complete") {
          setAgentStatus((s) => ({ ...s, cto: "done" }));
          setCTOData(event.data);
          addMessage(event.message);
        } else if (event.event === "awaiting_style_selection") {
          setAwaitingStyle(true);
          addMessage(event.message);
          eventSource.close();
        } else if (event.event === "error") {
          setError(event.message);
          eventSource.close();
          setIsLoading(false);
        }
      };

      eventSource.onerror = () => {
        eventSource.close();
      };
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setIsLoading(false);
    }
  };

  const handleContinue = async () => {
    if (!sessionId) return;
    setError(null);
    setAwaitingStyle(false);
    setAgentStatus((s) => ({ ...s, ghostwriter: "working" }));
    addMessage("✍️ Ghostwriter is crafting your README...");

    try {
      await fetch(`${API_BASE}/api/generate/${sessionId}/continue`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ style: selectedStyle, description: customDesc }),
      });

      const eventSource = new EventSource(
        `${API_BASE}/api/generate/${sessionId}/readme`
      );

      eventSource.onmessage = (e) => {
        const event = JSON.parse(e.data);

        if (event.event === "ghostwriter_progress") {
          addMessage(event.message);
        } else if (event.event === "ghostwriter_complete") {
          setAgentStatus((s) => ({ ...s, ghostwriter: "done" }));
          setReadme(event.readme || "");
          addMessage(event.message);
          setStage("readme");
          eventSource.close();
        } else if (event.event === "error") {
          setError(event.message);
          setAgentStatus((s) => ({ ...s, ghostwriter: "error" }));
          eventSource.close();
        }
      };

      eventSource.onerror = () => {
        eventSource.close();
      };
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(readme);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([readme], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${username}-README.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setStage("landing");
    setUsername("");
    setSessionId(null);
    setAgentStatus({ detective: "idle", cto: "idle", ghostwriter: "idle" });
    setDetectiveData(null);
    setCTOData(null);
    setAgentMessages([]);
    setAwaitingStyle(false);
    setReadme("");
    setError(null);
  };

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: "My GitHub README",
        text: "Check out my AI-generated GitHub README!",
        url: window.location.href,
      });
    }
  };

  const tabs: Stage[] = ["landing", "analysis", "readme"];
  const tabLabels = ["LANDING PAGE", "PROFILE ANALYSIS", "README OUTPUT"];

  return (
    <div
      className={`min-h-screen flex flex-col ${
        darkMode ? "bg-[#0a0a0a] text-[#fafafa]" : "bg-[#fafafa] text-[#0a0a0a]"
      }`}
      style={{ fontFamily: "'Space Grotesk', sans-serif" }}
    >
      {/* Top Navigation Tabs */}
      <nav
        className={`flex items-center border-b-2 ${
          darkMode ? "border-[#fafafa]" : "border-[#0a0a0a]"
        } sticky top-0 z-50 ${darkMode ? "bg-[#0a0a0a]" : "bg-[#fafafa]"}`}
      >
        <div className="flex flex-1">
          {tabs.map((tab, i) => (
            <button
              key={tab}
              onClick={() => {
                if (tab === "landing") handleReset();
                else if (tab === "analysis" && stage === "readme") setStage("analysis");
                else if (tab === "readme" && readme) setStage("readme");
              }}
              className={`brut-tab border-r-2 ${
                darkMode ? "border-[#fafafa]" : "border-[#0a0a0a]"
              } ${stage === tab ? "active" : ""} ${
                stage === tab
                  ? darkMode
                    ? "bg-[#fafafa] text-[#0a0a0a]"
                    : "bg-[#0a0a0a] text-[#fafafa]"
                  : ""
              }`}
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              {tabLabels[i]}
            </button>
          ))}
        </div>

        {/* Dark mode + sidebar controls */}
        <div className={`flex items-center border-l-2 ${darkMode ? "border-[#fafafa]" : "border-[#0a0a0a]"}`}>
          <button
            onClick={() => setDarkMode(!darkMode)}
            className={`p-3 border-r-2 ${darkMode ? "border-[#fafafa]" : "border-[#0a0a0a]"} hover:bg-gray-100 dark:hover:bg-gray-900 transition-colors`}
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            onClick={handleReset}
            className={`p-3 hover:bg-gray-100 dark:hover:bg-gray-900 transition-colors`}
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <div className="flex flex-1 relative">
        {/* Landing Stage */}
        {stage === "landing" && (
          <LandingPage
            username={username}
            setUsername={setUsername}
            onStart={handleStart}
            isLoading={isLoading}
            darkMode={darkMode}
            error={error}
          />
        )}

        {/* Analysis Stage */}
        {stage === "analysis" && (
          <AnalysisPage
            username={username}
            agentStatus={agentStatus}
            agentMessages={agentMessages}
            detectiveData={detectiveData}
            ctoData={ctoData}
            awaitingStyle={awaitingStyle}
            selectedStyle={selectedStyle}
            setSelectedStyle={setSelectedStyle}
            customDesc={customDesc}
            setCustomDesc={setCustomDesc}
            onContinue={handleContinue}
            darkMode={darkMode}
            error={error}
            messagesEndRef={messagesEndRef}
          />
        )}

        {/* README Stage */}
        {stage === "readme" && (
          <ReadmePage
            readme={readme}
            username={username}
            darkMode={darkMode}
            onCopy={handleCopy}
            onDownload={handleDownload}
            onShare={handleShare}
            onReset={handleReset}
            copied={copied}
            readmeRef={readmeRef}
          />
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   LANDING PAGE
───────────────────────────────────────────────────────── */
function LandingPage({
  username,
  setUsername,
  onStart,
  isLoading,
  darkMode,
  error,
}: {
  username: string;
  setUsername: (v: string) => void;
  onStart: () => void;
  isLoading: boolean;
  darkMode: boolean;
  error: string | null;
}) {
  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") onStart();
  };

  const borderColor = darkMode ? "border-[#fafafa]" : "border-[#0a0a0a]";
  const shadowColor = darkMode ? "rgba(250,250,250,0.4)" : "rgba(0,0,0,0.3)";

  return (
    <div className="flex flex-1 flex-col md:flex-row">
      {/* Main landing area */}
      <div className="flex-1 flex items-center justify-center p-8 relative overflow-hidden">
        {/* Background grid */}
        <div
          className="absolute inset-0 opacity-5"
          style={{
            backgroundImage: `repeating-linear-gradient(0deg, ${darkMode ? "#fff" : "#000"} 0px, transparent 1px, transparent 40px), repeating-linear-gradient(90deg, ${darkMode ? "#fff" : "#000"} 0px, transparent 1px, transparent 40px)`,
          }}
        />

        <div className="w-full max-w-xl relative z-10">
          {/* Main card */}
          <div
            className={`brut-card p-8 ${darkMode ? "bg-[#1a1a1a] border-[#fafafa]" : ""}`}
            style={{
              boxShadow: `6px 6px 0px ${shadowColor}`,
            }}
          >
            <h1
              className="text-6xl font-black mb-1 tracking-tight"
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              GRWM
            </h1>
            <p
              className={`text-sm mb-8 ${darkMode ? "text-gray-400" : "text-gray-600"}`}
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              Get README With Me
            </p>

            <label
              className="block text-xs font-bold tracking-[0.2em] uppercase mb-2"
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              Enter GitHub Username
            </label>

            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={handleKey}
              placeholder="octocat"
              className="brut-input mb-4"
              autoFocus
            />

            {error && (
              <div
                className="border-2 border-[#e63946] bg-[#e63946]/10 text-[#e63946] p-3 text-sm mb-4"
                style={{ fontFamily: "'Space Mono', monospace" }}
              >
                ⚠ {error}
              </div>
            )}

            <div className="flex items-center justify-between mt-2">
              <span
                className={`text-xs ${darkMode ? "text-gray-500" : "text-gray-400"}`}
                style={{ fontFamily: "'Space Mono', monospace" }}
              >
                Press{" "}
                <kbd
                  className={`border ${borderColor} px-1 py-0.5 text-xs`}
                  style={{ fontFamily: "'Space Mono', monospace" }}
                >
                  Enter
                </kbd>{" "}
                to continue
              </span>

              <button
                onClick={onStart}
                disabled={isLoading || !username.trim()}
                className="brut-btn flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    LOADING...
                  </>
                ) : (
                  <>
                    START <ChevronRight size={16} />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Feature cards */}
          <div className="grid grid-cols-3 gap-0 mt-0">
            {[
              {
                num: "01",
                title: "Multi-Agentic AI",
                desc: "3 AI agents craft your Github Portfolio",
                bg: "#e63946",
              },
              {
                num: "02",
                title: "Styled READMEs",
                desc: "Custom styled profiles for every developer",
                bg: "#b5a4f5",
              },
              {
                num: "03",
                title: "Real-Time Magic",
                desc: "Watch AI agents work live",
                bg: "#ffd60a",
              },
            ].map((f) => (
              <div
                key={f.num}
                className={`border-2 ${borderColor} border-t-0 p-4`}
                style={{
                  background: f.bg,
                  color: f.bg === "#ffd60a" ? "#0a0a0a" : f.bg === "#b5a4f5" ? "#0a0a0a" : "#fafafa",
                }}
              >
                <div
                  className="text-xs font-black mb-2"
                  style={{ fontFamily: "'Space Mono', monospace" }}
                >
                  {f.num}
                </div>
                <div
                  className="font-black text-sm uppercase mb-1 leading-tight"
                  style={{ fontFamily: "'Space Mono', monospace" }}
                >
                  {f.title}
                </div>
                <div className="text-xs opacity-80">{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right sidebar */}
      <div
        className={`hidden md:flex flex-col border-l-2 ${borderColor} w-16`}
      >
        <div
          className={`flex-1 flex items-center justify-center border-b-2 ${borderColor}`}
        >
          <span className="sidebar-rotated opacity-50 text-xs">
            MADE BY PRACHI SINGH
          </span>
        </div>
        <div
          className={`w-full aspect-square border-t-2 ${borderColor} flex items-center justify-center`}
          style={{ background: "#b5a4f5" }}
        >
          <span className="text-lg">✦</span>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   ANALYSIS PAGE
───────────────────────────────────────────────────────── */
function AnalysisPage({
  username,
  agentStatus,
  agentMessages,
  detectiveData,
  ctoData,
  awaitingStyle,
  selectedStyle,
  setSelectedStyle,
  customDesc,
  setCustomDesc,
  onContinue,
  darkMode,
  error,
  messagesEndRef,
}: {
  username: string;
  agentStatus: AgentStatus;
  agentMessages: string[];
  detectiveData: DetectiveData | null;
  ctoData: CTOData | null;
  awaitingStyle: boolean;
  selectedStyle: StyleOption;
  setSelectedStyle: (s: StyleOption) => void;
  customDesc: string;
  setCustomDesc: (s: string) => void;
  onContinue: () => void;
  darkMode: boolean;
  error: string | null;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
}) {
  const borderColor = darkMode ? "border-[#fafafa]" : "border-[#0a0a0a]";
  const cardBg = darkMode ? "bg-[#1a1a1a]" : "bg-white";

  const agentDefs = [
    {
      key: "detective" as const,
      label: "🔍 DETECTIVE",
      desc: "Fetches GitHub profile data",
    },
    {
      key: "cto" as const,
      label: "🧠 CTO",
      desc: "Analyzes your tech stack",
    },
    {
      key: "ghostwriter" as const,
      label: "✍️ GHOSTWRITER",
      desc: "Writes your README",
    },
  ];

  return (
    <div className="flex-1 grid md:grid-cols-2 gap-0">
      {/* Left: Agent Status */}
      <div className={`border-r-2 ${borderColor} flex flex-col`}>
        <div
          className={`border-b-2 ${borderColor} p-4 flex items-center justify-between`}
        >
          <h2
            className="text-sm font-black tracking-[0.2em] uppercase"
            style={{ fontFamily: "'Space Mono', monospace" }}
          >
            ANALYZING: @{username}
          </h2>
          <span className="text-xs opacity-50">
            {agentMessages.length} events
          </span>
        </div>

        {/* Agent cards */}
        <div className="p-4 space-y-3">
          {agentDefs.map((agent) => {
            const status = agentStatus[agent.key];
            const statusColors = {
              idle: darkMode ? "border-gray-700" : "border-gray-300",
              working: "border-[#ffd60a]",
              done: "border-[#2dc653]",
              error: "border-[#e63946]",
            };
            const statusBg = {
              idle: "",
              working: "bg-[#ffd60a]/10",
              done: "bg-[#2dc653]/10",
              error: "bg-[#e63946]/10",
            };

            return (
              <div
                key={agent.key}
                className={`border-2 ${statusColors[status]} ${statusBg[status]} p-3 transition-all`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className="text-xs font-black"
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  >
                    {agent.label}
                  </span>
                  <span
                    className={`text-xs px-2 py-0.5 border ${borderColor} ${
                      status === "working"
                        ? "bg-[#ffd60a] text-black animate-pulse"
                        : status === "done"
                        ? "bg-[#2dc653] text-black"
                        : status === "error"
                        ? "bg-[#e63946] text-white"
                        : darkMode
                        ? "bg-[#1a1a1a]"
                        : "bg-white"
                    }`}
                    style={{ fontFamily: "'Space Mono', monospace" }}
                  >
                    {status.toUpperCase()}
                  </span>
                </div>
                <p className="text-xs opacity-60">{agent.desc}</p>

                {/* Detective data */}
                {agent.key === "detective" && detectiveData && (
                  <div className="mt-2 text-xs opacity-80">
                    <span className="font-semibold">
                      {detectiveData.repos} repos
                    </span>
                    {" · "}
                    {detectiveData.languages?.slice(0, 4).join(", ")}
                  </div>
                )}

                {/* CTO data */}
                {agent.key === "cto" && ctoData && (
                  <div className="mt-2 text-xs opacity-80">
                    <span className="font-semibold capitalize">
                      {ctoData.experience_level}
                    </span>
                    {" · "}
                    {ctoData.primary_languages?.slice(0, 3).join(", ")}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Live log */}
        <div
          className={`flex-1 border-t-2 ${borderColor} overflow-y-auto p-4`}
          style={{ maxHeight: "240px" }}
        >
          <div
            className="text-xs font-black tracking-widest mb-3 opacity-40"
            style={{ fontFamily: "'Space Mono', monospace" }}
          >
            LIVE LOG
          </div>
          {agentMessages.map((msg, i) => (
            <div
              key={i}
              className="text-xs mb-2 opacity-70 flex gap-2"
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              <span className="opacity-30">{String(i + 1).padStart(2, "0")}</span>
              <span>{msg}</span>
            </div>
          ))}
          {error && (
            <div
              className="text-xs text-[#e63946] mt-2"
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              ⚠ {error}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Right: Style Selection */}
      <div className="flex flex-col">
        <div className={`border-b-2 ${borderColor} p-4`}>
          <h2
            className="text-sm font-black tracking-[0.2em] uppercase"
            style={{ fontFamily: "'Space Mono', monospace" }}
          >
            SELECT README STYLE
          </h2>
        </div>

        <div className="p-4 flex-1 overflow-y-auto">
          {/* Style cards */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            {STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => setSelectedStyle(opt.id)}
                disabled={!awaitingStyle}
                className={`border-2 p-4 text-left transition-all ${
                  selectedStyle === opt.id
                    ? `border-[${opt.color}]`
                    : borderColor
                } disabled:opacity-40`}
                style={{
                  background: selectedStyle === opt.id ? opt.color + "20" : "",
                  borderColor: selectedStyle === opt.id ? opt.color : undefined,
                  boxShadow:
                    selectedStyle === opt.id
                      ? `3px 3px 0px ${opt.color}`
                      : undefined,
                }}
              >
                <div
                  className="text-xs font-black mb-1 uppercase"
                  style={{
                    fontFamily: "'Space Mono', monospace",
                    color: selectedStyle === opt.id ? opt.color : undefined,
                  }}
                >
                  {opt.label}
                </div>
                <div className="text-xs opacity-60">{opt.desc}</div>
              </button>
            ))}
          </div>

          {/* Custom description */}
          <div className="mb-6">
            <label
              className="block text-xs font-bold tracking-widest uppercase mb-2 opacity-60"
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              Custom Description (Optional)
            </label>
            <textarea
              value={customDesc}
              onChange={(e) => setCustomDesc(e.target.value)}
              placeholder="Highlight my open-source contributions..."
              rows={3}
              disabled={!awaitingStyle}
              className={`brut-input resize-none disabled:opacity-40 ${
                darkMode ? "bg-[#1a1a1a] text-[#fafafa] border-[#fafafa]" : ""
              }`}
            />
          </div>

          {/* Generate button */}
          <button
            onClick={onContinue}
            disabled={!awaitingStyle}
            className="brut-btn w-full flex items-center justify-center gap-2 text-sm disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {awaitingStyle ? (
              <>
                GENERATE README
                <ChevronRight size={16} />
              </>
            ) : (
              <>
                <span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                AGENTS WORKING...
              </>
            )}
          </button>

          {!awaitingStyle && (
            <p
              className="text-center text-xs mt-3 opacity-40"
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              Waiting for agents to finish...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   README PAGE
───────────────────────────────────────────────────────── */
function ReadmePage({
  readme,
  username,
  darkMode,
  onCopy,
  onDownload,
  onShare,
  onReset,
  copied,
  readmeRef,
}: {
  readme: string;
  username: string;
  darkMode: boolean;
  onCopy: () => void;
  onDownload: () => void;
  onShare: () => void;
  onReset: () => void;
  copied: boolean;
  readmeRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [view, setView] = useState<"preview" | "raw">("preview");
  const borderColor = darkMode ? "border-[#fafafa]" : "border-[#0a0a0a]";

  return (
    <div className="flex-1 flex flex-col">
      {/* Toolbar */}
      <div
        className={`border-b-2 ${borderColor} p-3 flex items-center justify-between flex-wrap gap-2`}
      >
        <div className="flex items-center gap-2">
          <span
            className="text-xs font-black tracking-widest opacity-60"
            style={{ fontFamily: "'Space Mono', monospace" }}
          >
            README.md — @{username}
          </span>
          <span className="text-xs opacity-30">
            ({readme.length} chars)
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className={`flex border-2 ${borderColor}`}>
            {(["preview", "raw"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-3 py-1 text-xs font-black uppercase transition-colors ${
                  view === v
                    ? darkMode
                      ? "bg-[#fafafa] text-[#0a0a0a]"
                      : "bg-[#0a0a0a] text-[#fafafa]"
                    : ""
                }`}
                style={{ fontFamily: "'Space Mono', monospace" }}
              >
                {v}
              </button>
            ))}
          </div>

          {/* Action buttons */}
          <button
            onClick={onCopy}
            className={`flex items-center gap-1 border-2 ${borderColor} px-3 py-1 text-xs hover:bg-[#2dc653] hover:text-black hover:border-[#2dc653] transition-colors`}
            style={{ fontFamily: "'Space Mono', monospace" }}
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? "COPIED!" : "COPY"}
          </button>

          <button
            onClick={onDownload}
            className={`flex items-center gap-1 border-2 ${borderColor} px-3 py-1 text-xs hover:bg-[#b5a4f5] hover:text-black hover:border-[#b5a4f5] transition-colors`}
            style={{ fontFamily: "'Space Mono', monospace" }}
          >
            <Download size={12} />
            DOWNLOAD
          </button>

          <button
            onClick={onShare}
            className={`flex items-center gap-1 border-2 ${borderColor} px-3 py-1 text-xs hover:bg-[#ffd60a] hover:text-black hover:border-[#ffd60a] transition-colors`}
            style={{ fontFamily: "'Space Mono', monospace" }}
          >
            <Share2 size={12} />
            SHARE
          </button>

          <button
            onClick={onReset}
            className={`flex items-center gap-1 border-2 ${borderColor} px-3 py-1 text-xs hover:bg-[#e63946] hover:text-white hover:border-[#e63946] transition-colors`}
            style={{ fontFamily: "'Space Mono', monospace" }}
          >
            <RefreshCw size={12} />
            NEW
          </button>
        </div>
      </div>

      {/* README content */}
      <div className="flex-1 overflow-y-auto">
        {view === "preview" ? (
          <div
            ref={readmeRef}
            className={`max-w-4xl mx-auto p-8 markdown-body ${darkMode ? "text-[#fafafa]" : ""}`}
          >
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeRaw]}
            >
              {readme}
            </ReactMarkdown>
          </div>
        ) : (
          <pre
            className={`p-6 text-xs overflow-auto whitespace-pre-wrap break-words h-full ${
              darkMode ? "text-[#fafafa]" : ""
            }`}
            style={{ fontFamily: "'Space Mono', monospace" }}
          >
            {readme}
          </pre>
        )}
      </div>

      {/* Bottom ticker */}
      <div
        className={`border-t-2 ${borderColor} overflow-hidden py-2`}
        style={{ background: "#0a0a0a" }}
      >
        <div className="marquee-track text-white">
          {Array(4).fill(
            "✦ README GENERATED ✦ GRWM ✦ GET README WITH ME ✦ AI POWERED ✦ MULTI-AGENT ✦ GITHUB PORTFOLIO ✦ "
          ).map((t, i) => (
            <span
              key={i}
              className="text-xs tracking-widest px-4 opacity-60"
              style={{ fontFamily: "'Space Mono', monospace" }}
            >
              {t}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
