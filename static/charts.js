window.PPLCharts = (() => {
    function renderConfidenceRing(ringEl, textEl, rawScore) {
        const score = Math.max(0, Math.min(100, Number(rawScore || 0)));
        const circumference = 113.1;
        ringEl.style.strokeDashoffset = String(circumference - (score / 100) * circumference);
        textEl.textContent = `${score}%`;

        if (score >= 80) {
            ringEl.setAttribute("stroke", "#d5a3aa");
        } else if (score >= 50) {
            ringEl.setAttribute("stroke", "#fbbf24");
        } else {
            ringEl.setAttribute("stroke", "#fb7185");
        }
    }

    function renderAnalyticsCharts(analytics, elements) {
        const {
            statTotalRuns,
            statAvgConf,
            statTotalMigrations,
            statDualRuns,
            chartLinesTrend,
            chartLanguages,
        } = elements;

        statTotalRuns.textContent = String(analytics.total_runs || 0);
        statAvgConf.textContent = `${analytics.average_confidence || 0}%`;
        statTotalMigrations.textContent = String(analytics.total_migrations || 0);
        statDualRuns.textContent = String(analytics.dual_agent_runs || 0);

        chartLinesTrend.replaceChildren();
        const trend = analytics.recent_trend || [];
        if (trend.length === 0) {
            const p = document.createElement("p");
            p.className = "w-full py-6 text-center text-xs opacity-60";
            p.textContent = "Run your first patch to populate line-count charts.";
            chartLinesTrend.appendChild(p);
        } else {
            const maxLines = Math.max(
                10,
                ...trend.flatMap((t) => [Number(t.lines_before || 0), Number(t.lines_after || 0)])
            );
            trend.forEach((t) => {
                const col = document.createElement("div");
                col.className = "flex min-w-[30px] flex-1 flex-col items-center gap-1";

                const barsWrap = document.createElement("div");
                barsWrap.className = "flex h-24 w-full items-end justify-center gap-1";

                const bHeight = Math.max(6, Math.round((t.lines_before / maxLines) * 90));
                const aHeight = Math.max(6, Math.round((t.lines_after / maxLines) * 90));

                const bBar = document.createElement("div");
                bBar.className = "w-2.5 rounded-t bg-[#7c3749] transition-all";
                bBar.style.height = `${bHeight}px`;
                bBar.title = `${t.filename} Before: ${t.lines_before} lines`;

                const aBar = document.createElement("div");
                aBar.className = "w-2.5 rounded-t bg-[#d5a3aa] transition-all";
                aBar.style.height = `${aHeight}px`;
                aBar.title = `${t.filename} After: ${t.lines_after} lines`;

                barsWrap.appendChild(bBar);
                barsWrap.appendChild(aBar);

                const label = document.createElement("span");
                label.className = "max-w-[54px] truncate font-mono text-[9px]";
                label.style.color = "var(--text-muted)";
                label.textContent = `#${t.id}`;

                col.appendChild(barsWrap);
                col.appendChild(label);
                chartLinesTrend.appendChild(col);
            });
        }

        chartLanguages.replaceChildren();
        const langs = analytics.languages || [];
        if (langs.length === 0) {
            const p = document.createElement("p");
            p.className = "py-6 text-center text-xs opacity-60";
            p.textContent = "Detected languages and manifest types appear here.";
            chartLanguages.appendChild(p);
        } else {
            const maxCount = Math.max(1, ...langs.map((l) => l.count));
            langs.forEach((lang) => {
                const row = document.createElement("div");
                row.className = "space-y-1";

                const header = document.createElement("div");
                header.className = "flex justify-between text-[11px]";

                const nameSpan = document.createElement("span");
                nameSpan.className = "font-semibold";
                nameSpan.textContent = lang.name;

                const countSpan = document.createElement("span");
                countSpan.className = "font-mono text-[#d5a3aa]";
                countSpan.textContent = `${lang.count}`;

                header.appendChild(nameSpan);
                header.appendChild(countSpan);

                const track = document.createElement("div");
                track.className = "h-2 w-full overflow-hidden rounded-full bg-[#3a1623]/70";

                const fill = document.createElement("div");
                fill.className = "h-full rounded-full bg-gradient-to-r from-[#7c3749] to-[#d5a3aa]";
                fill.style.width = `${Math.round((lang.count / maxCount) * 100)}%`;

                track.appendChild(fill);
                row.appendChild(header);
                row.appendChild(track);
                chartLanguages.appendChild(row);
            });
        }
    }

    return {
        renderConfidenceRing,
        renderAnalyticsCharts,
    };
})();