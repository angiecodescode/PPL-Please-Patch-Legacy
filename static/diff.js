window.PPLDiff = (() => {
    function renderLineNumberedCode(container, rawCode, lineCountEl) {
        container.replaceChildren();
        const normalized = (rawCode || "").replace(/\r\n/g, "\n");
        const lines = normalized.split("\n");
        lineCountEl.textContent = `${lines.length} ${lines.length === 1 ? "line" : "lines"}`;

        const fragment = document.createDocumentFragment();
        lines.forEach((lineText, idx) => {
            const row = document.createElement("div");
            row.className = "flex items-start rounded px-1 hover:bg-[#3a1623]/45";

            const numSpan = document.createElement("span");
            numSpan.className = "w-10 shrink-0 select-none pr-3 text-right text-[11px] text-[#b58994]/50";
            numSpan.textContent = String(idx + 1);

            const codeSpan = document.createElement("span");
            codeSpan.className = "whitespace-pre text-[#faecef]";
            codeSpan.textContent = lineText.length > 0 ? lineText : " ";

            row.appendChild(numSpan);
            row.appendChild(codeSpan);
            fragment.appendChild(row);
        });

        container.appendChild(fragment);
    }

    function computeLineDiff(beforeText, afterText) {
        const a = (beforeText || "").replace(/\r\n/g, "\n").split("\n");
        const b = (afterText || "").replace(/\r\n/g, "\n").split("\n");
        if (a.length * b.length > 400_000) return null;

        const m = a.length;
        const n = b.length;
        const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));

        for (let i = m - 1; i >= 0; i--) {
            for (let j = n - 1; j >= 0; j--) {
                if (a[i] === b[j]) {
                    dp[i][j] = dp[i + 1][j + 1] + 1;
                } else {
                    dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
                }
            }
        }

        const ops = [];
        let i = 0;
        let j = 0;
        while (i < m && j < n) {
            if (a[i] === b[j]) {
                ops.push({ type: "same", text: a[i], oldLine: i + 1, newLine: j + 1 });
                i++;
                j++;
            } else if (dp[i + 1][j] >= dp[i][j + 1]) {
                ops.push({ type: "del", text: a[i], oldLine: i + 1, newLine: null });
                i++;
            } else {
                ops.push({ type: "add", text: b[j], oldLine: null, newLine: j + 1 });
                j++;
            }
        }
        while (i < m) {
            ops.push({ type: "del", text: a[i], oldLine: i + 1, newLine: null });
            i++;
        }
        while (j < n) {
            ops.push({ type: "add", text: b[j], oldLine: null, newLine: j + 1 });
            j++;
        }
        return ops;
    }

    function renderDiffView(diffContent, beforeText, afterText) {
        diffContent.replaceChildren();
        const ops = computeLineDiff(beforeText, afterText);
        if (ops === null) {
            const p = document.createElement("p");
            p.className = "p-4 text-xs text-[#cc959f]";
            p.textContent = "File too large for inline LCS diffing. use the Side by Side view.";
            diffContent.appendChild(p);
            return;
        }

        const fragment = document.createDocumentFragment();
        ops.forEach((op) => {
            const row = document.createElement("div");
            let rowBg = "";
            let prefix = " ";
            let textColor = "text-[#f2dde0]/85";

            if (op.type === "del") {
                rowBg = "bg-rose-500/15";
                prefix = "-";
                textColor = "text-rose-200";
            } else if (op.type === "add") {
                rowBg = "bg-emerald-500/15";
                prefix = "+";
                textColor = "text-emerald-200";
            }

            row.className = `flex items-start px-2 ${rowBg}`;

            const oldNum = document.createElement("span");
            oldNum.className = "w-9 shrink-0 select-none pr-2 text-right text-[11px] text-[#b58994]/40";
            oldNum.textContent = op.oldLine !== null ? String(op.oldLine) : "";

            const newNum = document.createElement("span");
            newNum.className = "w-9 shrink-0 select-none pr-2 text-right text-[11px] text-[#b58994]/40";
            newNum.textContent = op.newLine !== null ? String(op.newLine) : "";

            const sign = document.createElement("span");
            sign.className = `w-5 shrink-0 select-none font-bold ${textColor}`;
            sign.textContent = prefix;

            const codeSpan = document.createElement("span");
            codeSpan.className = `whitespace-pre ${textColor}`;
            codeSpan.textContent = op.text.length > 0 ? op.text : " ";

            row.appendChild(oldNum);
            row.appendChild(newNum);
            row.appendChild(sign);
            row.appendChild(codeSpan);
            fragment.appendChild(row);
        });
        diffContent.appendChild(fragment);
    }

    function setupSyncScroll(sourceEl, targetEl, syncCheckbox, scrollState) {
        sourceEl.addEventListener("scroll", () => {
            if (!syncCheckbox.checked || scrollState.isSyncingScroll) return;
            scrollState.isSyncingScroll = true;
            const sourceMaxY = sourceEl.scrollHeight - sourceEl.clientHeight;
            const targetMaxY = targetEl.scrollHeight - targetEl.clientHeight;
            if (sourceMaxY > 0 && targetMaxY > 0) {
                targetEl.scrollTop = (sourceEl.scrollTop / sourceMaxY) * targetMaxY;
            }
            targetEl.scrollLeft = sourceEl.scrollLeft;
            window.requestAnimationFrame(() => {
                scrollState.isSyncingScroll = false;
            });
        });
    }

    return {
        renderLineNumberedCode,
        computeLineDiff,
        renderDiffView,
        setupSyncScroll,
    };
})();