document.addEventListener("DOMContentLoaded", () => {
    const { DEFAULT_ABOUT_TEXT, GOAL_PRESETS, SAMPLE_SNIPPETS } = window.PPLPresets;

    const state = {
        inputSource: "paste",
        selectedFile: null,
        currentRecord: null,
        isSyncingScroll: false,
        nvidiaModels: [],
        githubRepo: null,
    };

    const themeSelect = document.getElementById("theme-select");
    const healthDot = document.getElementById("health-dot");
    const healthText = document.getElementById("health-text");
    const apiKeyWarning = document.getElementById("api-key-warning");
    const historyCountPill = document.getElementById("history-count-pill");
    const errorBanner = document.getElementById("error-banner");
    const errorMessage = document.getElementById("error-message");
    const dismissErrorBtn = document.getElementById("dismiss-error-btn");

    const chartElements = {
        statTotalRuns: document.getElementById("stat-total-runs"),
        statAvgConf: document.getElementById("stat-avg-conf"),
        statTotalMigrations: document.getElementById("stat-total-migrations"),
        statDualRuns: document.getElementById("stat-dual-runs"),
        chartLinesTrend: document.getElementById("chart-lines-trend"),
        chartLanguages: document.getElementById("chart-languages"),
    };

    const tabPaste = document.getElementById("tab-paste");
    const tabUpload = document.getElementById("tab-upload");
    const tabGithub = document.getElementById("tab-github");
    const panelPaste = document.getElementById("panel-paste");
    const panelUpload = document.getElementById("panel-upload");
    const panelGithub = document.getElementById("panel-github");

    const filenameInput = document.getElementById("filename-input");
    const codeInput = document.getElementById("code-input");
    const inputStats = document.getElementById("input-stats");
    const clearCodeBtn = document.getElementById("clear-code-btn");

    const samplePy2Btn = document.getElementById("sample-py2");
    const sampleFlaskBtn = document.getElementById("sample-flask");
    const sampleDepsBtn = document.getElementById("sample-deps");
    const sampleJsBtn = document.getElementById("sample-js");

    const dropZone = document.getElementById("drop-zone");
    const fileInput = document.getElementById("file-input");
    const filePreviewBox = document.getElementById("file-preview-box");
    const selectedFileName = document.getElementById("selected-file-name");
    const selectedFileMeta = document.getElementById("selected-file-meta");
    const clearFileBtn = document.getElementById("clear-file-btn");

    const githubUrlInput = document.getElementById("github-url-input");
    const githubInspectBtn = document.getElementById("github-inspect-btn");
    const githubStatus = document.getElementById("github-status");
    const githubRepoBrowser = document.getElementById("github-repo-browser");
    const githubRepoMeta = document.getElementById("github-repo-meta");
    const githubFileSearch = document.getElementById("github-file-search");
    const githubFileList = document.getElementById("github-file-list");

    const goalSelect = document.getElementById("goal-select");
    const modeSelect = document.getElementById("mode-select");
    const targetStackInput = document.getElementById("target-stack-input");
    const instructionsInput = document.getElementById("instructions-input");

    const enableAgent2Checkbox = document.getElementById("enable-agent2-checkbox");
    const agent2Panel = document.getElementById("agent2-panel");
    const nvidiaModelSearch = document.getElementById("nvidia-model-search");
    const nvidiaModelSelect = document.getElementById("nvidia-model-select");
    const nvidiaModelsStatus = document.getElementById("nvidia-models-status");
    const nvidiaCustomKeyInput = document.getElementById("nvidia-custom-key-input");
    const refreshNvidiaModelsBtn = document.getElementById("refresh-nvidia-models-btn");

    const runRefactorBtn = document.getElementById("run-refactor-btn");
    const runBtnIcon = document.getElementById("run-btn-icon");
    const runBtnSpinner = document.getElementById("run-btn-spinner");
    const runBtnText = document.getElementById("run-btn-text");
    const loadingStatus = document.getElementById("loading-status");

    const emptyWorkbench = document.getElementById("empty-workbench");
    const resultsSection = document.getElementById("results-section");
    const resFilename = document.getElementById("res-filename");
    const resLanguage = document.getElementById("res-language");
    const resFramework = document.getElementById("res-framework");
    const resMode = document.getElementById("res-mode");
    const resLinesDelta = document.getElementById("res-lines-delta");
    const resTargetStack = document.getElementById("res-target-stack");
    const resConfidenceRing = document.getElementById("res-confidence-ring");
    const resConfidenceText = document.getElementById("res-confidence-text");

    const viewSideBySideBtn = document.getElementById("view-side-by-side-btn");
    const viewDiffBtn = document.getElementById("view-diff-btn");
    const syncScrollLabel = document.getElementById("sync-scroll-label");
    const syncScrollCheckbox = document.getElementById("sync-scroll-checkbox");
    const copyAfterBtn = document.getElementById("copy-after-btn");
    const copyAfterText = document.getElementById("copy-after-text");
    const downloadAfterBtn = document.getElementById("download-after-btn");
    const sideBySideView = document.getElementById("side-by-side-view");
    const diffView = document.getElementById("diff-view");
    const diffContent = document.getElementById("diff-content");
    const beforeScroll = document.getElementById("before-scroll");
    const afterScroll = document.getElementById("after-scroll");
    const beforeLineCount = document.getElementById("before-line-count");
    const afterLineCount = document.getElementById("after-line-count");

    const agent2ResultCard = document.getElementById("agent2-result-card");
    const agent2ModelBadge = document.getElementById("agent2-model-badge");
    const agent2VerdictBadge = document.getElementById("agent2-verdict-badge");
    const agent2ScoreText = document.getElementById("agent2-score-text");
    const agent2NotesList = document.getElementById("agent2-notes-list");

    const resSummary = document.getElementById("res-summary");
    const resMigrationsList = document.getElementById("res-migrations-list");
    const resChangesList = document.getElementById("res-changes-list");
    const resRisksList = document.getElementById("res-risks-list");
    const resVerificationList = document.getElementById("res-verification-list");

    const historyList = document.getElementById("history-list");
    const refreshHistoryBtn = document.getElementById("refresh-history-btn");
    const clearHistoryBtn = document.getElementById("clear-history-btn");

    const editAboutBtn = document.getElementById("edit-about-btn");
    const aboutDisplay = document.getElementById("about-display");
    const aboutCustomText = document.getElementById("about-custom-text");
    const aboutEditor = document.getElementById("about-editor");
    const aboutTextarea = document.getElementById("about-textarea");
    const saveAboutBtn = document.getElementById("save-about-btn");
    const resetAboutBtn = document.getElementById("reset-about-btn");
    const cancelAboutBtn = document.getElementById("cancel-about-btn");

    function applyTheme(themeName) {
        document.body.classList.remove("theme-bloodmoon", "theme-cathedral");
        if (themeName === "bloodmoon") {
            document.body.classList.add("theme-bloodmoon");
        } else if (themeName === "cathedral") {
            document.body.classList.add("theme-cathedral");
        }
        themeSelect.value = themeName;
        localStorage.setItem("ppl_theme", themeName);
    }

    function initAboutText() {
        const saved = localStorage.getItem("ppl_about_text") || DEFAULT_ABOUT_TEXT;
        aboutCustomText.textContent = saved;
        aboutTextarea.value = saved;
    }

    function showError(message) {
        errorMessage.textContent = message;
        errorBanner.classList.remove("hidden");
        errorBanner.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    function hideError() {
        errorBanner.classList.add("hidden");
        errorMessage.textContent = "";
    }

    function setLoading(isLoading) {
        runRefactorBtn.disabled = isLoading;
        if (isLoading) {
            runBtnIcon.classList.add("hidden");
            runBtnSpinner.classList.remove("hidden");
            runBtnText.textContent = enableAgent2Checkbox.checked
                ? "Dual Agents Patching..."
                : "Patching Legacy...";
            loadingStatus.classList.remove("hidden");
        } else {
            runBtnIcon.classList.remove("hidden");
            runBtnSpinner.classList.add("hidden");
            runBtnText.textContent = "Patch Legacy Now";
            loadingStatus.classList.add("hidden");
        }
    }

    function switchInputTab(source) {
        state.inputSource = source;
        const activeCls = "rounded-lg bg-gradient-to-r from-[#7c3749] to-[#ad556c] px-3 py-1.5 text-xs font-semibold text-white shadow transition";
        const idleCls = "rounded-lg px-3 py-1.5 text-xs font-semibold text-[#cc959f] transition hover:text-white";

        tabPaste.className = source === "paste" ? activeCls : idleCls;
        tabUpload.className = source === "upload" ? activeCls : idleCls;
        tabGithub.className = source === "github" ? activeCls : idleCls;

        panelPaste.classList.toggle("hidden", source !== "paste");
        panelUpload.classList.toggle("hidden", source !== "upload");
        panelGithub.classList.toggle("hidden", source !== "github");
    }

    function updateInputStats() {
        const val = codeInput.value;
        const lines = val ? val.split(/\r?\n/).length : 0;
        const statsSpan = inputStats.querySelector("span");
        if (statsSpan) {
            statsSpan.textContent = `${lines} lines • ${val.length} chars`;
        }
    }

    function handleSelectedFile(file) {
        if (!file) return;
        if (file.size > 1_000_000) {
            showError("That file is over the 1 MB limit for text source files.");
            return;
        }
        hideError();
        state.selectedFile = file;
        selectedFileName.textContent = file.name;
        selectedFileMeta.textContent = `${(file.size / 1024).toFixed(2)} KB • Ready to patch`;
        filePreviewBox.classList.remove("hidden");
        filePreviewBox.classList.add("flex");
    }

    function clearSelectedFile() {
        state.selectedFile = null;
        fileInput.value = "";
        filePreviewBox.classList.add("hidden");
        filePreviewBox.classList.remove("flex");
    }

    function applyGoalPreset(goalKey) {
        const preset = GOAL_PRESETS[goalKey];
        if (preset) {
            modeSelect.value = preset.mode;
            targetStackInput.value = preset.targetStack;
        } else if (goalKey === "custom") {
            targetStackInput.focus();
            targetStackInput.select();
        }
    }

    function loadSample(sampleKey) {
        const sample = SAMPLE_SNIPPETS[sampleKey];
        if (!sample) return;
        switchInputTab("paste");
        filenameInput.value = sample.filename;
        codeInput.value = sample.code;
        updateInputStats();
        goalSelect.value = sample.goal;
        applyGoalPreset(sample.goal);
        hideError();
    }

    async function extractErrorMessage(response) {
        try {
            const payload = await response.json();
            if (payload && payload.detail) {
                return typeof payload.detail === "string"
                    ? payload.detail
                    : JSON.stringify(payload.detail);
            }
        } catch (_) {
            // Non-JSON responses fall back to HTTP status text below
        }
        return `Server returned HTTP ${response.status} ${response.statusText}`;
    }

    async function checkHealth() {
        try {
            const res = await fetch("/api/health");
            if (!res.ok) throw new Error("Backend did not respond cleanly");
            const data = await res.json();

            if (data.api_key_configured) {
                healthDot.className = "h-2.5 w-2.5 rotate-45 rounded-[2px] bg-[#e8c4c9] shadow-[0_0_8px_rgba(213,163,170,0.85)]";
                healthText.textContent = data.nvidia_key_configured
                    ? "Cryo Vigil • Dual Ready"
                    : "Cryo Vigil • Online";
                apiKeyWarning.classList.add("hidden");
            } else {
                healthDot.className = "h-2.5 w-2.5 rotate-45 rounded-[2px] bg-amber-300";
                healthText.textContent = "Key Setup Needed";
                apiKeyWarning.classList.remove("hidden");
            }
        } catch (_) {
            healthDot.className = "h-2.5 w-2.5 rotate-45 rounded-[2px] bg-rose-400";
            healthText.textContent = "Sanctuary Offline";
        }
    }

    function setComparisonViewMode(viewMode) {
        const activeCls = "rounded-lg bg-gradient-to-r from-[#7c3749] to-[#ad556c] px-3 py-1.5 text-xs font-semibold text-white";
        const idleCls = "rounded-lg px-3 py-1.5 text-xs font-semibold text-[#cc959f] hover:text-white";

        viewSideBySideBtn.className = viewMode === "side-by-side" ? activeCls : idleCls;
        viewDiffBtn.className = viewMode === "diff" ? activeCls : idleCls;
        sideBySideView.classList.toggle("hidden", viewMode !== "side-by-side");
        diffView.classList.toggle("hidden", viewMode !== "diff");
        syncScrollLabel.classList.toggle("hidden", viewMode !== "side-by-side");
    }

    function renderInsightList(listEl, items, emptyFallback) {
        listEl.replaceChildren();
        if (!Array.isArray(items) || items.length === 0) {
            const li = document.createElement("li");
            li.className = "italic opacity-70";
            li.textContent = emptyFallback;
            listEl.appendChild(li);
            return;
        }
        items.forEach((itemText) => {
            const li = document.createElement("li");
            li.className = "gothic-inset flex items-start gap-2 rounded-lg px-3 py-2 leading-relaxed";

            const bullet = document.createElement("span");
            bullet.className = "mt-1.5 h-1.5 w-1.5 shrink-0 rotate-45 rounded-[1px] bg-[#d5a3aa]";

            const textSpan = document.createElement("span");
            textSpan.textContent = String(itemText);

            li.appendChild(bullet);
            li.appendChild(textSpan);
            listEl.appendChild(li);
        });
    }

    function formatModeLabel(mode) {
        const labels = {
            full_autonomous: "Full Autonomous",
            refactor: "Code Refactor",
            migrate_dependencies: "Dependency Migration",
        };
        return labels[mode] || mode;
    }

    function renderRecord(record, shouldScroll = true) {
        state.currentRecord = record;
        emptyWorkbench.classList.add("hidden");
        resultsSection.classList.remove("hidden");

        resFilename.textContent = record.filename || "snippet.txt";
        resLanguage.textContent = record.detected_language || "Auto-Detected";
        resFramework.textContent = record.detected_framework || "Standard";
        resMode.textContent = formatModeLabel(record.mode);

        const beforeLines = record.lines_before || 0;
        const afterLines = record.lines_after || 0;
        resLinesDelta.textContent = `${beforeLines}L → ${afterLines}L`;
        resTargetStack.textContent = `Target Stack: ${record.target_stack}`;

        window.PPLCharts.renderConfidenceRing(
            resConfidenceRing,
            resConfidenceText,
            record.confidence_score
        );

        window.PPLDiff.renderLineNumberedCode(beforeScroll, record.original_code, beforeLineCount);
        window.PPLDiff.renderLineNumberedCode(afterScroll, record.refactored_code, afterLineCount);
        window.PPLDiff.renderDiffView(diffContent, record.original_code, record.refactored_code);
        beforeScroll.scrollTop = 0;
        afterScroll.scrollTop = 0;

        if (record.second_agent_model) {
            agent2ResultCard.classList.remove("hidden");
            agent2ModelBadge.textContent = record.second_agent_model;
            agent2VerdictBadge.textContent = record.second_agent_verdict || "Reviewed";
            agent2ScoreText.textContent = record.second_agent_score > 0 ? `${record.second_agent_score}/100` : "";
            renderInsightList(
                agent2NotesList,
                record.second_agent_notes,
                "Second-agent review returned no extra notes."
            );
        } else {
            agent2ResultCard.classList.add("hidden");
        }

        resSummary.textContent = record.summary || "Refactoring completed.";
        renderInsightList(resMigrationsList, record.dependency_migrations, "No outdated dependencies required migration.");
        renderInsightList(resChangesList, record.changes_made, "No structural code changes were necessary.");
        renderInsightList(resRisksList, record.breaking_changes_and_risks, "No major breaking changes flagged.");
        renderInsightList(resVerificationList, record.verification_steps, "Run your test suite to confirm behavior.");

        if (shouldScroll) {
            resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    }

    async function loadAnalytics() {
        try {
            const res = await fetch("/api/analytics");
            if (!res.ok) return;
            const data = await res.json();
            if (data.analytics) {
                window.PPLCharts.renderAnalyticsCharts(data.analytics, chartElements);
            }
        } catch (_) {
            // Skip chart updates quietly if the local server isn't reachable yet
        }
    }

    const integrations = window.PPLIntegrations.create({
        state,
        elements: {
            nvidiaModelSearch,
            nvidiaModelSelect,
            nvidiaModelsStatus,
            nvidiaCustomKeyInput,
            githubUrlInput,
            githubInspectBtn,
            githubStatus,
            githubRepoBrowser,
            githubRepoMeta,
            githubFileSearch,
            githubFileList,
        },
        callbacks: {
            showError,
            hideError,
            extractErrorMessage,
            onCodeLoaded(filename, code) {
                switchInputTab("paste");
                filenameInput.value = filename;
                codeInput.value = code;
                updateInputStats();
            },
        },
    });

    const history = window.PPLHistory.create({
        state,
        elements: {
            historyList,
            historyCountPill,
            resultsSection,
            emptyWorkbench,
        },
        callbacks: {
            renderRecord,
            loadAnalytics,
            showError,
            extractErrorMessage,
        },
    });

    async function runRefactoring() {
        hideError();
        const mode = modeSelect.value;
        const targetStack = targetStackInput.value.trim() || "Latest stable LTS & modern best practices";
        const customInstructions = instructionsInput.value.trim();
        const nvidiaModel = enableAgent2Checkbox.checked ? (nvidiaModelSelect.value || "") : "";
        const nvidiaKey = enableAgent2Checkbox.checked ? nvidiaCustomKeyInput.value.trim() : "";

        setLoading(true);
        try {
            let response;
            if (state.inputSource === "upload") {
                if (!state.selectedFile) {
                    throw new Error("Please drop or select a source file first.");
                }
                const formData = new FormData();
                formData.append("file", state.selectedFile);
                formData.append("mode", mode);
                formData.append("target_stack", targetStack);
                formData.append("custom_instructions", customInstructions);
                formData.append("nvidia_model", nvidiaModel);
                formData.append("nvidia_api_key", nvidiaKey);

                response = await fetch("/api/refactor/upload", {
                    method: "POST",
                    body: formData,
                });
            } else {
                const code = codeInput.value;
                if (!code.trim()) {
                    throw new Error(
                        state.inputSource === "github"
                            ? "First fetch a file from your GitHub URL (or click a file in the repository list)."
                            : "Please paste some source code or a dependency manifest first."
                    );
                }
                const filename = filenameInput.value.trim() || "snippet.py";
                response = await fetch("/api/refactor", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        code,
                        filename,
                        mode,
                        target_stack: targetStack,
                        custom_instructions: customInstructions,
                        nvidia_model: nvidiaModel,
                        nvidia_api_key: nvidiaKey,
                    }),
                });
            }

            if (!response.ok) {
                throw new Error(await extractErrorMessage(response));
            }
            const data = await response.json();
            if (!data.record) {
                throw new Error("The server returned an incomplete response—please try patching again.");
            }

            renderRecord(data.record, true);
            await Promise.all([history.loadHistory(), loadAnalytics()]);
        } catch (err) {
            showError(err.message || "Patching hit an unexpected snag—check your connection and try again.");
        } finally {
            setLoading(false);
        }
    }

    themeSelect.addEventListener("change", (e) => applyTheme(e.target.value));
    dismissErrorBtn.addEventListener("click", hideError);

    tabPaste.addEventListener("click", () => switchInputTab("paste"));
    tabUpload.addEventListener("click", () => switchInputTab("upload"));
    tabGithub.addEventListener("click", () => switchInputTab("github"));

    codeInput.addEventListener("input", updateInputStats);
    clearCodeBtn.addEventListener("click", () => {
        codeInput.value = "";
        updateInputStats();
    });

    samplePy2Btn.addEventListener("click", () => loadSample("py2"));
    sampleFlaskBtn.addEventListener("click", () => loadSample("flask"));
    sampleDepsBtn.addEventListener("click", () => loadSample("deps"));
    sampleJsBtn.addEventListener("click", () => loadSample("js"));

    fileInput.addEventListener("change", (event) => {
        const file = event.target.files && event.target.files[0];
        if (file) handleSelectedFile(file);
    });
    dropZone.addEventListener("dragover", (event) => {
        event.preventDefault();
        dropZone.classList.add("border-[#d5a3aa]");
    });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("border-[#d5a3aa]"));
    dropZone.addEventListener("drop", (event) => {
        event.preventDefault();
        dropZone.classList.remove("border-[#d5a3aa]");
        const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
        if (file) handleSelectedFile(file);
    });
    clearFileBtn.addEventListener("click", clearSelectedFile);

    githubInspectBtn.addEventListener("click", integrations.inspectGithubUrl);
    githubFileSearch.addEventListener("input", (e) => integrations.renderGithubRepoFiles(e.target.value));

    goalSelect.addEventListener("change", (e) => applyGoalPreset(e.target.value));

    enableAgent2Checkbox.addEventListener("change", () => {
        const enabled = enableAgent2Checkbox.checked;
        agent2Panel.classList.toggle("hidden", !enabled);
        if (enabled && state.nvidiaModels.length === 0) {
            integrations.loadNvidiaModels();
        }
    });
    nvidiaModelSearch.addEventListener("input", (e) => integrations.renderNvidiaModelOptions(e.target.value));
    refreshNvidiaModelsBtn.addEventListener("click", integrations.loadNvidiaModels);

    runRefactorBtn.addEventListener("click", runRefactoring);
    viewSideBySideBtn.addEventListener("click", () => setComparisonViewMode("side-by-side"));
    viewDiffBtn.addEventListener("click", () => setComparisonViewMode("diff"));

    copyAfterBtn.addEventListener("click", async () => {
        if (!state.currentRecord) return;
        try {
            await navigator.clipboard.writeText(state.currentRecord.refactored_code || "");
            copyAfterText.textContent = "Copied!";
            setTimeout(() => {
                copyAfterText.textContent = "Copy After Code";
            }, 1800);
        } catch (_) {
            showError("Clipboard copy failed. Select and copy from the After pane directly.");
        }
    });

    downloadAfterBtn.addEventListener("click", () => {
        if (!state.currentRecord) return;
        const content = state.currentRecord.refactored_code || "";
        const origName = state.currentRecord.filename || "patched_code.txt";
        const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `patched_${origName}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    });

    refreshHistoryBtn.addEventListener("click", () => Promise.all([history.loadHistory(), loadAnalytics()]));
    clearHistoryBtn.addEventListener("click", history.clearAllHistory);

    editAboutBtn.addEventListener("click", () => {
        aboutTextarea.value = aboutCustomText.textContent || DEFAULT_ABOUT_TEXT;
        aboutDisplay.classList.add("hidden");
        aboutEditor.classList.remove("hidden");
    });
    saveAboutBtn.addEventListener("click", () => {
        const updated = aboutTextarea.value.trim() || DEFAULT_ABOUT_TEXT;
        localStorage.setItem("ppl_about_text", updated);
        aboutCustomText.textContent = updated;
        aboutEditor.classList.add("hidden");
        aboutDisplay.classList.remove("hidden");
    });
    resetAboutBtn.addEventListener("click", () => {
        localStorage.removeItem("ppl_about_text");
        aboutCustomText.textContent = DEFAULT_ABOUT_TEXT;
        aboutTextarea.value = DEFAULT_ABOUT_TEXT;
        aboutEditor.classList.add("hidden");
        aboutDisplay.classList.remove("hidden");
    });
    cancelAboutBtn.addEventListener("click", () => {
        aboutEditor.classList.add("hidden");
        aboutDisplay.classList.remove("hidden");
    });

    window.PPLDiff.setupSyncScroll(beforeScroll, afterScroll, syncScrollCheckbox, state);
    window.PPLDiff.setupSyncScroll(afterScroll, beforeScroll, syncScrollCheckbox, state);

    applyTheme(localStorage.getItem("ppl_theme") || "rosaria");
    initAboutText();
    updateInputStats();
    checkHealth();
    history.loadHistory();
    loadAnalytics();
});