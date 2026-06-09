import { useState, useRef, useCallback } from "react";

const LANGUAGES = ["JavaScript", "Python", "TypeScript", "Java", "Go", "Rust", "C++", "SQL"];

const SEVERITY_CONFIG = {
  critical: { color: "#FF3B3B", bg: "#1a0a0a", label: "CRITICAL", icon: "⚠" },
  warning:  { color: "#F5A623", bg: "#1a1200", label: "WARNING",  icon: "◆" },
  info:     { color: "#4FC3F7", bg: "#0a1520", label: "INFO",     icon: "◉" },
  good:     { color: "#4CAF50", bg: "#0a1a0a", label: "GOOD",     icon: "✓" },
};

const SAMPLE_CODE = {
  JavaScript: `async function fetchUser(userId) {
  const query = "SELECT * FROM users WHERE id = " + userId;
  const result = await db.execute(query);
  const password = result.password;
  
  console.log("Fetched user:", result);
  
  return {
    id: result.id,
    name: result.name,
    password: password,
    token: generateToken(result)
  };
}

function generateToken(user) {
  return btoa(user.id + ":" + user.password);
}`,
  Python: `import pickle
import os

def load_user_data(filename):
    with open(filename, 'rb') as f:
        data = pickle.load(f)
    return data

def execute_command(user_input):
    os.system("echo " + user_input)
    
def get_config():
    password = "admin123"
    api_key = "sk-1234567890abcdef"
    return {"password": password, "key": api_key}`,
};

export default function CodeReviewer() {
  const [code, setCode]           = useState(SAMPLE_CODE.JavaScript);
  const [language, setLanguage]   = useState("JavaScript");
  const [findings, setFindings]   = useState(null);
  const [loading, setLoading]     = useState(false);
  const [score, setScore]         = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [lineHighlight, setLineHighlight] = useState(null);
  const textareaRef = useRef(null);

  const analyzeCode = useCallback(async () => {
    if (!code.trim()) return;
    setLoading(true);
    setFindings(null);
    setScore(null);

    const systemPrompt = `You are a senior security-focused code reviewer. Analyze code for:
1. Security vulnerabilities (SQL injection, XSS, hardcoded secrets, insecure deserialization, command injection)
2. Bugs and logic errors
3. Performance issues
4. Best practice violations
5. Positive patterns worth noting

Respond ONLY with a valid JSON object — no markdown, no backticks, no explanation outside the JSON.

Format:
{
  "score": <0-100 integer, where 100 = perfect>,
  "summary": "<one punchy sentence describing the main risk>",
  "findings": [
    {
      "id": "<unique id like 'f1'>",
      "severity": "<critical|warning|info|good>",
      "title": "<short title>",
      "description": "<what's wrong and why it matters>",
      "fix": "<concrete fix with example code snippet if relevant>",
      "line": <approximate line number or null>
    }
  ]
}

Be direct. Don't soften critical issues. If code is actually good, say so.`;

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: systemPrompt,
          messages: [{ role: "user", content: `Language: ${language}\n\n\`\`\`${language.toLowerCase()}\n${code}\n\`\`\`` }],
        }),
      });

      const data = await res.json();
      const raw  = data.content?.map(b => b.text || "").join("") || "";
      const clean = raw.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setFindings(parsed.findings || []);
      setScore(parsed.score);
      window._summary = parsed.summary;
    } catch (err) {
      setFindings([{
        id: "err",
        severity: "warning",
        title: "Analysis failed",
        description: "Could not parse AI response. Try again.",
        fix: null,
        line: null,
      }]);
    } finally {
      setLoading(false);
    }
  }, [code, language]);

  const filtered = findings
    ? activeTab === "all" ? findings : findings.filter(f => f.severity === activeTab)
    : [];

  const counts = findings
    ? { critical: findings.filter(f => f.severity === "critical").length,
        warning:  findings.filter(f => f.severity === "warning").length,
        info:     findings.filter(f => f.severity === "info").length,
        good:     findings.filter(f => f.severity === "good").length }
    : {};

  const scoreColor = score === null ? "#888"
    : score >= 80 ? "#4CAF50"
    : score >= 50 ? "#F5A623"
    : "#FF3B3B";

  return (
    <div style={{ fontFamily: "'JetBrains Mono', 'Fira Code', monospace", background: "#0d0d0d", minHeight: "100vh", color: "#e0e0e0" }}>

      {/* Header */}
      <div style={{ borderBottom: "1px solid #1e1e1e", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#FF3B3B", boxShadow: "0 0 8px #FF3B3B" }} />
          <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.15em", color: "#fff" }}>CODE REVIEW</span>
          <span style={{ fontSize: 11, color: "#555", letterSpacing: "0.1em" }}>AI-ASSISTED</span>
        </div>
        {score !== null && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 11, color: "#555" }}>SECURITY SCORE</span>
            <span style={{ fontSize: 22, fontWeight: 700, color: scoreColor, fontVariantNumeric: "tabular-nums" }}>{score}</span>
            <span style={{ fontSize: 11, color: "#555" }}>/100</span>
          </div>
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0, height: "calc(100vh - 57px)" }}>

        {/* LEFT: Editor */}
        <div style={{ display: "flex", flexDirection: "column", borderRight: "1px solid #1e1e1e" }}>
          {/* Toolbar */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderBottom: "1px solid #1a1a1a", background: "#111" }}>
            <select
              value={language}
              onChange={e => { setLanguage(e.target.value); setCode(SAMPLE_CODE[e.target.value] || ""); setFindings(null); }}
              style={{ background: "#1a1a1a", color: "#888", border: "1px solid #2a2a2a", borderRadius: 3, padding: "4px 8px", fontSize: 11, fontFamily: "inherit", cursor: "pointer" }}
            >
              {LANGUAGES.map(l => <option key={l}>{l}</option>)}
            </select>
            <div style={{ flex: 1 }} />
            <button
              onClick={() => { setCode(""); setFindings(null); setScore(null); }}
              style={{ background: "none", border: "1px solid #2a2a2a", color: "#555", padding: "4px 10px", fontSize: 11, borderRadius: 3, cursor: "pointer", fontFamily: "inherit" }}
            >clear</button>
            <button
              onClick={analyzeCode}
              disabled={loading || !code.trim()}
              style={{
                background: loading ? "#1a1a1a" : "#FF3B3B",
                color: loading ? "#555" : "#fff",
                border: "none", padding: "5px 14px", fontSize: 11, fontWeight: 700,
                borderRadius: 3, cursor: loading ? "not-allowed" : "pointer",
                fontFamily: "inherit", letterSpacing: "0.1em",
                transition: "all 0.15s",
              }}
            >
              {loading ? "ANALYZING..." : "▶ ANALYZE"}
            </button>
          </div>

          {/* Code area with line numbers */}
          <div style={{ flex: 1, display: "flex", overflow: "hidden", position: "relative" }}>
            <div style={{ padding: "16px 8px 16px 12px", color: "#333", fontSize: 12, lineHeight: "1.6", userSelect: "none", borderRight: "1px solid #181818", minWidth: 36, textAlign: "right", background: "#0d0d0d", overflowY: "hidden" }}>
              {code.split("\n").map((_, i) => (
                <div key={i} style={{ color: lineHighlight === i + 1 ? "#F5A623" : "#333" }}>{i + 1}</div>
              ))}
            </div>
            <textarea
              ref={textareaRef}
              value={code}
              onChange={e => setCode(e.target.value)}
              style={{
                flex: 1, background: "transparent", border: "none", outline: "none",
                color: "#c9d1d9", fontSize: 12, lineHeight: "1.6",
                padding: "16px", resize: "none", fontFamily: "inherit",
                overflowY: "auto",
              }}
              spellCheck={false}
              placeholder="Paste your code here..."
            />
          </div>
        </div>

        {/* RIGHT: Results */}
        <div style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {!findings && !loading && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#333", gap: 12 }}>
              <div style={{ fontSize: 32 }}>⬡</div>
              <div style={{ fontSize: 12, letterSpacing: "0.15em" }}>PASTE CODE → ANALYZE</div>
              <div style={{ fontSize: 11, color: "#252525", maxWidth: 200, textAlign: "center", lineHeight: 1.6 }}>
                Detects SQL injection, XSS, hardcoded secrets, logic bugs, and more
              </div>
            </div>
          )}

          {loading && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16 }}>
              <div style={{ display: "flex", gap: 6 }}>
                {[0,1,2].map(i => (
                  <div key={i} style={{
                    width: 6, height: 6, borderRadius: "50%", background: "#FF3B3B",
                    animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite`,
                  }} />
                ))}
              </div>
              <div style={{ fontSize: 11, color: "#444", letterSpacing: "0.15em" }}>SCANNING FOR VULNERABILITIES</div>
              <style>{`@keyframes pulse { 0%,100%{opacity:0.2;transform:scale(1)} 50%{opacity:1;transform:scale(1.3)} }`}</style>
            </div>
          )}

          {findings && (
            <>
              {/* Summary bar */}
              {window._summary && (
                <div style={{ padding: "10px 16px", background: "#111", borderBottom: "1px solid #1e1e1e", fontSize: 11, color: "#888", lineHeight: 1.5 }}>
                  {window._summary}
                </div>
              )}

              {/* Filter tabs */}
              <div style={{ display: "flex", gap: 0, borderBottom: "1px solid #1a1a1a", background: "#0f0f0f" }}>
                {["all", "critical", "warning", "info", "good"].map(tab => {
                  const cfg = SEVERITY_CONFIG[tab];
                  const count = tab === "all" ? findings.length : counts[tab] || 0;
                  const active = activeTab === tab;
                  return (
                    <button key={tab} onClick={() => setActiveTab(tab)} style={{
                      background: "none", border: "none", borderBottom: active ? `2px solid ${cfg?.color || "#fff"}` : "2px solid transparent",
                      color: active ? (cfg?.color || "#fff") : "#444",
                      padding: "9px 14px", fontSize: 10, fontFamily: "inherit",
                      letterSpacing: "0.1em", cursor: "pointer", fontWeight: active ? 700 : 400,
                      transition: "all 0.15s",
                    }}>
                      {tab.toUpperCase()} {count > 0 && <span style={{ opacity: 0.7 }}>({count})</span>}
                    </button>
                  );
                })}
              </div>

              {/* Findings list */}
              <div style={{ flex: 1, overflowY: "auto" }}>
                {filtered.length === 0 ? (
                  <div style={{ padding: 24, color: "#333", fontSize: 11, textAlign: "center" }}>No findings in this category</div>
                ) : (
                  filtered.map(f => {
                    const cfg = SEVERITY_CONFIG[f.severity] || SEVERITY_CONFIG.info;
                    return (
                      <div
                        key={f.id}
                        onClick={() => f.line && setLineHighlight(f.line)}
                        style={{
                          borderBottom: "1px solid #151515",
                          padding: "14px 16px",
                          cursor: f.line ? "pointer" : "default",
                          transition: "background 0.1s",
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = "#111"}
                        onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                          <span style={{ color: cfg.color, fontSize: 12 }}>{cfg.icon}</span>
                          <span style={{ fontSize: 9, letterSpacing: "0.15em", color: cfg.color, fontWeight: 700 }}>{cfg.label}</span>
                          {f.line && (
                            <span style={{ fontSize: 9, color: "#333", marginLeft: "auto" }}>LINE {f.line}</span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: "#d0d0d0", marginBottom: 5 }}>{f.title}</div>
                        <div style={{ fontSize: 11, color: "#666", lineHeight: 1.6, marginBottom: f.fix ? 8 : 0 }}>{f.description}</div>
                        {f.fix && (
                          <div style={{ background: "#0a0a0a", border: `1px solid ${cfg.color}22`, borderRadius: 3, padding: "8px 10px", fontSize: 10, color: "#888", lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                            <span style={{ color: cfg.color, letterSpacing: "0.1em", display: "block", marginBottom: 4, fontSize: 9 }}>FIX →</span>
                            {f.fix}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
