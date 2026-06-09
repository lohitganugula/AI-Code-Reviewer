# AI-Powered Code Reviewer

A real-time, AI-assisted code security and quality review tool built as a React single-page application using the Anthropic Claude API.

---

## What It Does

Paste any code snippet → select the language → click **Analyze** → get instant, severity-tagged findings with line numbers and concrete fixes.

Detects:
- **SQL Injection** — string-concatenated queries passed directly to a database
- **Command Injection** — unsanitized user input passed to shell commands
- **Hardcoded Secrets** — API keys, passwords, tokens embedded in source code
- **Insecure Deserialization** — use of `pickle`, `eval`, or similar unsafe patterns
- **Logic Bugs** — incorrect control flow, unhandled edge cases
- **Performance Issues** — inefficient patterns, unnecessary re-computation
- **Best Practice Violations** — language-specific anti-patterns
- **Positive Patterns** — good code that deserves recognition (severity: `good`)

---

## Tech Stack

| Layer | Choice | Why |
|---|---|---|
| UI Framework | React (JSX) | Component model fits the split-panel editor/results layout |
| Styling | Inline styles + CSS-in-JS | Zero build tooling needed; portable single file |
| AI Backend | Anthropic Claude Sonnet 4 | Best instruction-following for structured JSON output |
| State | React `useState` / `useCallback` | Stateless per-request; no global store needed |
| Build | None (runs in Claude.ai artifact runner) | Eliminates Webpack/Vite overhead for prototype |

---

## Architecture & Process

### 1. Structured Output via JSON-Only Prompting

The system prompt instructs Claude to respond **only** with a valid JSON object — no markdown fences, no preamble. The response schema is defined inline:

```json
{
  "score": 42,
  "summary": "One-line risk summary",
  "findings": [
    {
      "id": "f1",
      "severity": "critical | warning | info | good",
      "title": "Short title",
      "description": "What's wrong and why it matters",
      "fix": "Concrete fix with example code",
      "line": 3
    }
  ]
}
```

Before parsing, markdown fences are stripped with `.replace(/```json|```/g, "")` to guard against any formatting leakage. Failures land in a catch block that surfaces a graceful error finding instead of crashing the UI.

### 2. Stateless Per-Request Design

Each analysis is a self-contained API call — no conversation history, no session state. Code review is a single-turn task; maintaining history would add complexity with no benefit. This also means the backend is trivially scalable: any number of concurrent users, no shared state.

### 3. Severity Taxonomy as Single Source of Truth

Four severity levels (`critical`, `warning`, `info`, `good`) are defined once as a config object:

```js
const SEVERITY_CONFIG = {
  critical: { color: "#FF3B3B", bg: "#1a0a0a", label: "CRITICAL", icon: "⚠" },
  warning:  { color: "#F5A623", bg: "#1a1200", label: "WARNING",  icon: "◆" },
  info:     { color: "#4FC3F7", bg: "#0a1520", label: "INFO",     icon: "◉" },
  good:     { color: "#4CAF50", bg: "#0a1a0a", label: "GOOD",     icon: "✓" },
};
```

Filter tabs, badge colors, border accents, and hover states all derive from this object. Adding a new severity level requires exactly one config entry — no scattered conditionals.

### 4. Soft Line-Number Linking

Each finding includes an approximate line number from the model. Clicking a finding highlights the corresponding line in the editor's gutter. The word "approximate" is intentional — LLMs don't count lines with perfect precision, but "around line 5" is more actionable than no location at all.

### 5. Split-Panel Layout

Left panel: syntax-highlighted-style editor with line numbers rendered as a separate scrolling column (synchronized via matching `lineHeight`).  
Right panel: filterable findings list with per-severity tabs showing counts.

The two panels share no direct state — the editor manages `code` string, the results panel reads `findings` array. Clean separation.

---

## Known Limitations & Production Gaps

| Issue | Impact | Fix in Production |
|---|---|---|
| API key exposed in frontend | **Critical** — never ship this as-is | Add a thin backend proxy (Node/Express or serverless function) that holds the key server-side |
| No rate limiting | Anyone can spam API calls | Implement per-IP or per-user request throttling on the proxy |
| Approximate line numbers | Findings may point to the wrong line | Post-process with an AST parser (e.g. `acorn` for JS) to resolve exact positions |
| No auth | Open to anyone | Add OAuth or session-based auth before any real deployment |
| Single file, no tests | Fragile to JSON schema drift | Add a Zod schema to validate AI output shape before rendering |

---

## How to Run

This prototype is designed to run inside the **Claude.ai artifact runner** (React JSX environment). To run locally:

```bash
# 1. Scaffold a Vite React project
npm create vite@latest code-reviewer -- --template react
cd code-reviewer

# 2. Replace src/App.jsx with code-reviewer.jsx

# 3. Set your API key via a backend proxy
#    Never paste the key directly into frontend code

# 4. Run
npm install && npm run dev
```

---

## File Structure

```
submission/
├── code-reviewer.jsx   # Full React prototype (single file)
└── README.md           # This file
```

---

## Author

crafted by lohit ganugula
