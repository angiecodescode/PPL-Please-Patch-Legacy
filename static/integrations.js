window.PPLIntegrations = {
    create({ state, elements, callbacks }) {
        const {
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
        } = elements;

        const { showError, hideError, extractErrorMessage, onCodeLoaded } = callbacks;

        function renderNvidiaModelOptions(filterText = "") {
            const previousVal = nvidiaModelSelect.value;
            const term = filterText.trim().toLowerCase();
            const filtered = state.nvidiaModels.filter((m) => m.id.toLowerCase().includes(term));

            nvidiaModelSelect.replaceChildren();
            if (filtered.length === 0) {
                const opt = document.createElement("option");
                opt.value = "";
                opt.textContent = "No free models match that search";
                nvidiaModelSelect.appendChild(opt);
                return;
            }

            filtered.forEach((m) => {
                const opt = document.createElement("option");
                opt.value = m.id;
                opt.textContent = `${m.id} (${m.tier})`;
                nvidiaModelSelect.appendChild(opt);
            });

            if (previousVal && filtered.some((m) => m.id === previousVal)) {
                nvidiaModelSelect.value = previousVal;
            }
        }

        async function loadNvidiaModels() {
            nvidiaModelsStatus.textContent = "Loading free Agent 2 models catalog...";
            try {
                const headers = {};
                const customKey = nvidiaCustomKeyInput.value.trim();
                if (customKey) {
                    headers["x-nvidia-api-key"] = customKey;
                }
                const res = await fetch("/api/nvidia/models", { headers });
                if (!res.ok) throw new Error("Could not load the free Agent 2 model catalog right now.");
                const data = await res.json();
                state.nvidiaModels = data.models || [];
                renderNvidiaModelOptions(nvidiaModelSearch.value);
                nvidiaModelsStatus.textContent = `${state.nvidiaModels.length} free models loaded for Agent 2.`;
            } catch (err) {
                nvidiaModelsStatus.textContent = err.message || "Unable to refresh the Agent 2 model list.";
            }
        }

        async function fetchSpecificGithubFile(filePath) {
            if (!state.githubRepo) return;
            hideError();
            githubStatus.classList.remove("hidden");
            githubStatus.textContent = `Downloading ${filePath}...`;

            try {
                const res = await fetch("/api/github/fetch-file", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        owner: state.githubRepo.owner,
                        repo: state.githubRepo.repo,
                        branch: state.githubRepo.branch,
                        path: filePath,
                    }),
                });
                if (!res.ok) {
                    throw new Error(await extractErrorMessage(res));
                }
                const data = await res.json();
                onCodeLoaded(data.filename || filePath, data.code || "");
                githubStatus.textContent = `Loaded ${data.path} into editor.`;
            } catch (err) {
                showError(err.message || "Could not download that file from GitHub.");
            }
        }

        function renderGithubRepoFiles(filterText = "") {
            githubFileList.replaceChildren();
            if (!state.githubRepo) return;

            const term = filterText.trim().toLowerCase();
            const matching = state.githubRepo.files.filter((f) => f.path.toLowerCase().includes(term));

            if (matching.length === 0) {
                const p = document.createElement("p");
                p.className = "py-3 text-center text-xs text-[#b58994]";
                p.textContent = "No matching code or manifest files found in this repo.";
                githubFileList.appendChild(p);
                return;
            }

            const fragment = document.createDocumentFragment();
            matching.forEach((fileObj) => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className =
                    "flex w-full items-center justify-between rounded-lg border border-[#cc959f]/25 bg-[#12070c] px-3 py-1.5 text-left font-mono text-[11px] text-[#faecef] transition hover:border-[#d5a3aa] hover:bg-[#3a1623]";

                const pathSpan = document.createElement("span");
                pathSpan.className = "truncate pr-3";
                pathSpan.textContent = fileObj.path;

                const sizeSpan = document.createElement("span");
                sizeSpan.className = "shrink-0 text-[10px] text-[#b58994]";
                sizeSpan.textContent = `${(fileObj.size / 1024).toFixed(1)} KB`;

                btn.appendChild(pathSpan);
                btn.appendChild(sizeSpan);

                btn.addEventListener("click", () => fetchSpecificGithubFile(fileObj.path));
                fragment.appendChild(btn);
            });
            githubFileList.appendChild(fragment);
        }

        async function inspectGithubUrl() {
            hideError();
            const rawUrl = githubUrlInput.value.trim();
            if (!rawUrl) {
                showError("Please paste a public GitHub file or repository URL first.");
                return;
            }

            githubInspectBtn.disabled = true;
            githubInspectBtn.textContent = "Fetching...";
            githubStatus.classList.remove("hidden");
            githubStatus.textContent = "Connecting to GitHub...";

            try {
                const res = await fetch("/api/github/inspect", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ url: rawUrl }),
                });
                if (!res.ok) {
                    throw new Error(await extractErrorMessage(res));
                }
                const data = await res.json();

                if (data.kind === "file") {
                    githubRepoBrowser.classList.add("hidden");
                    onCodeLoaded(data.filename || "github_file.py", data.code || "");
                    githubStatus.textContent = `Loaded ${data.filename} from GitHub.`;
                } else if (data.kind === "repo") {
                    state.githubRepo = data;
                    githubRepoMeta.textContent = `${data.owner}/${data.repo} (${data.branch}) — ${data.files.length} files`;
                    githubFileSearch.value = "";
                    renderGithubRepoFiles("");
                    githubRepoBrowser.classList.remove("hidden");
                    githubStatus.textContent = "Select any file below to load it into the editor.";
                }
            } catch (err) {
                githubStatus.classList.add("hidden");
                showError(err.message || "Could not inspect that GitHub link, make sure the repo is public and try again.");
            } finally {
                githubInspectBtn.disabled = false;
                githubInspectBtn.textContent = "Fetch from GitHub";
            }
        }

        return {
            renderNvidiaModelOptions,
            loadNvidiaModels,
            renderGithubRepoFiles,
            inspectGithubUrl,
        };
    },
};