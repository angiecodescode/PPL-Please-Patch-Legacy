window.PPLHistory = {
    create({ state, elements, callbacks }) {
        const {
            historyList,
            historyCountPill,
            resultsSection,
            emptyWorkbench,
        } = elements;

        const {
            renderRecord,
            loadAnalytics,
            showError,
            extractErrorMessage,
        } = callbacks;

        function renderHistoryItems(items) {
            historyList.replaceChildren();
            historyCountPill.textContent = String(items.length);

            if (items.length === 0) {
                const emptyCard = document.createElement("div");
                emptyCard.className = "gothic-inset col-span-full rounded-xl p-6 text-center text-xs opacity-65";
                emptyCard.textContent = "No patches saved in SQLite yet. Run your first legacy rescue above!";
                historyList.appendChild(emptyCard);
                return;
            }

            const fragment = document.createDocumentFragment();
            items.forEach((item) => {
                const isActive = state.currentRecord && state.currentRecord.id === item.id;
                const card = document.createElement("div");
                card.className = `gothic-inset cursor-pointer rounded-xl p-4 transition hover:border-[#d5a3aa]/70 ${
                    isActive ? "ring-2 ring-[#d5a3aa]/70" : ""
                }`;

                const topRow = document.createElement("div");
                topRow.className = "flex items-start justify-between gap-2";

                const titleWrap = document.createElement("div");
                titleWrap.className = "min-w-0";

                const nameEl = document.createElement("p");
                nameEl.className = "truncate font-mono text-xs font-bold";
                nameEl.textContent = item.filename;

                const stackEl = document.createElement("p");
                stackEl.className = "mt-0.5 truncate text-[11px] opacity-70";
                stackEl.textContent = item.target_stack;

                titleWrap.appendChild(nameEl);
                titleWrap.appendChild(stackEl);

                const delBtn = document.createElement("button");
                delBtn.type = "button";
                delBtn.title = "Delete record";
                delBtn.className = "rounded px-1.5 py-0.5 text-xs text-[#cc959f]/70 hover:bg-rose-500/20 hover:text-rose-300";
                delBtn.textContent = "×";
                delBtn.addEventListener("click", async (event) => {
                    event.stopPropagation();
                    await deleteHistoryItem(item.id);
                });

                topRow.appendChild(titleWrap);
                topRow.appendChild(delBtn);

                const badgesRow = document.createElement("div");
                badgesRow.className = "mt-3 flex flex-wrap items-center gap-1.5";

                const langBadge = document.createElement("span");
                langBadge.className = "rounded bg-[#9c4e60]/30 px-2 py-0.5 text-[10px] font-semibold text-[#f2dde0]";
                langBadge.textContent = item.detected_language;

                badgesRow.appendChild(langBadge);

                if (item.second_agent_model) {
                    const dualBadge = document.createElement("span");
                    dualBadge.className = "rounded bg-[#7c3749]/45 px-2 py-0.5 text-[10px] font-semibold text-[#e8c4c9]";
                    dualBadge.textContent = "2x AI";
                    badgesRow.appendChild(dualBadge);
                }

                const confBadge = document.createElement("span");
                confBadge.className = "ml-auto rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300";
                confBadge.textContent = `${item.confidence_score}%`;
                badgesRow.appendChild(confBadge);

                const timeEl = document.createElement("p");
                timeEl.className = "mt-2 text-[10px] opacity-55";
                timeEl.textContent = `#${item.id} • ${item.created_at} UTC`;

                card.appendChild(topRow);
                card.appendChild(badgesRow);
                card.appendChild(timeEl);

                card.addEventListener("click", () => {
                    renderRecord(item, true);
                    renderHistoryItems(items);
                });

                fragment.appendChild(card);
            });
            historyList.appendChild(fragment);
        }

        async function loadHistory() {
            try {
                const res = await fetch("/api/history?limit=50");
                if (!res.ok) throw new Error("Could not load saved patch history.");
                const data = await res.json();
                renderHistoryItems(data.items || []);
            } catch (err) {
                showError(err.message || "Could not load SQLite history.");
            }
        }

        async function deleteHistoryItem(recordId) {
            try {
                const res = await fetch(`/api/history/${recordId}`, { method: "DELETE" });
                if (!res.ok) throw new Error(await extractErrorMessage(res));
                if (state.currentRecord && state.currentRecord.id === recordId) {
                    state.currentRecord = null;
                    resultsSection.classList.add("hidden");
                    emptyWorkbench.classList.remove("hidden");
                }
                await Promise.all([loadHistory(), loadAnalytics()]);
            } catch (err) {
                showError(err.message || "Could not remove that patch from history.");
            }
        }

        async function clearAllHistory() {
            if (!window.confirm("Delete all saved patch history from SQLite?")) return;
            try {
                const res = await fetch("/api/history", { method: "DELETE" });
                if (!res.ok) throw new Error(await extractErrorMessage(res));
                state.currentRecord = null;
                resultsSection.classList.add("hidden");
                emptyWorkbench.classList.remove("hidden");
                await Promise.all([loadHistory(), loadAnalytics()]);
            } catch (err) {
                showError(err.message || "Could not clear patch history.");
            }
        }

        return {
            loadHistory,
            deleteHistoryItem,
            clearAllHistory,
        };
    },
};