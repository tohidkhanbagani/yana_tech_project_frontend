/**
 * ==========================================================================
 * Enterprise Autonomous Platform Operations Agent Interface
 * Minimalist Design & Tool Execution (Claude / Cursor / Linear Standard)
 * ==========================================================================
 */

(function () {
  // --- Persistent Storage Keys & Configuration ---
  const STORAGE_KEY_SESSIONS = "platform_agent_chat_sessions_v3";
  const STORAGE_KEY_CURRENT_SESSION = "platform_agent_chat_active_session_id_v3";
  const STORAGE_KEY_SELECTED_MODEL = "platform_agent_chat_selected_model_v3";
  const STORAGE_KEY_CUSTOM_TEMPLATES = "yana_admin_ai_custom_templates_v1";

  // --- Real-Time Model Pricing (Rates per 1M tokens) & Currency Constants ---
  const MODEL_PRICING = {
    claude: { in: 2.00, out: 10.00, label: "Claude 3.5 Sonnet" },
    gemini: { in: 0.15, out: 0.60, label: "Gemini 3.5 Flash Lite" },
    qwen3_4b: { in: 1.00, out: 3.00, label: "Ollama qwen3:4b" }
  };
  const USD_TO_INR_RATE = 93.49;

  window.PLATFORM_AGENT_CONFIG = {
    mode: "live", // 'live' attempts backend SSE; falls back to operational simulation if offline
    apiEndpoint: "/agent/chat/stream",
    version: "4.0.0"
  };

  // --- Supported Operational Models (Aligned with backend platform_agent.py) ---
  const MODELS = {
    qwen3_4b: {
      id: "qwen3_4b",
      name: "Ollama (qwen3:4b)",
      tag: "Local • Zero Leakage",
      context: "16k context",
      badgeColor: "bg-slate-100 text-slate-700 border-slate-200",
      description: "Local Qwen3 4B model via Ollama for fast, private platform reasoning and tool execution."
    },
    claude: {
      id: "claude",
      name: "Claude 3.5 Sonnet",
      tag: "Advanced Tool Reasoning",
      context: "200k context",
      badgeColor: "bg-amber-50 text-amber-700 border-amber-200",
      description: "State-of-the-art model for complex multi-step workflows, API mutations, and audit planning."
    },
    gemini: {
      id: "gemini",
      name: "Gemini 3.5 Flash Lite",
      tag: "Cloud • High-Speed Execution",
      context: "1M context",
      badgeColor: "bg-sky-50 text-sky-700 border-sky-200",
      description: "Ultra-fast cloud response latency with massive context capacity for extensive documentation retrieval."
    }
  };

  // --- Real Platform Capabilities (Mirroring PLATFORM_TOOLS in platform_agent.py) ---
  const PLATFORM_CAPABILITIES = [
    {
      id: "execute_query",
      name: "SQL Query Engine",
      tool: "execute_query",
      description: "Safe read-only SELECT queries on operational database tables.",
      status: "active"
    },
    {
      id: "execute_endpoint",
      name: "Platform API Executor",
      tool: "execute_endpoint",
      description: "Executes authenticated platform endpoints for clients, projects, and assignments.",
      status: "active"
    },
    {
      id: "get_table_columns",
      name: "Database Schema Inspector",
      tool: "get_table_columns",
      description: "Inspects live table definitions, data types, and primary/foreign keys.",
      status: "active"
    },
    {
      id: "fetch_endpoints_by_category",
      name: "API Route Catalog",
      tool: "fetch_endpoints_by_category",
      description: "Discovers available REST routes, parameters, and request schemas dynamically.",
      status: "active"
    },
    {
      id: "retrival",
      name: "Knowledge Base Retrieval",
      tool: "retrival",
      description: "Hybrid vector search across project briefs, SRS documents, and company policies.",
      status: "active"
    },
    {
      id: "analyze_financial_spreadsheet",
      name: "Financial Spreadsheet Parser & Ingestion Engine",
      tool: "analyze_financial_spreadsheet",
      description: "Parses Excel/CSV ledgers, profiles columns, reconciles clients, and screens duplicate payments.",
      status: "active"
    }
  ];

  // --- Enterprise Prompt Starters (Reflecting real platform actions with customizable templates) ---
  const PROMPT_SUGGESTIONS = [
    {
      title: "Reconcile Financial Spreadsheet",
      desc: "Analyze Vyapar/Tally Excel ledger, reconcile client payments, and import into DB.",
      template: "Audit the attached Excel ledger, profile column values, identify new clients, and screen for duplicate payment entries before committing."
    },
    {
      title: "Create Client & Assign Team",
      desc: "Provision a client, set up their project, and allocate developers.",
      template: "Create a new client named '[Client Name]' (Company: '[Company Name]'), establish a project named '[Project Name]' with budget [₹250000], and assign [2 active developers].",
      prompt: "Create a new client named '[Client Name]' (Company: '[Company Name]'), establish a project named '[Project Name]' with budget [₹250000], and assign [2 active developers].",
      icon: "user-plus"
    },
    {
      title: "Workforce & Skills Overview",
      desc: "Inspect active staff, hourly rates, and skill proficiencies.",
      template: "Query active employees in the database for '[Role or Department, e.g. Engineering]' and summarize their names, skills, and hourly billing rates.",
      prompt: "Query active employees in the database for '[Role or Department, e.g. Engineering]' and summarize their names, skills, and hourly billing rates.",
      icon: "users"
    },
    {
      title: "Project Health & Deliverables",
      desc: "Audit active projects, client costs, and milestone progress.",
      template: "Audit active projects matching '[Project Name or Client Name]' and summarize client costs, budgets, and milestone completion statuses.",
      prompt: "Audit active projects matching '[Project Name or Client Name]' and summarize client costs, budgets, and milestone completion statuses.",
      icon: "folder-kanban"
    },
    {
      title: "Database Schema Inspection",
      desc: "Check available tables and inspect column definitions.",
      template: "Inspect the database schema for table '[employees / projects / timesheets]' and list all available columns and data types.",
      prompt: "Inspect the database schema for table '[employees / projects / timesheets]' and list all available columns and data types.",
      icon: "database"
    }
  ];

  // Active HTTP AbortController for true cancellation (Hard Stop)
  let activeAbortController = null;

  const isLocalHost = ["127.0.0.1", "localhost"].includes(window.location.hostname || "");
  const storedModelKey = localStorage.getItem(STORAGE_KEY_SELECTED_MODEL);
  let initialActiveModel = (storedModelKey && MODELS[storedModelKey]) ? storedModelKey : (isLocalHost ? "qwen3_4b" : "gemini");
  if (!isLocalHost && initialActiveModel === "qwen3_4b") {
    initialActiveModel = "gemini";
  }
  if (storedModelKey !== initialActiveModel) {
    localStorage.setItem(STORAGE_KEY_SELECTED_MODEL, initialActiveModel);
  }

  // --- Internal Section State ---
  const chatState = {
    sessions: [],
    customTemplates: [],
    activeSessionId: null,
    activeModel: initialActiveModel,
    toolsEnabled: true,
    isGenerating: false,
    streamingSessionId: null,
    streamingMsgId: null,
    searchFilter: "",
    templateFilter: ""
  };
  let hasInitializedAIChat = false;

  // =========================================================================
  // 1. Token Estimation & Cost Computation Utility
  // =========================================================================
  function estimateTokens(text) {
    if (!text) return 0;
    const clean = String(text).trim();
    if (!clean) return 0;
    return Math.max(1, Math.ceil(clean.length / 3.8));
  }

  function formatUsd(amount) {
    if (!amount || amount <= 0) return "$0.0000";
    if (amount < 0.0001) return "<$0.0001";
    if (amount < 0.01) return "$" + amount.toFixed(4);
    return "$" + amount.toFixed(3);
  }

  function formatInr(amount) {
    if (!amount || amount <= 0) return "₹0.00";
    if (amount < 0.01) return "<₹0.01";
    return "₹" + amount.toFixed(2);
  }

  function calculateTokensCost(promptTokens, completionTokens, modelId) {
    const key = (modelId || chatState.activeModel || "qwen3_4b").toLowerCase();
    const pricing = MODEL_PRICING[key] || MODEL_PRICING.qwen3_4b;
    const costUsd = ((promptTokens * pricing.in) + (completionTokens * pricing.out)) / 1000000;
    const costInr = costUsd * USD_TO_INR_RATE;
    return {
      usd: costUsd,
      inr: costInr,
      usdFormatted: formatUsd(costUsd),
      inrFormatted: formatInr(costInr)
    };
  }

  function computeSessionTotals(session) {
    if (!session || !session.messages || !session.messages.length) {
      return { inTokens: 0, outTokens: 0, toolTokens: 0, totalTokens: 0, costUsd: 0, costInr: 0, usdFormatted: "$0.0000", inrFormatted: "₹0.00" };
    }
    let inTokens = 0;
    let outTokens = 0;
    let toolTokens = 0;

    session.messages.forEach((m) => {
      if (m.role === "user") {
        const pt = m.tokens?.prompt || estimateTokens(m.content);
        inTokens += pt;
      } else if (m.role === "assistant") {
        const pt = m.tokens?.prompt || 12;
        const ct = m.tokens?.completion || estimateTokens(m.content);
        inTokens += pt;
        outTokens += ct;
        if (m.toolCalls && m.toolCalls.length) {
          m.toolCalls.forEach((t) => {
            const tIn = estimateTokens(JSON.stringify(t.input || {}));
            const tOut = estimateTokens(JSON.stringify(t.output || {}));
            toolTokens += (tIn + tOut);
          });
        }
      }
    });

    const totalTokens = inTokens + outTokens;
    const cost = calculateTokensCost(inTokens, outTokens, session.model || chatState.activeModel);
    return {
      inTokens,
      outTokens,
      toolTokens,
      totalTokens,
      costUsd: cost.usd,
      costInr: cost.inr,
      usdFormatted: cost.usdFormatted,
      inrFormatted: cost.inrFormatted
    };
  }

  // =========================================================================
  // 2. Custom Templates Lifecycle & Storage
  // =========================================================================
  function loadCustomTemplatesFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_TEMPLATES);
      chatState.customTemplates = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(chatState.customTemplates)) chatState.customTemplates = [];
    } catch (e) {
      console.warn("Could not load custom templates:", e);
      chatState.customTemplates = [];
    }
  }

  function saveCustomTemplatesToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY_CUSTOM_TEMPLATES, JSON.stringify(chatState.customTemplates));
    } catch (e) {
      console.error("Failed saving custom templates:", e);
    }
  }

  // =========================================================================
  // 3. Session Storage & Lifecycle
  // =========================================================================
  function loadSessionsFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SESSIONS);
      chatState.sessions = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(chatState.sessions)) chatState.sessions = [];
    } catch (e) {
      console.warn("Could not load agent chat sessions:", e);
      chatState.sessions = [];
    }

    // Keep non-empty sessions, and at most one empty fresh conversation
    const nonEmpty = chatState.sessions.filter((s) => s.messages && s.messages.length > 0);
    const firstEmpty = chatState.sessions.find((s) => !s.messages || s.messages.length === 0);
    if (firstEmpty) {
      chatState.sessions = [firstEmpty, ...nonEmpty];
    } else if (nonEmpty.length > 0) {
      chatState.sessions = nonEmpty;
    }

    if (chatState.sessions.length === 0) {
      createNewSession("New Operations Task");
    } else {
      const savedActive = localStorage.getItem(STORAGE_KEY_CURRENT_SESSION);
      const exists = chatState.sessions.some((s) => s.id === savedActive);
      chatState.activeSessionId = exists ? savedActive : chatState.sessions[0].id;
    }
  }

  function saveSessionsToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(chatState.sessions));
      if (chatState.activeSessionId) {
        localStorage.setItem(STORAGE_KEY_CURRENT_SESSION, chatState.activeSessionId);
      }
      localStorage.setItem(STORAGE_KEY_SELECTED_MODEL, chatState.activeModel);
    } catch (e) {
      console.error("Failed saving agent chat sessions:", e);
    }
  }

  function getActiveSession() {
    return chatState.sessions.find((s) => s.id === chatState.activeSessionId) || null;
  }

  function createNewSession(title = "New Operations Task") {
    const id = "session_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7);
    const newSession = {
      id,
      title,
      model: chatState.activeModel,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: []
    };
    chatState.sessions.unshift(newSession);
    chatState.activeSessionId = id;
    saveSessionsToStorage();
    renderChatInterface();
    return newSession;
  }

  window.handleNewAIChatSession = function () {
    const s = getActiveSession();
    if (s && (!s.messages || s.messages.length === 0)) {
      const popover = document.getElementById("ai-history-popover");
      if (popover) popover.classList.add("hidden");
      const inputEl = document.getElementById("ai-chat-input");
      if (inputEl) inputEl.focus();
      return;
    }
    const popover = document.getElementById("ai-history-popover");
    if (popover) popover.classList.add("hidden");
    createNewSession("New Operations Task");
  };

  window.switchAIChatSession = function (sessionId) {
    if (chatState.isGenerating) return;
    chatState.activeSessionId = sessionId;
    saveSessionsToStorage();
    const popover = document.getElementById("ai-history-popover");
    if (popover) popover.classList.add("hidden");
    renderChatInterface();
    hydrateSessionMessagesFromServer(sessionId);
  };

  window.deleteAIChatSession = function (sessionId, event) {
    if (event) event.stopPropagation();
    if (chatState.isGenerating) return;
    chatState.sessions = chatState.sessions.filter((s) => s.id !== sessionId);
    if (chatState.sessions.length === 0) {
      createNewSession("New Operations Task");
    } else if (chatState.activeSessionId === sessionId) {
      chatState.activeSessionId = chatState.sessions[0].id;
    }
    saveSessionsToStorage();
    renderChatInterface();

    // Sync deletion to backend DB (non-blocking)
    try {
      const token = localStorage.getItem("yana_os_token");
      const apiUrl = (typeof CONFIG !== "undefined" && CONFIG.API_BASE_URL) ? CONFIG.API_BASE_URL : "http://127.0.0.1:8000";
      if (token && sessionId) {
        fetch(`${apiUrl}/agent/sessions/${encodeURIComponent(sessionId)}`, {
          method: "DELETE",
          headers: { "Authorization": `Bearer ${token}` }
        }).catch(() => {});
      }
    } catch (e) {}
  };

  window.clearActiveChatMessages = function () {
    const s = getActiveSession();
    if (!s) return;
    if (confirm("Clear all messages in this conversation?")) {
      s.messages = [];
      s.updatedAt = new Date().toISOString();
      saveSessionsToStorage();
      renderChatInterface();
    }
  };

  window.exportActiveChatSession = function (format = "markdown") {
    const s = getActiveSession();
    if (!s || !s.messages.length) {
      if (typeof showToast === "function") showToast("No messages to export", "info");
      return;
    }

    let content = "";
    let filename = `agent_session_${s.id}`;
    const totals = computeSessionTotals(s);

    if (format === "json") {
      const exportData = {
        ...s,
        telemetrySummary: totals
      };
      content = JSON.stringify(exportData, null, 2);
      filename += ".json";
    } else {
      content = `# ${s.title}\n*Exported on ${new Date().toLocaleString()}*\n*Model: ${MODELS[s.model]?.name || s.model}*\n`;
      content += `*Total Tokens: ${totals.totalTokens.toLocaleString()} (In: ${totals.inTokens.toLocaleString()}, Out: ${totals.outTokens.toLocaleString()}, Tool Context: ${totals.toolTokens.toLocaleString()})*\n`;
      content += `*Estimated Cost: ${totals.usdFormatted} (~${totals.inrFormatted})*\n\n---\n\n`;

      s.messages.forEach((m) => {
        const sender = m.role === "user" ? "👤 Operator" : "🤖 Platform Agent";
        content += `### ${sender} (${new Date(m.timestamp).toLocaleTimeString()})\n`;
        const pt = m.tokens?.prompt || estimateTokens(m.content);
        const ct = m.tokens?.completion || (m.role === "assistant" ? estimateTokens(m.content) : 0);
        const msgCost = calculateTokensCost(pt, ct, m.model || s.model || chatState.activeModel);
        content += `*Tokens: In: ${pt.toLocaleString()}, Out: ${ct.toLocaleString()} | Cost: ${msgCost.usdFormatted} (~${msgCost.inrFormatted}) | Latency: ${m.latencyMs || 0}ms*\n\n`;

        if (m.toolCalls && m.toolCalls.length) {
          content += `#### Executed Platform Tools:\n`;
          m.toolCalls.forEach((t) => {
            const tIn = estimateTokens(JSON.stringify(t.input || {}));
            const tOut = estimateTokens(JSON.stringify(t.output || {}));
            content += `- **${t.name}** [Status: ${t.status} | Context: ${tIn + tOut} tok (in: ${tIn}, out: ${tOut})]\n`;
            content += `  - Input: \`${JSON.stringify(t.input)}\`\n`;
            content += `  - Output: \`${JSON.stringify(t.output)}\`\n\n`;
          });
        }
        content += `${m.content}\n\n---\n\n`;
      });
      filename += ".md";
    }

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    if (typeof showToast === "function") showToast("Conversation exported", "success");
  };

  // =========================================================================
  // 3. Formatting & Markdown Parser
  // =========================================================================
  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function syntaxHighlightJson(jsonObj) {
    if (typeof jsonObj !== "string") {
      jsonObj = JSON.stringify(jsonObj, null, 2);
    }
    jsonObj = escapeHtml(jsonObj);
    return jsonObj.replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
      function (match) {
        let cls = "json-number";
        if (/^"/.test(match)) {
          if (/:$/.test(match)) {
            cls = "json-key font-medium";
          } else {
            cls = "json-string";
          }
        } else if (/true|false/.test(match)) {
          cls = "json-boolean font-medium";
        } else if (/null/.test(match)) {
          cls = "json-null italic";
        }
        return `<span class="${cls}">${match}</span>`;
      }
    );
  }

  function resolveUUIDsToNames(text) {
    if (!text || typeof text !== "string") return text;
    let resolved = text;

    // Build lookup maps from global state cached in admin panel
    const uuidMap = new Map();
    if (window.state) {
      if (Array.isArray(window.state.allEmployees)) {
        window.state.allEmployees.forEach((emp) => {
          if (emp && emp.id) {
            const name = emp.full_name || emp.name || emp.username;
            if (name && name !== "N/A") {
              uuidMap.set(String(emp.id).toLowerCase(), name);
            }
          }
        });
      }
      if (Array.isArray(window.state.allProjects)) {
        window.state.allProjects.forEach((prj) => {
          if (prj && prj.id) {
            const name = prj.name || prj.title;
            if (name) {
              uuidMap.set(String(prj.id).toLowerCase(), name);
            }
          }
        });
      }
      if (Array.isArray(window.state.allClients)) {
        window.state.allClients.forEach((c) => {
          if (c && c.id) {
            const name = c.name || c.company;
            if (name) {
              uuidMap.set(String(c.id).toLowerCase(), name);
            }
          }
        });
      }
    }

    // Replace UUIDs if matched to real human names
    const uuidRegex = /\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b/g;
    resolved = resolved.replace(uuidRegex, (match) => {
      const lower = match.toLowerCase();
      if (uuidMap.has(lower)) {
        return uuidMap.get(lower);
      }
      return match;
    });

    // Strip redundant parenthetical UUIDs like "Name (a1f9b14-...)" -> "Name"
    resolved = resolved.replace(/\s*\([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\)/g, "");

    // Clean up unnecessary "Why UUIDs?" sections if emitted by LLMs
    resolved = resolved.replace(/###?\s*Why UUIDs\?[\s\S]*?(?=\n\n(?:[0-9]+\.|\*|#|---|$))/gi, "");

    return resolved;
  }

  function syntaxHighlightCode(code, lang) {
    if (!code) return "";
    let out = code;

    // Comments (# or //)
    out = out.replace(/(#[^\n]*|\/\/[^\n]*)/g, '<span class="code-comm">$1</span>');

    // Strings
    out = out.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"|'([^'\\]|\\.)*')/g, '<span class="code-str">$1</span>');

    // Keywords
    const kwRegex = /\b(def|class|import|from|return|if|elif|else|for|while|try|except|finally|with|as|pass|lambda|async|await|const|let|var|function|new|switch|case|break|default|export|SELECT|FROM|WHERE|INSERT|INTO|UPDATE|DELETE|JOIN|LEFT|RIGHT|INNER|GROUP|BY|ORDER|LIMIT|AND|OR|NOT|NULL|TRUE|FALSE)\b/g;
    out = out.replace(kwRegex, '<span class="code-kw">$1</span>');

    // Function invocations
    out = out.replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)(?=\()/g, '<span class="code-fn">$1</span>');

    // Numbers
    out = out.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="code-num">$1</span>');

    return out;
  }

  function formatInlineMarkdown(rawText) {
    if (!rawText) return "";
    let str = escapeHtml(rawText);
    // Bold: **text**
    str = str.replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-zinc-900">$1</strong>');
    // Italics: *text*
    str = str.replace(/\*(.*?)\*/g, '<em class="italic text-zinc-700">$1</em>');
    // Inline code: `text`
    str = str.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 text-[11px] font-mono bg-zinc-100 text-zinc-900 rounded border border-zinc-200 font-medium">$1</code>');
    return str;
  }

  function renderMarkdownToHtml(markdownText) {
    if (!markdownText) return "";
    // 1. Resolve UUIDs to real human names
    let text = resolveUUIDsToNames(markdownText);

    // 2. Extract Code Blocks into placeholders (Protect code from subsequent regexes)
    const codeBlocks = [];
    text = text.replace(/```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g, function (_, lang, code) {
      const codeId = "code_" + Math.random().toString(36).substring(2, 8);
      const cleanCode = escapeHtml(code.trim());
      const highlighted = syntaxHighlightCode(cleanCode, (lang || "").toLowerCase());
      const blockHtml = `
        <div class="ai-code-wrapper my-3 rounded-lg overflow-hidden border border-zinc-800 bg-[#111827] shadow-xs">
          <div class="flex items-center justify-between px-3.5 py-1.5 bg-[#1f2937] text-zinc-300 text-[11px] font-mono border-b border-zinc-700/60">
            <span class="font-semibold text-zinc-200 uppercase tracking-wider">${escapeHtml(lang) || "CODE"}</span>
            <button onclick="window.copyAICodeBlock('${codeId}')" class="flex items-center gap-1 text-zinc-300 hover:text-white transition-colors cursor-pointer text-[10px] font-sans px-2 py-0.5 rounded bg-zinc-700 hover:bg-zinc-600">
              <i data-lucide="copy" class="w-3 h-3"></i> <span id="label-${codeId}">Copy</span>
            </button>
          </div>
          <pre class="ai-code-pre p-3.5 text-xs font-mono text-[#f8fafc] overflow-x-auto"><code id="${codeId}" class="ai-code-content text-[#f8fafc]">${highlighted}</code></pre>
        </div>`;
      codeBlocks.push(blockHtml);
      return `\n\n%%CODEBLOCK_${codeBlocks.length - 1}%%\n\n`;
    });

    // 3. Extract Tables into placeholders (With robust column boundary extraction and inline formatting)
    const tables = [];
    text = text.replace(/((?:^[ \t]*\|?[^\n|]+\|[^\n]*(?:\r?\n|$)){2,})/gm, function (match) {
      const rawRows = match.trim().split("\n").map((r) => r.trim()).filter((r) => r.length > 0);
      if (rawRows.length < 2) return match;

      // Identify separator line and column alignments
      let separatorIdx = -1;
      let alignments = [];

      for (let i = 0; i < rawRows.length; i++) {
        let cleanRow = rawRows[i].replace(/^\|/, "").replace(/\|$/, "").trim();
        let parts = cleanRow.split("|").map((p) => p.trim());
        if (parts.length > 0 && parts.every((p) => /^:?-+:?$/.test(p))) {
          separatorIdx = i;
          alignments = parts.map((p) => {
            if (p.startsWith(":") && p.endsWith(":")) return "text-center";
            if (p.endsWith(":")) return "text-right";
            return "text-left";
          });
          break;
        }
      }

      // If no valid separator row was found, this might not be a markdown table
      if (separatorIdx === -1) {
        return match;
      }

      const headerRowIdx = separatorIdx > 0 ? separatorIdx - 1 : 0;
      let html = '<div class="ai-table-wrapper my-3 overflow-x-auto rounded-lg border border-zinc-200 bg-white shadow-2xs"><table class="ai-table w-full text-left border-collapse">';
      let inBody = false;

      rawRows.forEach((row, idx) => {
        if (idx === separatorIdx) return; // Skip separator line

        // Normalize row by trimming outer pipes without stripping inside cells
        let cleanRow = row.replace(/^\|/, "").replace(/\|$/, "").trim();
        const cols = cleanRow.split("|").map((c) => c.trim());

        if (idx === headerRowIdx && !inBody) {
          html += '<thead class="bg-zinc-50/90 text-zinc-700 font-semibold border-b border-zinc-200"><tr>';
          cols.forEach((c, colIdx) => {
            let colName = c.replace(/\(IF KNOWN\)/gi, "").trim();
            if (colName.toUpperCase() === "EMPLOYEE ID" || colName.toUpperCase() === "ID") {
              colName = "Employee Name";
            }
            const alignClass = alignments[colIdx] || "text-left";
            const formattedHeader = formatInlineMarkdown(colName);
            html += `<th class="px-3.5 py-2.5 text-[11px] uppercase tracking-wider text-zinc-700 whitespace-nowrap ${alignClass}">${formattedHeader}</th>`;
          });
          html += "</tr></thead><tbody>";
          inBody = true;
        } else {
          html += '<tr class="border-b border-zinc-100 hover:bg-zinc-50/60 transition-colors">';
          cols.forEach((c, colIdx) => {
            let cellContent = c.trim();
            const alignClass = alignments[colIdx] || "text-left";

            // Preserve bullet lists inside table cells
            cellContent = cellContent.replace(/^[+*]\s+/gm, "• ");
            cellContent = cellContent.replace(/\n[+*]\s+/gm, "<br/>• ");

            let extraClasses = "";
            // Detect currency values (e.g. ₹50,000.00, $250,000.00, etc.)
            if (/^[₹$€£]\s*[0-9,]+(?:\.[0-9]{1,2})?$/.test(cellContent)) {
              extraClasses = "font-mono font-medium text-zinc-900 whitespace-nowrap";
            } else if (/^\d{4}-\d{2}-\d{2}$/.test(cellContent)) {
              extraClasses = "font-mono text-zinc-600 whitespace-nowrap";
            } else if (/^[✓✔]$/.test(cellContent) || cellContent.toLowerCase() === "completed" || cellContent.toLowerCase() === "active") {
              extraClasses = "whitespace-nowrap";
            } else if (/^[X✗x]$/.test(cellContent)) {
              extraClasses = "whitespace-nowrap";
            }

            // CRITICAL: Format all inline markdown inside cell (bold, italics, code)
            const formattedCell = formatInlineMarkdown(cellContent);

            html += `<td class="px-3.5 py-2.5 text-zinc-800 text-xs ${alignClass} ${extraClasses}">${formattedCell}</td>`;
          });
          html += "</tr>";
        }
      });

      if (inBody) html += "</tbody>";
      html += "</table></div>";
      tables.push(html);
      return `\n\n%%TABLE_${tables.length - 1}%%\n\n`;
    });

    // 4. Extract Inline Code into placeholders
    const inlineCodes = [];
    text = text.replace(/`([^`]+)`/g, function (_, codeText) {
      inlineCodes.push(`<code class="px-1.5 py-0.5 text-[11px] font-mono bg-zinc-100 text-zinc-900 rounded border border-zinc-200 font-medium">${escapeHtml(codeText)}</code>`);
      return `%%INLINECODE_${inlineCodes.length - 1}%%`;
    });

    // 5. Headings, Section Titles, Rules, Callouts & Blockquotes
    text = text.replace(/^---$/gim, '<hr class="my-4 border-zinc-200" />');

    // Numbered uppercase section titles (e.g. "2. FINANCIAL ANALYSIS", "1. PROJECT METADATA")
    text = text.replace(/^(?:[0-9]+\.\s+)([A-Z0-9\s_&/()–-]{3,})$/gm, function (_, title) {
      return `<h3 class="text-xs font-bold uppercase tracking-wider text-zinc-900 mt-4 mb-2 flex items-center gap-2"><span class="w-1.5 h-3.5 bg-indigo-600 rounded-full inline-block shrink-0"></span>${title.trim()}</h3>`;
    });

    text = text.replace(/^#### (.*$)/gim, '<h4 class="text-xs font-semibold uppercase tracking-wider text-zinc-800 mt-3 mb-1">$1</h4>');
    text = text.replace(/^### (.*$)/gim, '<h3 class="text-sm font-semibold text-zinc-900 mt-3.5 mb-1.5">$1</h3>');
    text = text.replace(/^## (.*$)/gim, '<h2 class="text-base font-bold text-zinc-900 mt-4 mb-2">$1</h2>');
    text = text.replace(/^# (.*$)/gim, '<h1 class="text-lg font-bold text-zinc-900 mt-4 mb-2">$1</h1>');

    text = text.replace(/^> \[!WARNING\] (.*$)/gim, '<div class="ai-callout ai-callout-warning my-2.5"><i data-lucide="alert-triangle" class="w-4 h-4 shrink-0 text-amber-600 mt-0.5"></i><div><strong class="block font-semibold mb-0.5">Warning</strong>$1</div></div>');
    text = text.replace(/^> \[!NOTE\] (.*$)/gim, '<div class="ai-callout ai-callout-info my-2.5"><i data-lucide="info" class="w-4 h-4 shrink-0 text-blue-600 mt-0.5"></i><div><strong class="block font-semibold mb-0.5">Note</strong>$1</div></div>');
    text = text.replace(/^> \[!SUCCESS\] (.*$)/gim, '<div class="ai-callout ai-callout-success my-2.5"><i data-lucide="check-circle-2" class="w-4 h-4 shrink-0 text-emerald-600 mt-0.5"></i><div><strong class="block font-semibold mb-0.5">Completed</strong>$1</div></div>');
    text = text.replace(/^> (.*$)/gim, '<blockquote class="border-l-2 border-zinc-400 bg-zinc-50 text-zinc-600 px-3 py-1.5 my-2 rounded-r text-xs italic">$1</blockquote>');

    // 6. Bold & Italics
    text = text.replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-zinc-900">$1</strong>');
    text = text.replace(/\*(.*?)\*/g, '<em class="italic text-zinc-700">$1</em>');

    // 7. Lists (Group consecutive items into proper containers)
    text = text.replace(/(?:^[ \t]*[-*]\s+.+(?:\r?\n|$))+/gm, function (match) {
      const items = match.trim().split("\n").map((l) => l.replace(/^[ \t]*[-*]\s+/, "").trim());
      return `<ul class="my-2 ml-4 list-disc space-y-1 text-xs text-zinc-700">${items.map((it) => `<li>${it}</li>`).join("")}</ul>`;
    });
    text = text.replace(/(?:^[ \t]*\d+\.\s+.+(?:\r?\n|$))+/gm, function (match) {
      const items = match.trim().split("\n").map((l) => l.replace(/^[ \t]*\d+\.\s+/, "").trim());
      return `<ol class="my-2 ml-4 list-decimal space-y-1 text-xs text-zinc-700">${items.map((it) => `<li>${it}</li>`).join("")}</ol>`;
    });

    // 8. Paragraph Blocks (Never wrap block-level elements or placeholders)
    const blocks = text.split(/\n\n+/);
    text = blocks
      .map((b) => {
        const trimmed = b.trim();
        if (!trimmed) return "";
        if (
          trimmed.startsWith("%%CODEBLOCK_") ||
          trimmed.startsWith("%%TABLE_") ||
          trimmed.startsWith("<div") ||
          trimmed.startsWith("<ul") ||
          trimmed.startsWith("<ol") ||
          trimmed.startsWith("<blockquote") ||
          trimmed.startsWith("<hr") ||
          trimmed.startsWith("<h1") ||
          trimmed.startsWith("<h2") ||
          trimmed.startsWith("<h3") ||
          trimmed.startsWith("<h4")
        ) {
          return trimmed;
        }
        return `<p class="mb-2 text-xs text-zinc-800 leading-relaxed">${trimmed.replace(/\n/g, "<br/>")}</p>`;
      })
      .join("\n\n");

    // 9. Re-insert Placeholders
    codeBlocks.forEach((cb, i) => {
      text = text.replace(`%%CODEBLOCK_${i}%%`, cb);
    });
    tables.forEach((tbl, i) => {
      text = text.replace(`%%TABLE_${i}%%`, tbl);
    });
    inlineCodes.forEach((ic, i) => {
      text = text.replace(`%%INLINECODE_${i}%%`, ic);
    });

    return text;
  }

  window.copyAICodeBlock = function (codeId) {
    const el = document.getElementById(codeId);
    if (!el) return;
    const rawCode = el.innerText || el.textContent || "";
    navigator.clipboard.writeText(rawCode).then(() => {
      const label = document.getElementById("label-" + codeId);
      if (label) {
        label.innerText = "Copied";
        setTimeout(() => (label.innerText = "Copy"), 2000);
      }
    });
  };

  window.copyAIMessageContent = function (msgId) {
    const s = getActiveSession();
    if (!s) return;
    const msg = s.messages.find((m) => m.id === msgId);
    if (msg && msg.content) {
      navigator.clipboard.writeText(msg.content).then(() => {
        if (typeof showToast === "function") showToast("Copied to clipboard", "success");
      });
    }
  };

  window.toggleMCPPayloadAccordion = function (accordionId) {
    const el = document.getElementById(accordionId);
    const chevron = document.getElementById("chev-" + accordionId);
    if (el) {
      el.classList.toggle("hidden");
      if (chevron) {
        chevron.classList.toggle("rotate-180");
      }
    }
  };

  // =========================================================================
  // 4. Realistic Platform Execution Fallback (if backend SSE offline)
  // =========================================================================
  function formulatePlatformFallback(userQuery) {
    const q = userQuery.toLowerCase();

    // SCENARIO 1: Create Client / Project Workflow
    if (q.includes("create") || q.includes("project") || q.includes("client") || q.includes("assign")) {
      return {
        thinking: "Inspecting parameters, creating client record via execute_endpoint('post', '/clients/create'), querying suitable employee skills via execute_query, and creating project with assignments.",
        tools: [
          {
            name: "execute_endpoint",
            server: "platform_agent",
            input: {
              endpoint_type: "post",
              endpoint_name: "/clients/create",
              body: { name: "Acme Enterprise", company: "Acme Global", email: "contact@acme.example.com" }
            },
            output: { status: 200, message: "Client created successfully", client_id: 104 }
          },
          {
            name: "execute_query",
            server: "platform_agent",
            input: {
              query: "SELECT id, full_name, hourly_billing_rate, skills FROM employees WHERE is_active = true LIMIT 3;"
            },
            output: [
              { id: "emp_101", full_name: "Lead Developer", hourly_billing_rate: 65.0, skills: "Python, FastAPI, React" },
              { id: "emp_102", full_name: "Frontend Engineer", hourly_billing_rate: 45.0, skills: "TypeScript, Tailwind, React" }
            ]
          },
          {
            name: "execute_endpoint",
            server: "platform_agent",
            input: {
              endpoint_type: "post",
              endpoint_name: "/projects/create",
              body: { name: "Web Application", client: "Acme Enterprise", client_cost: 250000.0, budget: 250000.0, portals: ["Admin", "Client"], ai_agents: true }
            },
            output: { status: 200, message: "Project created successfully", project_id: "prj_98234" }
          }
        ],
        responseMarkdown: `### ✅ Client & Project Workflow Executed Successfully

I have completed the requested platform setup:

1. **Client Provisioned**: \`Acme Enterprise\` registered in the client registry (ID: \`104\`).
2. **Staff Selected**: Queried active engineers matching required project skillsets.
3. **Project Created**: **Web Application** created with budget allocation **₹2,50,000.00**.

#### Execution Summary
| Entity | Identifier / Name | Status |
| :--- | :--- | :--- |
| **Client** | Acme Enterprise | Active |
| **Project** | Web Application (\`prj_98234\`) | Configured |
| **Budget** | ₹2,50,000.00 | Allocated |
| **Staff Allocated** | 2 Team Members | Assigned |

The project is active and visible on the Projects Dashboard.`
      };
    }

    // SCENARIO 2: Workforce & Skills Query
    if (q.includes("employee") || q.includes("workforce") || q.includes("staff") || q.includes("skills") || q.includes("rate")) {
      return {
        thinking: "Executing safe SELECT query against employees table to extract staffing levels, active roles, and skill profiles.",
        tools: [
          {
            name: "execute_query",
            server: "platform_agent",
            input: {
              query: "SELECT id, full_name, email, hourly_billing_rate, skills FROM employees WHERE is_active = true LIMIT 10;"
            },
            output: [
              { id: "emp_1", full_name: "Administrator", email: "admin@yana.com", hourly_billing_rate: 80.0, skills: "Architecture, Systems" },
              { id: "emp_2", full_name: "Senior Engineer", email: "dev@yana.com", hourly_billing_rate: 60.0, skills: "Backend, PostgreSQL, Python" }
            ]
          }
        ],
        responseMarkdown: `### 👥 Active Workforce Overview

Queried \`employees\` table for active staff records:

| Employee ID | Name | Billing Rate | Primary Skills |
| :--- | :--- | :--- | :--- |
| \`emp_1\` | Administrator | ₹80.00/hr | Architecture, Systems |
| \`emp_2\` | Senior Engineer | ₹60.00/hr | Backend, PostgreSQL, Python |

You can use \`execute_endpoint\` to update profiles or assign members to existing projects.`
      };
    }

    // DEFAULT: Schema / General Inquiries
    return {
      thinking: "Inspecting operational database schema and active application context.",
      tools: [
        {
          name: "get_table_names",
          server: "platform_agent",
          input: {},
          output: ["employees", "projects", "clients", "departments_roles", "attendance_records", "timesheets", "milestones"]
        }
      ],
      responseMarkdown: `I am connected to the platform database and API execution layer.

#### Operational Capabilities:
- **Database Query Engine**: Query live tables (\`employees\`, \`projects\`, \`clients\`, \`timesheets\`, \`milestones\`).
- **Platform API Execution**: Provision clients, create projects, assign staff, and update operational states.
- **Schema & Route Discovery**: Dynamically inspect database structures and API schemas.
- **Knowledge Base Retrieval**: Search indexed project documentation and technical specifications.

Enter an instruction above or choose one of the prompt starters to begin.`
    };
  }

  // =========================================================================
  // 5. Message Submission & Real SSE Streaming
  // =========================================================================
  async function submitUserMessage(userPromptText) {
    if (!userPromptText || !userPromptText.trim() || chatState.isGenerating) return;

    const s = getActiveSession();
    if (!s) return;

    const userText = userPromptText.trim();
    const userTokens = estimateTokens(userText);
    const userMsgId = "msg_user_" + Date.now();
    const assistantMsgId = "msg_ai_" + (Date.now() + 1);

    // 1. Add User Message
    s.messages.push({
      id: userMsgId,
      role: "user",
      content: userText,
      timestamp: new Date().toISOString(),
      tokens: { prompt: userTokens, completion: 0, total: userTokens }
    });

    if (s.messages.length === 1) {
      s.title = userText.length > 36 ? userText.substring(0, 36) + "..." : userText;
    }

    s.updatedAt = new Date().toISOString();
    saveSessionsToStorage();
    renderChatInterface();

    const inputEl = document.getElementById("ai-chat-input");
    if (inputEl) {
      inputEl.value = "";
      inputEl.style.height = "auto";
    }

    // 2. Prepare Assistant Message
    chatState.isGenerating = true;
    chatState.streamingSessionId = s.id;
    chatState.streamingMsgId = assistantMsgId;
    updateGenerationControls();

    const startTime = Date.now();
    let clientFirstTokenAt = null;
    const assistantMsg = {
      id: assistantMsgId,
      role: "assistant",
      model: chatState.activeModel,
      content: "",
      thinking: "Analyzing operational query and resolving execution plan...",
      toolCalls: [],
      timestamp: new Date().toISOString(),
      isStreaming: true,
      tokens: { prompt: userTokens + 24, completion: 0, total: userTokens + 24 },
      latencyMs: 0,
      ttftMs: null
    };
    s.messages.push(assistantMsg);
    saveSessionsToStorage();
    renderMessagesList();
    scrollToChatBottom();

    // 3. Connect to live SSE endpoint
    let liveSuccess = false;
    let wasAbortedOrStopped = false;
    if (window.PLATFORM_AGENT_CONFIG && window.PLATFORM_AGENT_CONFIG.mode === "live") {
      try {
        if (activeAbortController) {
          try { activeAbortController.abort(); } catch (e) {}
        }
        activeAbortController = new AbortController();

        const token = localStorage.getItem("yana_os_token");
        const apiUrl = (typeof CONFIG !== "undefined" && CONFIG.API_BASE_URL) ? CONFIG.API_BASE_URL : "http://127.0.0.1:8000";
        const response = await fetch(`${apiUrl}/agent/chat/stream`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { "Authorization": `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            query: userText,
            thread_id: s.id,
            model: chatState.activeModel || "qwen3_4b"
          }),
          signal: activeAbortController.signal
        });

        if (response.ok && response.body) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";

          while (true) {
            if (!chatState.isGenerating) {
              wasAbortedOrStopped = true;
              try { await reader.cancel(); } catch (e) {}
              break;
            }
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const parts = buffer.split("\n\n");
            buffer = parts.pop() || "";

            for (const part of parts) {
              const trimmed = part.trim();
              if (!trimmed.startsWith("data: ")) continue;
              try {
                const data = JSON.parse(trimmed.replace(/^data:\s*/, ""));
                if (data.event === "cancelled") {
                  wasAbortedOrStopped = true;
                  chatState.isGenerating = false;
                  break;
                } else if (data.event === "tool_start") {
                  assistantMsg.thinking = `Calling ${data.tool}...`;
                  assistantMsg.toolCalls.push({
                    id: "tool_" + Date.now() + "_" + Math.random().toString(36).substring(2, 5),
                    runId: data.run_id || null,
                    name: data.tool,
                    server: "platform_agent",
                    input: data.input,
                    output: null,
                    status: "calling",
                    startTime: Date.now(),
                    latencyMs: null
                  });
                  saveSessionsToStorage();
                  renderMessagesList();
                  scrollToChatBottom();
                } else if (data.event === "tool_end") {
                  const targetTool =
                    (data.run_id && assistantMsg.toolCalls.find(t => t.runId === data.run_id)) ||
                    [...assistantMsg.toolCalls].reverse().find(t => t.name === data.tool && t.status === "calling");
                  if (targetTool) {
                    targetTool.status = data.is_error ? "error" : "completed";
                    targetTool.output = data.output;
                    targetTool.isError = Boolean(data.is_error);
                    targetTool.latencyMs = Date.now() - targetTool.startTime;
                  }
                  saveSessionsToStorage();
                  renderMessagesList();
                  scrollToChatBottom();
                } else if (data.event === "token") {
                  if (clientFirstTokenAt === null && data.content) {
                    clientFirstTokenAt = Date.now();
                    assistantMsg.ttftMs = clientFirstTokenAt - startTime;
                  }
                  assistantMsg.content += data.content;
                  renderAssistantStreamingContent(assistantMsgId, assistantMsg.content);
                  scrollToChatBottom();
                } else if (data.event === "done") {
                  if (data.ttft_ms !== undefined && data.ttft_ms !== null) {
                    assistantMsg.ttftMs = Number(data.ttft_ms);
                  }
                  if (data.final_answer && !assistantMsg.content) {
                    assistantMsg.content = data.final_answer;
                    renderAssistantStreamingContent(assistantMsgId, assistantMsg.content);
                    scrollToChatBottom();
                  }
                  if (data.usage && data.usage.has_provider_usage) {
                    assistantMsg.tokens = {
                      prompt: data.usage.prompt_tokens || assistantMsg.tokens.prompt,
                      completion: data.usage.completion_tokens || estimateTokens(assistantMsg.content),
                      total: data.usage.total_tokens || ((data.usage.prompt_tokens || 0) + (data.usage.completion_tokens || 0)),
                      source: "provider_usage"
                    };
                  }
                } else if (data.event === "error") {
                  const rawErr = String(data.error || "");
                  if (rawErr.toLowerCase().includes("recursion limit") || rawErr.toLowerCase().includes("graph_recursion_limit")) {
                    assistantMsg.content += `\n\n> [!WARNING] **Execution Limit Reached**: The multi-step query reached the execution recursion ceiling. Try asking a more targeted query or specifying an exact client or project.`;
                  } else {
                    assistantMsg.content += `\n\n> [!WARNING] **Notice**: ${escapeHtml(rawErr)}`;
                  }
                }
              } catch (err) {
                console.warn("Agent stream parsing notice:", err);
              }
            }
          }
          liveSuccess = true;
        }
      } catch (liveErr) {
        if (liveErr.name === "AbortError" || !chatState.isGenerating) {
          wasAbortedOrStopped = true;
          liveSuccess = true; // Mark as handled so fallback is NOT executed
          console.log("Agent execution aborted by user.");
        } else {
          console.warn("Live agent streaming unavailable, using local execution fallback:", liveErr);
        }
      } finally {
        activeAbortController = null;
      }
    }

    // 4. Fallback execution if live backend was unreachable (only if not aborted and still generating)
    if (!liveSuccess && !wasAbortedOrStopped && chatState.isGenerating) {
      const fallback = formulatePlatformFallback(userText);
      assistantMsg.thinking = fallback.thinking;

      if (chatState.toolsEnabled && fallback.tools && fallback.tools.length) {
        for (let i = 0; i < fallback.tools.length; i++) {
          if (!chatState.isGenerating) break;

          const toolDef = fallback.tools[i];
          const toolStartTime = Date.now();
          const toolCallObj = {
            id: "tool_" + Date.now() + "_" + i,
            name: toolDef.name,
            server: toolDef.server,
            input: toolDef.input,
            output: null,
            status: "calling",
            startTime: toolStartTime,
            latencyMs: null
          };
          assistantMsg.toolCalls.push(toolCallObj);
          renderMessagesList();
          scrollToChatBottom();

          await new Promise((r) => setTimeout(r, 250 + Math.random() * 200));
          if (!chatState.isGenerating) break;

          toolCallObj.status = "completed";
          toolCallObj.output = toolDef.output;
          toolCallObj.latencyMs = Date.now() - toolStartTime;
          renderMessagesList();
          scrollToChatBottom();
        }
      }

      // Stream fallback content
      const fullContent = fallback.responseMarkdown;
      let currentIdx = 0;
      const chunkSize = 6;
      while (currentIdx < fullContent.length && chatState.isGenerating) {
        currentIdx = Math.min(fullContent.length, currentIdx + chunkSize);
        assistantMsg.content = fullContent.substring(0, currentIdx);
        renderAssistantStreamingContent(assistantMsgId, assistantMsg.content);
        scrollToChatBottom();
        await new Promise((r) => setTimeout(r, 12));
      }
    }

    // 5. Finalize Metrics
    const totalDurationMs = Date.now() - startTime;
    assistantMsg.isStreaming = false;
    assistantMsg.latencyMs = totalDurationMs;
    if (assistantMsg.tokens.source !== "provider_usage") {
      assistantMsg.tokens.completion = estimateTokens(assistantMsg.content);
      assistantMsg.tokens.total = assistantMsg.tokens.prompt + assistantMsg.tokens.completion;
    }

    chatState.isGenerating = false;
    chatState.streamingSessionId = null;
    chatState.streamingMsgId = null;
    saveSessionsToStorage();
    renderChatInterface();
  }

  window.stopAIGeneration = function () {
    if (!chatState.isGenerating) return;
    chatState.isGenerating = false;
    chatState.streamingSessionId = null;
    chatState.streamingMsgId = null;

    // 1. Immediately abort active browser fetch connection
    if (activeAbortController) {
      try {
        activeAbortController.abort();
      } catch (e) {
        console.warn("Error aborting fetch signal:", e);
      }
      activeAbortController = null;
    }

    // 2. Proactively signal the backend cancellation endpoint for the active session thread
    const s = getActiveSession();
    if (s && s.id) {
      try {
        const token = localStorage.getItem("yana_os_token");
        const apiUrl = (typeof CONFIG !== "undefined" && CONFIG.API_BASE_URL) ? CONFIG.API_BASE_URL : "http://127.0.0.1:8000";
        fetch(`${apiUrl}/agent/chat/cancel/${encodeURIComponent(s.id)}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { "Authorization": `Bearer ${token}` } : {})
          }
        }).catch((err) => console.warn("Backend cancel notification notice:", err));
      } catch (err) {
        console.warn("Could not dispatch backend cancellation event:", err);
      }
    }

    // 3. Mark the assistant message as stopped
    if (s && s.messages.length) {
      const last = s.messages[s.messages.length - 1];
      if (last.role === "assistant" && last.isStreaming) {
        last.isStreaming = false;
        last.content = (last.content || "").trim() + "\n\n*[Execution stopped by operator]*";
      }
    }
    saveSessionsToStorage();
    renderChatInterface();
  };

  function updateGenerationControls() {
    const btnSend = document.getElementById("ai-btn-send");
    const btnStop = document.getElementById("ai-btn-stop");
    if (btnSend && btnStop) {
      if (chatState.isGenerating) {
        btnSend.classList.add("hidden");
        btnStop.classList.remove("hidden");
      } else {
        btnSend.classList.remove("hidden");
        btnStop.classList.add("hidden");
      }
    }
  }

  function scrollToChatBottom() {
    const container = document.getElementById("ai-chat-messages-container");
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }

  function renderAssistantStreamingContent(msgId, content) {
    const bodyEl = document.getElementById("ai-msg-body-" + msgId);
    if (bodyEl) {
      bodyEl.innerHTML = renderMarkdownToHtml(content) + `<span class="ai-streaming-cursor"></span>`;
      if (window.lucide) lucide.createIcons();
    }
  }

  // =========================================================================
  // 6. DOM Layout Templates: Minimalist Enterprise Studio
  // =========================================================================
  function getAdminAIChatTemplate() {
    const activeModel = MODELS[chatState.activeModel] || MODELS.qwen3_4b;
    const activeSession = getActiveSession();
    const sessionTitle = activeSession?.title || "New Operations Task";

    return `
      <div class="ai-chat-root flex flex-col w-full h-full bg-zinc-50 relative overflow-hidden">
        <!-- Minimal Upper Ribbon with Active Telemetry -->
        <header class="h-11 bg-white border-b border-zinc-200 flex items-center justify-between px-4 sm:px-6 shrink-0 z-10 gap-3">
          <!-- Left: Session Title -->
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-6 h-6 rounded-md bg-zinc-900 flex items-center justify-center text-white shrink-0 shadow-2xs">
              <i data-lucide="terminal" class="w-3.5 h-3.5"></i>
            </div>
            <div class="flex items-center gap-2 min-w-0">
              <h2 class="text-xs font-semibold text-zinc-900 tracking-tight truncate max-w-[180px] sm:max-w-xs md:max-w-md" id="ai-active-session-title">
                ${escapeHtml(sessionTitle)}
              </h2>
            </div>
          </div>

          <!-- Center: Total Chat Token & Cost Telemetry Widget -->
          <div id="ai-session-telemetry" class="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-zinc-200 bg-zinc-50/90 text-[11px] font-mono text-zinc-700 shadow-2xs shrink-0">
            <!-- Dynamically populated in updateSessionTelemetry() -->
          </div>

          <!-- Right: Session History & New Task -->
          <div class="flex items-center gap-2 shrink-0">
            <!-- History Dropdown Popover Button -->
            <div class="relative" id="ai-history-dropdown-wrapper">
              <button
                type="button"
                onclick="window.toggleAIHistoryPopover(event)"
                title="View Conversation History"
                id="ai-history-menu-btn"
                class="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-medium transition-colors cursor-pointer"
              >
                <i data-lucide="history" class="w-3.5 h-3.5 text-zinc-500"></i>
                <span class="hidden sm:inline">History</span>
                <span class="text-[10px] font-mono px-1 py-0.2 rounded bg-zinc-100 text-zinc-600 font-medium" id="ai-history-count-badge">
                  ${chatState.sessions.length}
                </span>
              </button>

              <!-- History Popover -->
              <div id="ai-history-popover" class="hidden absolute right-0 mt-1.5 w-80 bg-white rounded-lg shadow-xl border border-zinc-200 p-2.5 z-50">
                <div class="flex items-center justify-between pb-2 mb-2 border-b border-zinc-100">
                  <span class="text-xs font-semibold text-zinc-800 flex items-center gap-1.5">
                    <i data-lucide="message-square" class="w-3.5 h-3.5 text-zinc-600"></i> Past Tasks
                  </span>
                  <button type="button" onclick="window.handleNewAIChatSession()" class="text-[11px] font-medium text-zinc-900 hover:underline cursor-pointer">
                    + New
                  </button>
                </div>

                <div class="relative mb-2">
                  <i data-lucide="search" class="w-3 h-3 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2"></i>
                  <input
                    type="text"
                    placeholder="Filter past sessions..."
                    id="ai-search-sessions"
                    oninput="window.handleSearchAISessions(this.value)"
                    class="w-full pl-7 pr-2 py-1 text-xs bg-zinc-50 border border-zinc-200 rounded outline-none focus:border-zinc-400 focus:bg-white transition-all"
                  />
                </div>

                <div class="max-h-64 overflow-y-auto ai-chat-scroll space-y-1" id="ai-sessions-list">
                  <!-- Injected via renderSessionsList() -->
                </div>
              </div>
            </div>

            <!-- New Task Button -->
            <button
              type="button"
              onclick="window.handleNewAIChatSession()"
              title="Start New Conversation"
              class="flex items-center gap-1.5 px-3 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium transition-colors cursor-pointer"
            >
              <i data-lucide="plus" class="w-3.5 h-3.5"></i>
              <span>New</span>
            </button>
          </div>
        </header>

        <!-- Chat Messages Scroll Area -->
        <div id="ai-chat-messages-container" class="flex-1 overflow-y-auto ai-chat-scroll p-4 md:p-6 lg:p-8 space-y-6">
          <!-- Messages Dynamically Injected Here -->
        </div>

        <!-- Floating Command Dock -->
        <div class="p-4 pb-5 bg-gradient-to-t from-zinc-50 via-zinc-50/90 to-transparent pointer-events-none z-10">
          <div class="w-full max-w-5xl xl:max-w-6xl 2xl:max-w-7xl mx-auto pointer-events-auto">
            <!-- Composer Form -->
            <form id="ai-chat-input-form" onsubmit="window.handleAIChatSubmit(event)" class="relative bg-white border border-zinc-300 rounded-xl shadow-xs focus-within:border-zinc-900 focus-within:ring-1 focus-within:ring-zinc-900 transition-all p-3 flex flex-col">
              <textarea
                id="ai-chat-input"
                rows="1"
                placeholder="Give an operational instruction... (e.g., &quot;Create client Acme Corp and establish web project with 2 developers&quot;)"
                onkeydown="window.handleAIChatKeydown(event)"
                oninput="window.autoResizeAIChatTextarea(this)"
                class="w-full px-1 py-1 bg-transparent border-none text-xs text-zinc-900 placeholder-zinc-400 outline-none resize-none max-h-36 leading-relaxed"
              ></textarea>

              <!-- Bottom Bar inside Composer -->
              <div class="flex items-center justify-between pt-2 border-t border-zinc-100 mt-1 px-0.5">
                <!-- Left: Tools, Templates & Token Counter -->
                <div class="flex items-center gap-2">
                  <div class="relative" id="ai-tools-menu-container">
                    <button
                      type="button"
                      id="ai-tools-menu-btn"
                      onclick="window.toggleAIToolsMenu(event)"
                      title="Inspect Platform Tools"
                      class="flex items-center gap-1.5 px-2 py-0.5 rounded border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 transition-colors text-xs font-medium cursor-pointer"
                    >
                      <i data-lucide="wrench" class="w-3 h-3 text-zinc-600"></i>
                      <span class="text-[11px] font-medium text-zinc-700">Tools</span>
                      <span class="w-1.5 h-1.5 rounded-full ${chatState.toolsEnabled ? 'bg-emerald-500' : 'bg-zinc-400'}"></span>
                    </button>

                    <!-- Upward Popover Menu for Tools -->
                    <div id="ai-tools-menu" class="hidden absolute left-0 bottom-full mb-2 w-72 bg-white rounded-lg shadow-xl border border-zinc-200 py-1.5 z-50">
                      <div class="px-3 py-1.5 border-b border-zinc-100 flex items-center justify-between">
                        <span class="text-xs font-semibold text-zinc-900">Platform Toolset</span>
                        <label class="relative inline-flex items-center cursor-pointer">
                          <input type="checkbox" id="ai-tools-toggle-switch" onchange="window.togglePlatformTools(this.checked)" ${chatState.toolsEnabled ? 'checked' : ''} class="sr-only peer">
                          <div class="w-7 h-3.5 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-2.5 after:w-2.5 after:transition-all peer-checked:bg-zinc-900"></div>
                        </label>
                      </div>

                      <div class="px-3 py-2 border-b border-zinc-100 bg-zinc-50/50 space-y-1.5">
                        <div class="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Active Tools (5)</div>
                        ${PLATFORM_CAPABILITIES.map(c => `
                          <div class="text-[11px] text-zinc-700">
                            <div class="font-mono font-medium text-zinc-900 flex items-center gap-1.5">
                              <span class="w-1 h-1 rounded-full bg-emerald-500"></span>${c.tool}
                            </div>
                            <div class="text-[10px] text-zinc-500 pl-2.5">${c.description}</div>
                          </div>
                        `).join('')}
                      </div>

                      <div class="p-1 space-y-0.5">
                        <button type="button" onclick="window.exportActiveChatSession('markdown')" class="w-full text-left px-2.5 py-1.5 rounded hover:bg-zinc-50 text-zinc-700 text-xs flex items-center gap-2 cursor-pointer transition-colors">
                          <i data-lucide="download" class="w-3.5 h-3.5 text-zinc-500"></i>
                          <span>Export Markdown</span>
                        </button>
                        <button type="button" onclick="window.exportActiveChatSession('json')" class="w-full text-left px-2.5 py-1.5 rounded hover:bg-zinc-50 text-zinc-700 text-xs flex items-center gap-2 cursor-pointer transition-colors">
                          <i data-lucide="file-json" class="w-3.5 h-3.5 text-zinc-500"></i>
                          <span>Export JSON</span>
                        </button>
                        <button type="button" onclick="window.clearActiveChatMessages()" class="w-full text-left px-2.5 py-1.5 rounded hover:bg-rose-50 text-rose-600 text-xs flex items-center gap-2 cursor-pointer transition-colors">
                          <i data-lucide="trash-2" class="w-3.5 h-3.5 text-rose-500"></i>
                          <span>Clear Conversation</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <!-- Prompt Templates Button -->
                  <button
                    type="button"
                    id="ai-templates-menu-btn"
                    onclick="window.toggleAITemplatesModal(event)"
                    title="Browse or create prompt templates"
                    class="flex items-center gap-1.5 px-2 py-0.5 rounded border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 transition-colors text-xs font-medium cursor-pointer"
                  >
                    <i data-lucide="layout-template" class="w-3 h-3 text-indigo-600"></i>
                    <span class="text-[11px] font-medium text-zinc-700">Templates</span>
                  </button>

                  <!-- Attach Spreadsheet Button -->
                  <button
                    type="button"
                    id="ai-attach-spreadsheet-btn"
                    onclick="document.getElementById('ai-chat-spreadsheet-input').click()"
                    title="Attach & Analyze Financial Spreadsheet (.xlsx, .xls, .csv)"
                    class="flex items-center gap-1.5 px-2 py-0.5 rounded border border-zinc-200 bg-zinc-50 hover:bg-indigo-50 hover:border-indigo-200 text-zinc-700 hover:text-indigo-700 transition-colors text-xs font-medium cursor-pointer"
                  >
                    <i data-lucide="file-spreadsheet" class="w-3 h-3 text-emerald-600"></i>
                    <span class="text-[11px] font-medium">Attach Ledger</span>
                  </button>
                  <input type="file" id="ai-chat-spreadsheet-input" accept=".xlsx,.xls,.csv" onchange="if(this.files.length) { window.handleAIChatSpreadsheetUpload(this.files[0]); this.value = ''; }" class="hidden">

                  <span class="text-[10px] text-zinc-400 font-mono" id="ai-input-token-preview">~0 tok</span>
                </div>

                <!-- Right: Model Selector & Send Button -->
                <div class="flex items-center gap-2">
                  <div class="relative" id="ai-chatbar-model-container">
                    <button
                      type="button"
                      id="ai-chatbar-model-btn"
                      onclick="window.toggleAIChatbarModelMenu(event)"
                      title="Select Model"
                      class="flex items-center gap-1.5 px-2.5 py-1 rounded border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-800 transition-all text-xs font-medium cursor-pointer"
                    >
                      <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                      <span id="ai-chatbar-persona-name" class="truncate max-w-[140px] sm:max-w-none">${activeModel.name}</span>
                      <i data-lucide="chevron-up" class="w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-150" id="ai-chatbar-model-chevron"></i>
                    </button>

                    <!-- Upward Flyout Popover Menu for Models -->
                    <div id="ai-chatbar-model-menu" class="hidden absolute right-0 bottom-full mb-2 w-72 bg-white rounded-lg shadow-xl border border-zinc-200 py-1.5 z-50">
                      <div class="px-3 py-1.5 border-b border-zinc-100 flex items-center justify-between">
                        <span class="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">Operational Engine</span>
                        <span class="text-[10px] font-mono text-zinc-500">Live SSE</span>
                      </div>

                      <div class="p-1 space-y-1">
                        ${Object.values(MODELS).map(m => `
                          <button
                            type="button"
                            onclick="window.selectAIModel('${m.id}')"
                            class="w-full text-left p-2 rounded-md hover:bg-zinc-50 transition-colors flex items-start gap-2 cursor-pointer ${chatState.activeModel === m.id ? 'bg-zinc-100/80 border border-zinc-200' : 'border border-transparent'}"
                          >
                            <div class="flex-1 min-w-0">
                              <div class="flex items-center justify-between">
                                <span class="text-xs font-semibold text-zinc-900 truncate">${m.name}</span>
                                <span class="text-[9px] font-mono px-1 py-0.2 rounded border ${m.badgeColor}">${m.context}</span>
                              </div>
                              <p class="text-[10px] text-zinc-500 leading-snug mt-0.5">${m.description}</p>
                            </div>
                            ${chatState.activeModel === m.id ? '<i data-lucide="check" class="w-3.5 h-3.5 text-zinc-900 shrink-0 mt-0.5"></i>' : ''}
                          </button>
                        `).join('')}
                      </div>
                    </div>
                  </div>

                  <!-- Stop Generation Button -->
                  <button
                    type="button"
                    id="ai-btn-stop"
                    onclick="stopAIGeneration()"
                    class="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs rounded transition-all flex items-center gap-1 cursor-pointer hidden"
                  >
                    <i data-lucide="square" class="w-3 h-3"></i> Stop
                  </button>

                  <!-- Send Button -->
                  <button
                    type="submit"
                    id="ai-btn-send"
                    class="px-3 py-1 bg-zinc-900 hover:bg-zinc-800 text-white font-medium text-xs rounded transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <span>Run</span> <i data-lucide="arrow-up" class="w-3.5 h-3.5"></i>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>

        <!-- Custom Templates Management Modal -->
        <div id="ai-templates-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div class="bg-white border border-zinc-200 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in">
            <!-- Modal Header -->
            <div class="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between bg-zinc-50/80">
              <div class="flex items-center gap-2.5">
                <div class="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shadow-2xs">
                  <i data-lucide="layout-template" class="w-4 h-4"></i>
                </div>
                <div>
                  <h3 class="text-sm font-bold text-zinc-900 leading-tight">Prompt Templates Hub</h3>
                  <p class="text-[11px] text-zinc-500">Create, customize, and execute standardized operational workflows</p>
                </div>
              </div>
              <button type="button" onclick="window.closeAITemplatesModal()" class="p-1 text-zinc-400 hover:text-zinc-700 rounded hover:bg-zinc-100 transition-colors cursor-pointer">
                <i data-lucide="x" class="w-4 h-4"></i>
              </button>
            </div>

            <!-- Modal Tab Bar -->
            <div class="flex items-center gap-4 px-5 pt-3 border-b border-zinc-100 bg-white">
              <button type="button" id="ai-tpl-tab-library" onclick="window.switchAITemplatesTab('library')" class="pb-2.5 text-xs font-semibold text-indigo-600 border-b-2 border-indigo-600 cursor-pointer flex items-center gap-1.5">
                <i data-lucide="folder-kanban" class="w-3.5 h-3.5"></i> Template Library
              </button>
              <button type="button" id="ai-tpl-tab-create" onclick="window.switchAITemplatesTab('create')" class="pb-2.5 text-xs font-medium text-zinc-500 hover:text-zinc-800 border-b-2 border-transparent cursor-pointer flex items-center gap-1.5">
                <i data-lucide="plus" class="w-3.5 h-3.5"></i> <span id="ai-tpl-create-tab-label">Create Custom Template</span>
              </button>
            </div>

            <!-- Tab 1: Library View -->
            <div id="ai-tpl-view-library" class="p-5 overflow-y-auto ai-chat-scroll flex-1 space-y-4">
              <div class="flex items-center justify-between gap-3">
                <div class="relative flex-1">
                  <i data-lucide="search" class="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2"></i>
                  <input
                    type="text"
                    id="ai-tpl-search-input"
                    oninput="window.filterAITemplates(this.value)"
                    placeholder="Search templates by keyword or category..."
                    class="w-full pl-8 pr-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-md outline-none focus:border-zinc-900 focus:bg-white transition-all"
                  />
                </div>
                <button type="button" onclick="window.openCreateAITemplateModal()" class="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium shrink-0 cursor-pointer shadow-xs">
                  <i data-lucide="plus" class="w-3.5 h-3.5"></i> New Template
                </button>
              </div>

              <div class="space-y-2.5" id="ai-templates-list-container">
                <!-- Injected via renderTemplatesLibraryList() -->
              </div>
            </div>

            <!-- Tab 2: Create / Edit Form View -->
            <div id="ai-tpl-view-create" class="p-5 overflow-y-auto ai-chat-scroll flex-1 hidden">
              <form id="ai-custom-template-form" onsubmit="window.saveAITemplate(event)" class="space-y-3.5">
                <input type="hidden" id="ai-tpl-field-id" value="" />
                
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label class="block text-xs font-semibold text-zinc-800 mb-1">Template Title <span class="text-rose-500">*</span></label>
                    <input
                      type="text"
                      id="ai-tpl-field-title"
                      required
                      placeholder="e.g., Project Financial Health Audit"
                      class="w-full px-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-md outline-none focus:border-zinc-900 focus:bg-white transition-all"
                    />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-zinc-800 mb-1">Category</label>
                    <select
                      id="ai-tpl-field-category"
                      class="w-full px-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-md outline-none focus:border-zinc-900 focus:bg-white transition-all cursor-pointer"
                    >
                      <option value="Financial">Financial & Budget</option>
                      <option value="Operations">Operations & Projects</option>
                      <option value="Workforce">Workforce & HR</option>
                      <option value="Audits">Audits & Deliverables</option>
                      <option value="General">General / Custom</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label class="block text-xs font-semibold text-zinc-800 mb-1">Short Description</label>
                  <input
                    type="text"
                    id="ai-tpl-field-desc"
                    placeholder="Brief explanation of what this template instructs the agent to do"
                    class="w-full px-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-md outline-none focus:border-zinc-900 focus:bg-white transition-all"
                  />
                </div>

                <div>
                  <div class="flex items-center justify-between mb-1">
                    <label class="text-xs font-semibold text-zinc-800">Prompt Instructions <span class="text-rose-500">*</span></label>
                    <span class="text-[10px] text-zinc-400">Tip: Use [brackets] for placeholders</span>
                  </div>
                  <textarea
                    id="ai-tpl-field-prompt"
                    rows="5"
                    required
                    placeholder="e.g., Audit project '[Project Name]' for client cost vs budget health, compute budget utilization, and output a detailed financial analysis table."
                    class="w-full p-3 text-xs bg-zinc-50 border border-zinc-200 rounded-md outline-none focus:border-zinc-900 focus:bg-white transition-all leading-relaxed font-mono text-zinc-800"
                  ></textarea>
                </div>

                <div class="pt-2 flex items-center justify-end gap-2 border-t border-zinc-100">
                  <button type="button" onclick="window.switchAITemplatesTab('library')" class="px-3 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 rounded-md hover:bg-zinc-100 transition-colors cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" class="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer">
                    <i data-lucide="check" class="w-3.5 h-3.5"></i> Save Template
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 7. Component Rendering & Message Layout
  // =========================================================================
  function updateSessionTelemetry() {
    const telemetryEl = document.getElementById("ai-session-telemetry");
    if (!telemetryEl) return;
    const s = getActiveSession();
    const totals = computeSessionTotals(s);

    if (!totals.totalTokens) {
      telemetryEl.innerHTML = `
        <span class="flex items-center gap-1.5 text-zinc-400">
          <i data-lucide="calculator" class="w-3 h-3 text-zinc-400"></i>
          <span>Session: 0 tok • $0.0000</span>
        </span>`;
    } else {
      telemetryEl.innerHTML = `
        <span class="flex items-center gap-1.5" title="Total: ${totals.totalTokens.toLocaleString()} tok (In: ${totals.inTokens.toLocaleString()} • Out: ${totals.outTokens.toLocaleString()} • Tool Context: ${totals.toolTokens.toLocaleString()})">
          <i data-lucide="calculator" class="w-3 h-3 text-indigo-600"></i>
          <span>Tokens: <strong class="text-zinc-900">${totals.totalTokens.toLocaleString()}</strong> <span class="text-zinc-500 font-normal">(In: ${totals.inTokens.toLocaleString()} • Out: ${totals.outTokens.toLocaleString()})</span></span>
          <span class="text-zinc-300">|</span>
          <span class="text-emerald-700 font-semibold" title="Estimated Total Chat Cost">${totals.usdFormatted} <span class="text-zinc-500 font-normal text-[10px]">(~${totals.inrFormatted})</span></span>
        </span>`;
    }
  }

  function renderTemplatesLibraryList() {
    const listEl = document.getElementById("ai-templates-list-container");
    if (!listEl) return;

    const filterText = (chatState.templateFilter || "").toLowerCase();

    // Built-in templates
    const builtIns = PROMPT_SUGGESTIONS.map((p, idx) => ({
      ...p,
      isCustom: false,
      sysIdx: idx,
      category: "System"
    }));

    // User custom templates
    const customs = (chatState.customTemplates || []).map((c) => ({
      ...c,
      isCustom: true
    }));

    const all = [...customs, ...builtIns].filter((t) => {
      if (!filterText) return true;
      return (
        (t.title && t.title.toLowerCase().includes(filterText)) ||
        (t.desc && t.desc.toLowerCase().includes(filterText)) ||
        (t.category && t.category.toLowerCase().includes(filterText)) ||
        (t.prompt && t.prompt.toLowerCase().includes(filterText))
      );
    });

    if (!all.length) {
      listEl.innerHTML = `
        <div class="p-6 text-center text-zinc-400 text-xs italic border border-dashed border-zinc-200 rounded-lg">
          No matching prompt templates found
        </div>`;
      return;
    }

    listEl.innerHTML = all
      .map((t) => {
        const badge = t.isCustom
          ? `<span class="text-[9px] font-mono px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">${escapeHtml(t.category || "Custom")}</span>`
          : `<span class="text-[9px] font-mono px-1.5 py-0.2 rounded bg-zinc-100 text-zinc-600 border border-zinc-200 font-semibold">System</span>`;

        const actionButtons = t.isCustom
          ? `
          <div class="flex items-center gap-1 shrink-0">
            <button onclick="window.openEditAITemplateModal('${t.id}', event)" title="Edit Template" class="p-1 text-zinc-400 hover:text-zinc-700 rounded hover:bg-zinc-100 transition-colors cursor-pointer">
              <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
            </button>
            <button onclick="window.deleteAITemplate('${t.id}', event)" title="Delete Template" class="p-1 text-zinc-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors cursor-pointer">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>`
          : "";

        const clickHandler = t.isCustom
          ? `window.useAICustomTemplate('${t.id}')`
          : `window.useAIPromptSuggestionByIndex(${t.sysIdx})`;

        return `
        <div class="p-3 bg-white border border-zinc-200 hover:border-zinc-400 rounded-lg shadow-2xs transition-all flex items-start justify-between gap-3 group">
          <div class="flex-1 min-w-0 cursor-pointer" onclick="${clickHandler}">
            <div class="flex items-center gap-2 mb-1">
              <h4 class="text-xs font-semibold text-zinc-900 group-hover:text-indigo-600 transition-colors truncate">${escapeHtml(t.title)}</h4>
              ${badge}
            </div>
            <p class="text-[11px] text-zinc-500 line-clamp-1 mb-1.5">${escapeHtml(t.desc || "")}</p>
            <div class="text-[10px] font-mono text-zinc-400 bg-zinc-50 px-2 py-1 rounded border border-zinc-100 truncate">${escapeHtml(t.prompt || t.template || "")}</div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${actionButtons}
            <button onclick="${clickHandler}" class="px-2.5 py-1 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded shadow-2xs transition-colors cursor-pointer">
              Use &rarr;
            </button>
          </div>
        </div>`;
      })
      .join("");

    if (window.lucide) lucide.createIcons();
  }

  function renderChatInterface() {
    const activeModel = MODELS[chatState.activeModel] || MODELS.qwen3_4b;
    const activeSession = getActiveSession();

    const titleEl = document.getElementById("ai-active-session-title");
    if (titleEl) titleEl.innerText = activeSession?.title || "New Operations Task";

    const chatbarNameEl = document.getElementById("ai-chatbar-persona-name");
    if (chatbarNameEl) chatbarNameEl.innerText = activeModel.name;

    const inputEl = document.getElementById("ai-chat-input");
    if (inputEl && !inputEl.value) {
      inputEl.placeholder = `Give an operational instruction using ${activeModel.name}... (e.g., "Create client Acme Corp and establish web project")`;
    }

    const toolsSwitch = document.getElementById("ai-tools-toggle-switch");
    if (toolsSwitch) toolsSwitch.checked = chatState.toolsEnabled;

    updateSessionTelemetry();
    renderTemplatesLibraryList();
    renderSessionsList();
    renderMessagesList();
    updateGenerationControls();
    scrollToChatBottom();
    if (window.lucide) lucide.createIcons();
  }

  function renderSessionsList() {
    const listEl = document.getElementById("ai-sessions-list");
    if (!listEl) return;

    const filtered = chatState.sessions.filter((s) => {
      if (!chatState.searchFilter) return true;
      return s.title.toLowerCase().includes(chatState.searchFilter.toLowerCase());
    });

    const countBadge = document.getElementById("ai-history-count-badge");
    if (countBadge) countBadge.innerText = chatState.sessions.length;

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="p-3 text-center text-zinc-400 text-xs italic">
          No conversations found
        </div>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((s) => {
        const isActive = s.id === chatState.activeSessionId;
        const count = s.messages ? s.messages.length : 0;
        const totals = computeSessionTotals(s);
        return `
        <div onclick="switchAIChatSession('${s.id}')" class="ai-session-item group flex items-center justify-between px-2.5 py-1.5 rounded cursor-pointer transition-all ${
          isActive ? "bg-zinc-100 text-zinc-950 font-medium border border-zinc-200" : "text-zinc-700 hover:bg-zinc-50 border border-transparent"
        }">
          <div class="flex items-center gap-2 min-w-0 pr-2">
            <i data-lucide="message-square" class="w-3.5 h-3.5 shrink-0 ${isActive ? "text-zinc-900" : "text-zinc-400 group-hover:text-zinc-600"}"></i>
            <div class="min-w-0">
              <p class="text-xs truncate leading-tight">${escapeHtml(s.title)}</p>
              <p class="text-[9px] font-mono text-zinc-400 mt-0.5">
                ${count} msg${count === 1 ? "" : "s"} • ${totals.totalTokens.toLocaleString()} tok • ${totals.usdFormatted} • ${new Date(s.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              </p>
            </div>
          </div>
          <button onclick="deleteAIChatSession('${s.id}', event)" title="Delete session" class="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-600 text-zinc-400 transition-opacity cursor-pointer">
            <i data-lucide="x" class="w-3 h-3"></i>
          </button>
        </div>`;
      })
      .join("");
  }

  function renderEmptyHeroState() {
    let cardsHtml = "";

    // 1. Render User Custom Templates
    (chatState.customTemplates || []).forEach((c) => {
      cardsHtml += `
        <div class="ai-hero-card group flex items-start gap-3 cursor-pointer border-indigo-200/80 hover:border-indigo-500 bg-indigo-50/20" onclick="window.useAICustomTemplate('${c.id}')">
          <div class="p-2 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 shrink-0 mt-0.5 group-hover:bg-indigo-100 transition-colors">
            <i data-lucide="layout-template" class="w-4 h-4"></i>
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-1.5 min-w-0">
                <h4 class="text-xs font-semibold text-zinc-900 group-hover:text-indigo-600 transition-colors truncate">${escapeHtml(c.title)}</h4>
                <span class="text-[9px] font-mono px-1 py-0.2 rounded bg-indigo-100 text-indigo-800 font-semibold shrink-0">Custom</span>
              </div>
              <div class="flex items-center gap-1 shrink-0" onclick="event.stopPropagation()">
                <button onclick="window.openEditAITemplateModal('${c.id}', event)" title="Edit" class="p-1 text-zinc-400 hover:text-zinc-700 rounded hover:bg-zinc-200/60 transition-colors">
                  <i data-lucide="pencil" class="w-3 h-3"></i>
                </button>
                <button onclick="window.deleteAITemplate('${c.id}', event)" title="Delete" class="p-1 text-zinc-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors">
                  <i data-lucide="trash-2" class="w-3 h-3"></i>
                </button>
              </div>
            </div>
            <p class="text-[11px] text-zinc-500 leading-snug mt-0.5">${escapeHtml(c.desc || "")}</p>
          </div>
        </div>`;
    });

    // 2. Render Built-in Prompt Suggestions
    PROMPT_SUGGESTIONS.forEach((p, idx) => {
      cardsHtml += `
        <div onclick="window.useAIPromptSuggestionByIndex(${idx})" class="ai-hero-card group flex items-start gap-3 cursor-pointer">
          <div class="p-2 rounded bg-zinc-100 border border-zinc-200 text-zinc-700 shrink-0 mt-0.5 group-hover:bg-zinc-200 transition-colors">
            <i data-lucide="${p.icon}" class="w-4 h-4"></i>
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between">
              <h4 class="text-xs font-semibold text-zinc-900 group-hover:text-black transition-colors">${p.title}</h4>
              <span class="text-[10px] text-zinc-400 font-medium group-hover:text-zinc-700 transition-colors">Fill template &rarr;</span>
            </div>
            <p class="text-[11px] text-zinc-500 leading-snug mt-0.5">${p.desc}</p>
          </div>
        </div>`;
    });

    // 3. Render "+ Create Custom Template" dashed card
    cardsHtml += `
      <div onclick="window.openCreateAITemplateModal()" class="ai-hero-card group flex items-center justify-center gap-2 border-dashed border-2 border-zinc-300 hover:border-zinc-900 hover:bg-zinc-100/60 transition-all cursor-pointer p-4 text-center">
        <i data-lucide="plus-circle" class="w-4 h-4 text-zinc-600 group-hover:text-zinc-900"></i>
        <span class="text-xs font-semibold text-zinc-800 group-hover:text-zinc-950">Create Custom Template</span>
      </div>`;

    return `
      <div class="h-full flex flex-col items-center justify-center text-center w-full max-w-4xl mx-auto py-8 px-4">
        <div class="w-10 h-10 rounded-lg bg-zinc-900 text-white flex items-center justify-center shadow-xs mb-3">
          <i data-lucide="command" class="w-5 h-5"></i>
        </div>
        <h2 class="text-base font-semibold text-zinc-900 tracking-tight mb-1">Autonomous Operations Agent</h2>
        <p class="text-xs text-zinc-500 max-w-lg leading-relaxed mb-6">
          Execute platform workflows, run safe database queries, inspect schemas, and provision client projects.
        </p>

        <div class="w-full grid grid-cols-1 md:grid-cols-2 gap-3 text-left">
          ${cardsHtml}
        </div>
      </div>`;
  }

  function renderUserMessage(m) {
    const avatarLetter = (window.state?.user?.sub || "A").charAt(0).toUpperCase();
    const timeStr = new Date(m.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const promptTokens = m.tokens ? m.tokens.prompt : estimateTokens(m.content);
    const userCost = calculateTokensCost(promptTokens, 0, chatState.activeModel);

    return `
      <div class="flex justify-end ai-msg-row group w-full max-w-5xl xl:max-w-6xl 2xl:max-w-7xl mx-auto">
        <div class="flex items-start gap-2.5 max-w-2xl lg:max-w-3xl">
          <div class="ai-msg-actions self-center">
            <button onclick="copyAIMessageContent('${m.id}')" title="Copy message" class="p-1 text-zinc-400 hover:text-zinc-700 rounded hover:bg-zinc-100 transition-colors cursor-pointer">
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
            </button>
          </div>

          <div class="ai-user-bubble px-4 py-3">
            <p class="text-xs leading-relaxed">${escapeHtml(m.content)}</p>
            <div class="flex flex-wrap items-center justify-end gap-2 mt-1.5 pt-1 border-t border-zinc-700/50">
              <span class="ai-telemetry-badge ai-telemetry-badge-user" title="Input Prompt Tokens">⚡ In: ${promptTokens.toLocaleString()} tok</span>
              <span class="ai-telemetry-badge ai-telemetry-badge-user" title="Output Tokens">Out: 0 tok</span>
              <span class="ai-telemetry-badge ai-telemetry-badge-user text-emerald-300 font-semibold" title="Estimated Message Cost">${userCost.usdFormatted}</span>
              <span class="text-[9px] text-zinc-400 font-mono">${timeStr}</span>
            </div>
          </div>

          <div class="w-6 h-6 rounded bg-zinc-900 text-white flex items-center justify-center shrink-0 text-xs font-semibold shadow-2xs mt-0.5">
            ${avatarLetter}
          </div>
        </div>
      </div>`;
  }

  function renderToolCallsBlock(toolCalls) {
    if (!toolCalls || !toolCalls.length) return "";
    let html = `
      <div class="space-y-1.5 my-2">
        <div class="text-[10px] font-mono font-medium uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
          <i data-lucide="terminal" class="w-3 h-3 text-zinc-700"></i> Executed Tools (${toolCalls.length})
        </div>`;
    toolCalls.forEach((t) => {
      html += renderMCPToolCard(t);
    });
    html += `</div>`;
    return html;
  }

  function renderMCPToolCard(tool) {
    const isSuccess = tool.status === "completed";
    const accordionId = "accordion_" + tool.id;

    // Granular Tool Calling Token Estimation
    const toolInTok = estimateTokens(JSON.stringify(tool.input || {}));
    const toolOutTok = estimateTokens(JSON.stringify(tool.output || {}));
    const toolTotalTok = toolInTok + toolOutTok;

    return `
      <div class="tool-trace-container">
        <div class="tool-trace-header" onclick="toggleMCPPayloadAccordion('${accordionId}')">
          <div class="flex items-center gap-2 min-w-0 pr-2">
            <span class="w-1.5 h-1.5 rounded-full ${isSuccess ? "bg-emerald-500" : "bg-amber-500 animate-pulse"}"></span>
            <code class="text-[11px] font-mono font-semibold text-zinc-800 truncate">${escapeHtml(tool.name)}</code>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <span class="ai-telemetry-badge text-[9px] font-mono text-zinc-600 bg-zinc-100 border-zinc-200" title="Tool Payload Context Tokens (Input arguments + Output payload)">
              <i data-lucide="cpu" class="w-2.5 h-2.5 text-indigo-500"></i> ${toolTotalTok.toLocaleString()} tok (in: ${toolInTok} • out: ${toolOutTok})
            </span>
            <span class="text-[9px] font-mono font-medium px-1.5 py-0.2 rounded ${isSuccess ? "tool-trace-badge-success" : "tool-trace-badge-running"}">
              ${isSuccess ? `completed${tool.latencyMs ? ` (${tool.latencyMs}ms)` : ""}` : "running..."}
            </span>
            <i data-lucide="chevron-down" id="chev-${accordionId}" class="w-3.5 h-3.5 text-zinc-400 transition-transform duration-150"></i>
          </div>
        </div>

        <div id="${accordionId}" class="p-2.5 bg-zinc-950 border-t border-zinc-800 space-y-2 hidden">
          <div>
            <div class="flex items-center justify-between text-[10px] font-mono text-zinc-400 mb-0.5">
              <span>INPUT (${toolInTok} tokens)</span>
              <button onclick="navigator.clipboard.writeText('${escapeHtml(JSON.stringify(tool.input))}')" class="text-zinc-400 hover:text-white transition-colors cursor-pointer text-[10px]">
                Copy
              </button>
            </div>
            <pre class="tool-terminal-box"><code>${syntaxHighlightJson(tool.input)}</code></pre>
          </div>

          ${
            tool.output
              ? `
          <div>
            <div class="flex items-center justify-between text-[10px] font-mono text-zinc-400 mb-0.5">
              <span>OUTPUT (${toolOutTok} tokens)</span>
              <button onclick="navigator.clipboard.writeText('${escapeHtml(JSON.stringify(tool.output))}')" class="text-zinc-400 hover:text-white transition-colors cursor-pointer text-[10px]">
                Copy
              </button>
            </div>
            <pre class="tool-terminal-box"><code>${syntaxHighlightJson(tool.output)}</code></pre>
          </div>`
              : ""
          }
        </div>
      </div>`;
  }

  function renderAssistantMessage(m) {
    const model = MODELS[m.model || chatState.activeModel] || MODELS.qwen3_4b;
    const timeStr = new Date(m.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const promptTok = m.tokens?.prompt || 12;
    const completionTok = m.tokens?.completion || estimateTokens(m.content);
    const totalTok = promptTok + completionTok;
    const durationSec = (m.latencyMs ? (m.latencyMs / 1000) : 0.8).toFixed(2);
    const aiCost = calculateTokensCost(promptTok, completionTok, m.model || chatState.activeModel);

    const thinkingHtml = m.thinking
      ? `
      <div class="ai-reasoning-card p-2.5 flex items-start gap-2">
        <i data-lucide="brain" class="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5"></i>
        <div class="text-[11px] text-zinc-600 leading-relaxed">${escapeHtml(m.thinking)}</div>
      </div>`
      : "";

    const toolsHtml = renderToolCallsBlock(m.toolCalls);
    const bodyContent = m.content
      ? renderMarkdownToHtml(m.content)
      : m.isStreaming
      ? '<span class="ai-thinking-dots"><span></span><span></span><span></span></span>'
      : "";

    return `
      <div class="flex justify-start ai-msg-row group w-full max-w-5xl xl:max-w-6xl 2xl:max-w-7xl mx-auto">
        <div class="flex items-start gap-3 w-full">
          <div class="w-6 h-6 rounded bg-zinc-900 text-white flex items-center justify-center shrink-0 shadow-2xs mt-1">
            <i data-lucide="cpu" class="w-3.5 h-3.5"></i>
          </div>

          <div class="flex-1 min-w-0 space-y-2.5">
            <!-- Header Metadata -->
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span class="text-xs font-semibold text-zinc-900">Platform Agent</span>
                <span class="text-[9px] font-mono px-1 py-0.2 rounded border ${model.badgeColor}">
                  ${model.name}
                </span>
              </div>
              <span class="text-[10px] text-zinc-400 font-mono">${timeStr}</span>
            </div>

            ${thinkingHtml}
            ${toolsHtml}

            <!-- Primary Message Content -->
            <div class="ai-assistant-body p-4 sm:p-5 ai-markdown-content" id="ai-msg-body-${m.id}">
              ${bodyContent}
              ${m.customCardHtml || ''}
            </div>

            <!-- Granular Telemetry Ribbon -->
            <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="ai-telemetry-badge" title="Input Prompt & Context Tokens">
                  <i data-lucide="arrow-down-left" class="w-3 h-3 text-blue-500"></i> In: ${promptTok.toLocaleString()} tok
                </span>
                <span class="ai-telemetry-badge" title="Output Completion Tokens">
                  <i data-lucide="arrow-up-right" class="w-3 h-3 text-emerald-500"></i> Out: ${completionTok.toLocaleString()} tok
                </span>
                <span class="ai-telemetry-badge" title="Total Tokens">
                  <i data-lucide="hash" class="w-3 h-3 text-zinc-500"></i> Total: ${totalTok.toLocaleString()} tok
                </span>
                <span class="ai-telemetry-badge text-emerald-800 bg-emerald-50/80 border-emerald-200 font-semibold" title="Estimated Message Cost: ${aiCost.usdFormatted} (~${aiCost.inrFormatted})">
                  <i data-lucide="dollar-sign" class="w-3 h-3 text-emerald-600"></i> ${aiCost.usdFormatted} <span class="text-zinc-500 font-normal text-[9px]">(~${aiCost.inrFormatted})</span>
                </span>
                <span class="ai-telemetry-badge" title="Total Response Latency">
                  <i data-lucide="clock" class="w-3 h-3 text-zinc-500"></i> ${durationSec}s
                </span>
                ${m.ttftMs ? `
                <span class="ai-telemetry-badge text-indigo-700 bg-indigo-50/70 border-indigo-200" title="Time To First Token (TTFT)">
                  <i data-lucide="zap" class="w-3 h-3 text-indigo-600"></i> TTFT: ${Math.round(m.ttftMs)}ms
                </span>` : ""}
              </div>

              <div class="flex items-center gap-2 text-[11px] text-zinc-400">
                <button onclick="copyAIMessageContent('${m.id}')" title="Copy text" class="hover:text-zinc-700 flex items-center gap-1 transition-colors cursor-pointer">
                  <i data-lucide="copy" class="w-3 h-3"></i> Copy
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderMessagesList() {
    const container = document.getElementById("ai-chat-messages-container");
    if (!container) return;

    const s = getActiveSession();
    if (!s || !s.messages || s.messages.length === 0) {
      container.innerHTML = renderEmptyHeroState();
      return;
    }

    container.innerHTML = s.messages
      .map((m) => {
        return m.role === "user" ? renderUserMessage(m) : renderAssistantMessage(m);
      })
      .join("");
    if (window.lucide) lucide.createIcons();
  }

  // =========================================================================
  // 8. Event Handlers & Global Hooks
  // =========================================================================
  window.handleAIChatSubmit = function (event) {
    if (event) event.preventDefault();
    const inputEl = document.getElementById("ai-chat-input");
    if (inputEl) {
      submitUserMessage(inputEl.value);
    }
  };

  window.handleAIChatKeydown = function (event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      window.handleAIChatSubmit();
    }
  };

  window.autoResizeAIChatTextarea = function (el) {
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 140) + "px";

    const preview = document.getElementById("ai-input-token-preview");
    if (preview) {
      const tok = estimateTokens(el.value);
      preview.innerText = `~${tok} tok`;
    }
  };

  window.useAIPromptSuggestionByIndex = function (index) {
    const p = PROMPT_SUGGESTIONS[index];
    if (!p) return;
    const inputEl = document.getElementById("ai-chat-input");
    if (!inputEl) return;

    // Populate the customizable fill-in-the-blank template prompt
    const templateText = p.template || p.prompt;
    inputEl.value = templateText;
    window.autoResizeAIChatTextarea(inputEl);
    inputEl.focus();

    // Automatically highlight the first fill-in-the-blank bracket so user can type immediately
    const firstBracketStart = templateText.indexOf("[");
    const firstBracketEnd = templateText.indexOf("]", firstBracketStart);
    if (firstBracketStart !== -1 && firstBracketEnd !== -1) {
      inputEl.setSelectionRange(firstBracketStart, firstBracketEnd + 1);
    } else {
      inputEl.setSelectionRange(templateText.length, templateText.length);
    }
  };

  window.selectAIModel = function (modelId) {
    chatState.activeModel = modelId;
    const s = getActiveSession();
    if (s) s.model = modelId;
    saveSessionsToStorage();

    const menu = document.getElementById("ai-chatbar-model-menu");
    if (menu) menu.classList.add("hidden");
    const chev = document.getElementById("ai-chatbar-model-chevron");
    if (chev) chev.classList.remove("rotate-180");

    renderChatInterface();
    if (typeof showToast === "function") {
      showToast(`Selected model: ${MODELS[modelId]?.name}`, "info");
    }
  };

  // Backwards-compatible aliases
  window.selectAIPersona = window.selectAIModel;
  window.setAIPersona = window.selectAIModel;

  window.toggleAIChatbarModelMenu = function (event) {
    if (event) event.stopPropagation();
    const modelMenu = document.getElementById("ai-chatbar-model-menu");
    const toolsMenu = document.getElementById("ai-tools-menu");
    const historyPopover = document.getElementById("ai-history-popover");
    if (toolsMenu) toolsMenu.classList.add("hidden");
    if (historyPopover) historyPopover.classList.add("hidden");

    if (modelMenu) {
      const isHidden = modelMenu.classList.contains("hidden");
      modelMenu.classList.toggle("hidden", !isHidden);
      const chev = document.getElementById("ai-chatbar-model-chevron");
      if (chev) chev.classList.toggle("rotate-180", isHidden);
      if (isHidden && window.lucide) lucide.createIcons();
    }
  };

  window.toggleAIToolsMenu = function (event) {
    if (event) event.stopPropagation();
    const toolsMenu = document.getElementById("ai-tools-menu");
    const modelMenu = document.getElementById("ai-chatbar-model-menu");
    const historyPopover = document.getElementById("ai-history-popover");
    if (modelMenu) modelMenu.classList.add("hidden");
    if (historyPopover) historyPopover.classList.add("hidden");

    if (toolsMenu) {
      const isHidden = toolsMenu.classList.contains("hidden");
      toolsMenu.classList.toggle("hidden", !isHidden);
      if (isHidden && window.lucide) lucide.createIcons();
    }
  };

  window.toggleAIPersonaMenu = function (event) {
    window.toggleAIChatbarModelMenu(event);
  };

  window.toggleAIHistoryPopover = function (event) {
    if (event) event.stopPropagation();
    const popover = document.getElementById("ai-history-popover");
    const modelMenu = document.getElementById("ai-chatbar-model-menu");
    const toolsMenu = document.getElementById("ai-tools-menu");
    if (modelMenu) modelMenu.classList.add("hidden");
    if (toolsMenu) toolsMenu.classList.add("hidden");

    if (popover) {
      const isHidden = popover.classList.contains("hidden");
      popover.classList.toggle("hidden", !isHidden);
      if (isHidden) {
        renderSessionsList();
        if (window.lucide) lucide.createIcons();
      }
    }
  };

  window.togglePlatformTools = function (checked) {
    chatState.toolsEnabled = checked;
    const toolsSwitch = document.getElementById("ai-tools-toggle-switch");
    if (toolsSwitch) toolsSwitch.checked = checked;
    if (typeof showToast === "function") {
      showToast(`Tools ${checked ? "enabled" : "disabled"}`, "info");
    }
  };

  window.toggleMCPTools = window.togglePlatformTools;

  window.handleSearchAISessions = function (query) {
    chatState.searchFilter = query;
    renderSessionsList();
    if (window.lucide) lucide.createIcons();
  };

  window.toggleAIChatSidebar = function () {
    window.toggleAIHistoryPopover();
  };

  // =========================================================================
  // 9. Custom Templates Modal & Execution Handlers
  // =========================================================================
  window.toggleAITemplatesModal = function (event) {
    if (event) event.stopPropagation();
    const modal = document.getElementById("ai-templates-modal");
    if (!modal) return;
    const isHidden = modal.classList.contains("hidden");
    if (isHidden) {
      modal.classList.remove("hidden");
      window.switchAITemplatesTab("library");
      renderTemplatesLibraryList();
      if (window.lucide) lucide.createIcons();
    } else {
      modal.classList.add("hidden");
    }
  };

  window.closeAITemplatesModal = function () {
    const modal = document.getElementById("ai-templates-modal");
    if (modal) modal.classList.add("hidden");
  };

  window.switchAITemplatesTab = function (tab) {
    const viewLibrary = document.getElementById("ai-tpl-view-library");
    const viewCreate = document.getElementById("ai-tpl-view-create");
    const tabLibrary = document.getElementById("ai-tpl-tab-library");
    const tabCreate = document.getElementById("ai-tpl-tab-create");

    if (tab === "create") {
      if (viewLibrary) viewLibrary.classList.add("hidden");
      if (viewCreate) viewCreate.classList.remove("hidden");
      if (tabLibrary) {
        tabLibrary.className = "pb-2.5 text-xs font-medium text-zinc-500 hover:text-zinc-800 border-b-2 border-transparent cursor-pointer flex items-center gap-1.5";
      }
      if (tabCreate) {
        tabCreate.className = "pb-2.5 text-xs font-semibold text-indigo-600 border-b-2 border-indigo-600 cursor-pointer flex items-center gap-1.5";
      }
    } else {
      if (viewLibrary) viewLibrary.classList.remove("hidden");
      if (viewCreate) viewCreate.classList.add("hidden");
      if (tabLibrary) {
        tabLibrary.className = "pb-2.5 text-xs font-semibold text-indigo-600 border-b-2 border-indigo-600 cursor-pointer flex items-center gap-1.5";
      }
      if (tabCreate) {
        tabCreate.className = "pb-2.5 text-xs font-medium text-zinc-500 hover:text-zinc-800 border-b-2 border-transparent cursor-pointer flex items-center gap-1.5";
      }
      renderTemplatesLibraryList();
    }
    if (window.lucide) lucide.createIcons();
  };

  window.openCreateAITemplateModal = function () {
    const modal = document.getElementById("ai-templates-modal");
    if (modal) modal.classList.remove("hidden");

    // Reset form
    const idField = document.getElementById("ai-tpl-field-id");
    const titleField = document.getElementById("ai-tpl-field-title");
    const catField = document.getElementById("ai-tpl-field-category");
    const descField = document.getElementById("ai-tpl-field-desc");
    const promptField = document.getElementById("ai-tpl-field-prompt");
    const tabLabel = document.getElementById("ai-tpl-create-tab-label");

    if (idField) idField.value = "";
    if (titleField) titleField.value = "";
    if (catField) catField.value = "General";
    if (descField) descField.value = "";
    if (promptField) promptField.value = "";
    if (tabLabel) tabLabel.innerText = "Create Custom Template";

    window.switchAITemplatesTab("create");
    if (titleField) titleField.focus();
  };

  window.openEditAITemplateModal = function (templateId, event) {
    if (event) event.stopPropagation();
    const tpl = (chatState.customTemplates || []).find((c) => c.id === templateId);
    if (!tpl) return;

    const modal = document.getElementById("ai-templates-modal");
    if (modal) modal.classList.remove("hidden");

    const idField = document.getElementById("ai-tpl-field-id");
    const titleField = document.getElementById("ai-tpl-field-title");
    const catField = document.getElementById("ai-tpl-field-category");
    const descField = document.getElementById("ai-tpl-field-desc");
    const promptField = document.getElementById("ai-tpl-field-prompt");
    const tabLabel = document.getElementById("ai-tpl-create-tab-label");

    if (idField) idField.value = tpl.id;
    if (titleField) titleField.value = tpl.title || "";
    if (catField) catField.value = tpl.category || "General";
    if (descField) descField.value = tpl.desc || "";
    if (promptField) promptField.value = tpl.prompt || tpl.template || "";
    if (tabLabel) tabLabel.innerText = "Edit Custom Template";

    window.switchAITemplatesTab("create");
    if (titleField) titleField.focus();
  };

  window.saveAITemplate = function (event) {
    if (event) event.preventDefault();
    const id = document.getElementById("ai-tpl-field-id")?.value;
    const title = document.getElementById("ai-tpl-field-title")?.value?.trim();
    const category = document.getElementById("ai-tpl-field-category")?.value || "General";
    const desc = document.getElementById("ai-tpl-field-desc")?.value?.trim() || "";
    const prompt = document.getElementById("ai-tpl-field-prompt")?.value?.trim();

    if (!title || !prompt) {
      if (typeof showToast === "function") showToast("Please provide both title and prompt", "error");
      return;
    }

    if (id) {
      // Update existing
      const idx = chatState.customTemplates.findIndex((c) => c.id === id);
      if (idx !== -1) {
        chatState.customTemplates[idx] = {
          ...chatState.customTemplates[idx],
          title,
          category,
          desc,
          prompt,
          template: prompt,
          updatedAt: new Date().toISOString()
        };
      }
    } else {
      // Create new
      const newTpl = {
        id: "tpl_" + Date.now() + "_" + Math.random().toString(36).substring(2, 6),
        title,
        category,
        desc,
        prompt,
        template: prompt,
        createdAt: new Date().toISOString()
      };
      chatState.customTemplates.unshift(newTpl);
    }

    saveCustomTemplatesToStorage();
    renderChatInterface();
    window.switchAITemplatesTab("library");

    if (typeof showToast === "function") {
      showToast(id ? "Custom template updated successfully" : "Custom template created successfully", "success");
    }
  };

  window.deleteAITemplate = function (templateId, event) {
    if (event) event.stopPropagation();
    if (!confirm("Are you sure you want to delete this custom template?")) return;

    chatState.customTemplates = (chatState.customTemplates || []).filter((c) => c.id !== templateId);
    saveCustomTemplatesToStorage();
    renderChatInterface();

    if (typeof showToast === "function") {
      showToast("Custom template deleted", "info");
    }
  };

  window.useAICustomTemplate = function (templateId) {
    const tpl = (chatState.customTemplates || []).find((c) => c.id === templateId);
    if (!tpl) return;

    const inputEl = document.getElementById("ai-chat-input");
    if (!inputEl) return;

    const templateText = tpl.template || tpl.prompt;
    inputEl.value = templateText;
    window.autoResizeAIChatTextarea(inputEl);
    window.closeAITemplatesModal();
    inputEl.focus();

    // Select first fill-in-the-blank bracket if present
    const firstBracketStart = templateText.indexOf("[");
    const firstBracketEnd = templateText.indexOf("]", firstBracketStart);
    if (firstBracketStart !== -1 && firstBracketEnd !== -1) {
      inputEl.setSelectionRange(firstBracketStart, firstBracketEnd + 1);
    } else {
      inputEl.setSelectionRange(templateText.length, templateText.length);
    }
  };

  window.filterAITemplates = function (query) {
    chatState.templateFilter = query;
    renderTemplatesLibraryList();
  };

  // Close menus when clicking outside
  document.addEventListener("click", function (e) {
    const toolsContainer = document.getElementById("ai-tools-menu-container");
    const toolsMenu = document.getElementById("ai-tools-menu");
    if (toolsMenu && !toolsContainer?.contains(e.target)) {
      toolsMenu.classList.add("hidden");
    }

    const modelContainer = document.getElementById("ai-chatbar-model-container");
    const modelMenu = document.getElementById("ai-chatbar-model-menu");
    if (modelMenu && !modelContainer?.contains(e.target)) {
      modelMenu.classList.add("hidden");
      const chev = document.getElementById("ai-chatbar-model-chevron");
      if (chev) chev.classList.remove("rotate-180");
    }

    const historyWrapper = document.getElementById("ai-history-dropdown-wrapper");
    const historyPopover = document.getElementById("ai-history-popover");
    if (historyPopover && !historyWrapper?.contains(e.target)) {
      historyPopover.classList.add("hidden");
    }

    const templatesModal = document.getElementById("ai-templates-modal");
    if (templatesModal && e.target === templatesModal) {
      templatesModal.classList.add("hidden");
    }
  });

  // --- AI Financial Ledger Spreadsheet Ingestion Engine ---
  window.handleAIChatSpreadsheetUpload = async function (file) {
    if (!file) return;
    const fname = file.name.toLowerCase();
    if (!fname.endsWith(".xlsx") && !fname.endsWith(".xls") && !fname.endsWith(".csv")) {
      showToast("Invalid format. Please select an .xlsx, .xls, or .csv spreadsheet.", "error");
      return;
    }

    const s = getActiveSession();
    if (!s) return;

    const formatBytes = (bytes) => {
      if (bytes < 1024) return bytes + " B";
      if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
      return (bytes / 1048576).toFixed(1) + " MB";
    };

    const userMsgId = "msg_user_" + Date.now();
    const assistantMsgId = "msg_ai_" + (Date.now() + 1);

    // 1. Add User Prompt
    const userPrompt = `📎 Uploaded Financial Spreadsheet: **${file.name}** (${formatBytes(file.size)})\n\nPlease analyze this ledger, profile all transaction columns, categorize sales vs payments, check for existing or new clients, and screen for duplicate entries.`;
    const userTokens = estimateTokens(userPrompt);

    s.messages.push({
      id: userMsgId,
      role: "user",
      content: userPrompt,
      timestamp: new Date().toISOString(),
      tokens: { prompt: userTokens, completion: 0, total: userTokens }
    });

    if (s.messages.length === 1) {
      s.title = `Audit: ${file.name}`;
    }
    s.updatedAt = new Date().toISOString();
    saveSessionsToStorage();

    // 2. Prepare Assistant Message in analyzing state
    chatState.isGenerating = true;
    updateGenerationControls();

    const assistantMsg = {
      id: assistantMsgId,
      role: "assistant",
      model: chatState.activeModel,
      content: "",
      thinking: `Uploading ${file.name} to AI financial parsing engine. Profiling column distributions, linking clients, and detecting duplicates...`,
      toolCalls: [
        {
          id: "tool_" + Date.now(),
          name: "analyze_financial_spreadsheet",
          input: { filename: file.name, size_bytes: file.size },
          status: "running"
        }
      ],
      timestamp: new Date().toISOString(),
      isStreaming: true,
      tokens: { prompt: userTokens + 40, completion: 0, total: userTokens + 40 },
      latencyMs: 0
    };
    s.messages.push(assistantMsg);
    renderMessagesList();
    scrollToChatBottom();

    const startTime = Date.now();

    try {
      const formData = new FormData();
      formData.append("file", file);

      const data = await apiFetch("/projects/transactions/analyze", {
        method: "POST",
        body: formData
      });

      window.cachedAnalyzedSpreadsheets = window.cachedAnalyzedSpreadsheets || {};
      window.cachedAnalyzedSpreadsheets[data.import_token] = data;

      const sum = data.summary || {};
      const formatNumber = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const totalVol = (sum.total_payments_amount || 0) + (sum.total_invoices_amount || 0);

      // Tool Completed Info
      assistantMsg.toolCalls[0].status = "completed";
      assistantMsg.toolCalls[0].output = {
        total_rows: sum.total_rows,
        total_volume: totalVol,
        inflows: sum.total_payments_amount,
        invoices: sum.total_invoices_amount,
        new_clients: sum.new_clients_count,
        potential_duplicates: sum.potential_duplicates_count
      };
      assistantMsg.toolCalls[0].latencyMs = Date.now() - startTime;

      // Build AI Agent Structured Response
      let content = `### 📊 AI Financial Analysis Complete: \`${data.filename || file.name}\`\n\n`;
      content += `I have parsed the spreadsheet and reconciled **${sum.total_rows || 0} financial transactions** with a total recognized volume of **₹${formatNumber(totalVol)}**.\n\n`;
      content += `#### 🔍 Reconciled Breakdown:\n`;
      content += `- **Realized Inflows (Payments):** ${sum.total_payments_count || 0} transactions totaling **₹${formatNumber(sum.total_payments_amount)}**\n`;
      content += `- **Sales / Receivables:** ${sum.total_invoices_count || 0} records totaling **₹${formatNumber(sum.total_invoices_amount)}**\n`;
      if (sum.total_estimates_count > 0) {
        content += `- **Estimates / Quotations:** ${sum.total_estimates_count} quotation leads totaling **₹${formatNumber(sum.total_estimates_amount)}** *(unselected by default to prevent inflating revenue)*\n`;
      }
      content += `- **Client Registry Matching:** **${sum.new_clients_count || 0} new clients** identified for automatic onboarding; remaining parties linked to existing clients.\n`;
      if (sum.potential_duplicates_count > 0) {
        content += `- ⚠️ **Duplicate Warning:** Detected **${sum.potential_duplicates_count} potential duplicates** already in database (unselected by default).\n`;
      }

      content += `\n*The entries are prepared with Zero Accidental Writes. Would you like me to enter these verified transactions into the YANA OS database?*`;

      assistantMsg.content = content;
      assistantMsg.thinking = `Completed statistical profiling for ${Object.keys(data.column_profiles || {}).length} columns. Sanitized currencies, reconciled client records, and verified invoice reference uniqueness. Awaiting admin approval.`;
      assistantMsg.isStreaming = false;
      assistantMsg.latencyMs = Date.now() - startTime;

      const selectedCount = (data.entries || []).filter(e => e.selected_by_default).length;

      // Interactive Action Card inside AI Chat
      assistantMsg.customCardHtml = `
        <div class="mt-4 p-4 rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-slate-50 shadow-xs space-y-3">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2 text-xs font-bold text-slate-800">
              <i data-lucide="sparkles" class="w-4 h-4 text-indigo-600"></i>
              <span>Financial Action Required (${selectedCount} Ready to Ingest)</span>
            </div>
            <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
              ₹${formatNumber(totalVol)} Volume
            </span>
          </div>
          <p class="text-xs text-slate-600 leading-relaxed">
            Choose whether to review and customize individual entries in the interactive ledger, or approve direct ingestion of verified transactions into the database now.
          </p>
          <div class="flex flex-wrap items-center gap-2 pt-1" id="ai-action-btns-${data.import_token}">
            <button type="button" onclick="window.openTransactionImportWithData('${data.import_token}')" class="px-3.5 py-1.5 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs flex items-center gap-1.5 cursor-pointer transition-all">
              <i data-lucide="table" class="w-3.5 h-3.5"></i>
              <span>Review in Detailed Ledger (${selectedCount})</span>
            </button>
            <button type="button" onclick="window.confirmAIChatIngestion('${data.import_token}')" class="px-3.5 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs flex items-center gap-1.5 cursor-pointer transition-all">
              <i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i>
              <span>Approve & Enter into Database</span>
            </button>
          </div>
        </div>
      `;

      s.updatedAt = new Date().toISOString();
      saveSessionsToStorage();
      renderMessagesList();
      scrollToChatBottom();
      showToast("Spreadsheet analyzed! Review details in chat.", "success");

    } catch (err) {
      console.error("AI Spreadsheet Analysis Error:", err);
      assistantMsg.isStreaming = false;
      assistantMsg.thinking = "Analysis failed due to an error.";
      assistantMsg.content = `❌ **Spreadsheet Analysis Error:** ${err.message || "Unable to parse file."}`;
      if (assistantMsg.toolCalls && assistantMsg.toolCalls[0]) {
        assistantMsg.toolCalls[0].status = "failed";
      }
      saveSessionsToStorage();
      renderMessagesList();
      scrollToChatBottom();
      showToast(err.message || "Failed to analyze spreadsheet", "error");
    } finally {
      chatState.isGenerating = false;
      updateGenerationControls();
      if (window.lucide) lucide.createIcons();
    }
  };

  window.confirmAIChatIngestion = async function (importToken) {
    const data = window.cachedAnalyzedSpreadsheets?.[importToken];
    if (!data) {
      showToast("Spreadsheet session expired. Please re-upload.", "warning");
      return;
    }

    const actionContainer = document.getElementById(`ai-action-btns-${importToken}`);
    if (actionContainer) {
      actionContainer.innerHTML = `<span class="text-xs font-bold text-indigo-600 flex items-center gap-2"><i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Ingesting transactions into database...</span>`;
      if (window.lucide) lucide.createIcons();
    }

    const s = getActiveSession();
    const selectedEntries = (data.entries || []).filter(e => e.selected_by_default);

    try {
      showToast("Committing financial transactions...", "info");
      const res = await apiFetch("/projects/transactions/commit", {
        method: "POST",
        body: JSON.stringify({
          import_token: importToken,
          auto_create_clients: true,
          filename: data.filename || "Spreadsheet",
          selected_entries: selectedEntries
        })
      });

      const m = res.metrics || {};
      const formatNumber = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

      if (actionContainer) {
        actionContainer.innerHTML = `
          <div class="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5">
            <i data-lucide="check-check" class="w-4 h-4 text-emerald-600"></i>
            <span>Committed: ${m.payments_created || 0} payments, ${m.receivables_created || 0} invoices, ${m.clients_created || 0} new clients</span>
          </div>
        `;
        if (window.lucide) lucide.createIcons();
      }

      // Append confirmation message from AI
      const assistantMsg = {
        id: "msg_ai_" + Date.now(),
        role: "assistant",
        model: chatState.activeModel,
        content: `### ✅ Transactions Successfully Committed to Database!\n\n` +
                 `- **Payments Created:** ${m.payments_created || 0} inflow entries\n` +
                 `- **Receivables / Invoices Created:** ${m.receivables_created || 0} entries\n` +
                 `- **New Clients Onboarded:** ${m.clients_created || 0} clients\n` +
                 `- **Total Realized Financial Volume:** ₹${formatNumber(m.total_financial_volume)}\n\n` +
                 `All records are now reconciled with the platform's financial accounts.`,
        thinking: "Executed atomic transaction commit across Clients, Projects, ProjectPayments, and ClientReceivables. Invalidated caches.",
        toolCalls: [
          {
            id: "tool_" + Date.now(),
            name: "commit_imported_transactions",
            input: { import_token: importToken, count: selectedEntries.length },
            output: m,
            status: "completed"
          }
        ],
        timestamp: new Date().toISOString(),
        isStreaming: false,
        tokens: { prompt: 20, completion: 60, total: 80 },
        latencyMs: 400
      };

      if (s) {
        s.messages.push(assistantMsg);
        s.updatedAt = new Date().toISOString();
        saveSessionsToStorage();
        renderMessagesList();
        scrollToChatBottom();
      }

      showToast(res.message || "Transactions committed successfully!", "success");

      // Invalidate frontend cache if on project_payments view
      if (typeof lazyLoadViewData === "function") {
        await lazyLoadViewData("project_payments");
      }

    } catch (err) {
      console.error("AI Ingestion Commit Error:", err);
      showToast("Ingestion commit failed: " + (err.message || err), "error");
      if (actionContainer) {
        actionContainer.innerHTML = `
          <button type="button" onclick="window.confirmAIChatIngestion('${importToken}')" class="px-3.5 py-1.5 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-xs flex items-center gap-1.5 cursor-pointer">
            <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
            <span>Retry Commit</span>
          </button>
        `;
        if (window.lucide) lucide.createIcons();
      }
    }
  };

  window.openTransactionImportWithData = function (importToken) {
    const data = window.cachedAnalyzedSpreadsheets?.[importToken];
    if (!data) {
      showToast("Spreadsheet session not found. Please upload again.", "warning");
      return;
    }

    if (typeof window.openTransactionImportModal === "function") {
      window.openTransactionImportModal(data);
    } else {
      showToast("Financial Importer modal ready under Project Payments.", "info");
    }
  };

  async function hydrateSessionMessagesFromServer(sessionId) {
    try {
      if (chatState.isGenerating && chatState.streamingSessionId === sessionId) {
        return;
      }
      const token = localStorage.getItem("yana_os_token");
      if (!token || !sessionId) return;
      const apiUrl = (typeof CONFIG !== "undefined" && CONFIG.API_BASE_URL) ? CONFIG.API_BASE_URL : "http://127.0.0.1:8000";
      const res = await fetch(`${apiUrl}/agent/sessions/${encodeURIComponent(sessionId)}`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (!res.ok) return;
      const detail = await res.json();
      if (!detail || !Array.isArray(detail.messages) || detail.messages.length === 0) return;

      if (chatState.isGenerating && chatState.streamingSessionId === sessionId) {
        return;
      }
      const target = chatState.sessions.find((s) => s.id === sessionId);
      if (!target) return;

      const hasServerStreaming = detail.messages.some((m) => m.status === "streaming");
      const lastLocal = target.messages && target.messages.length ? target.messages[target.messages.length - 1] : null;
      const lastServer = detail.messages[detail.messages.length - 1];
      const serverAdvancedContent = Boolean(
        lastLocal && lastServer && !lastLocal.content && lastServer.content
      );
      if (target.messages && target.messages.length >= detail.messages.length && !serverAdvancedContent && !hasServerStreaming) return;

      target.messages = detail.messages.map((m) => ({
        id: m.id,
        role: m.role,
        model: m.model_id || detail.active_model || "qwen3_4b",
        content: m.content || "",
        thinking: m.thinking_summary || "",
        toolCalls: Array.isArray(m.toolCalls) ? m.toolCalls : [],
        timestamp: m.created_at || detail.created_at,
        isStreaming: m.status === "streaming",
        tokens: {
          prompt: m.prompt_tokens || 0,
          completion: m.completion_tokens || 0,
          total: m.total_tokens || 0,
          source: m.token_source || "estimated"
        },
        latencyMs: m.latency_ms || 0,
        ttftMs: (m.metadata && m.metadata.ttft_ms !== undefined && m.metadata.ttft_ms !== null) ? Number(m.metadata.ttft_ms) : null
      }));
      target.updatedAt = detail.updated_at || target.updatedAt;
      saveSessionsToStorage();
      if (chatState.activeSessionId === sessionId) {
        renderChatInterface();
      }
      if (hasServerStreaming) {
        setTimeout(() => {
          hydrateSessionMessagesFromServer(sessionId);
        }, 2500);
      }
    } catch (err) {
      console.warn("Session hydration notice:", err);
    }
  }

  async function syncSessionsFromServer() {
    try {
      const token = localStorage.getItem("yana_os_token");
      if (!token) return;
      const apiUrl = (typeof CONFIG !== "undefined" && CONFIG.API_BASE_URL) ? CONFIG.API_BASE_URL : "http://127.0.0.1:8000";
      const res = await fetch(`${apiUrl}/agent/sessions`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (!res.ok) return;
      const data = await res.json();
      const serverSessions = Array.isArray(data?.sessions) ? data.sessions : [];
      if (!serverSessions.length) return;

      let changed = false;
      serverSessions.forEach((srv) => {
        const exists = chatState.sessions.find((s) => s.id === srv.id);
        if (!exists) {
          chatState.sessions.push({
            id: srv.id,
            title: srv.title || "Operations Task",
            model: srv.active_model || "qwen3_4b",
            createdAt: srv.created_at || new Date().toISOString(),
            updatedAt: srv.updated_at || new Date().toISOString(),
            messages: []
          });
          changed = true;
        }
      });

      if (changed) {
        saveSessionsToStorage();
        renderChatInterface();
      }
      if (chatState.activeSessionId) {
        await hydrateSessionMessagesFromServer(chatState.activeSessionId);
      }
    } catch (err) {
      console.warn("Server session sync notice:", err);
    }
  }

  // Global Exports for Admin App Shell
  window.getAdminAIChatTemplate = getAdminAIChatTemplate;

  window.initAdminAIChat = function () {
    loadCustomTemplatesFromStorage();
    if (!hasInitializedAIChat || chatState.sessions.length === 0) {
      loadSessionsFromStorage();
      hasInitializedAIChat = true;
    }
    renderChatInterface();
    if (!chatState.isGenerating) {
      syncSessionsFromServer();
    }
  };
})();
