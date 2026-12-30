import { waitForPreact } from './utils.js';
import { hasActiveIssueFilters } from './issue_filter_state.mjs';
import { getFeedbackPopup } from './FeedbackPopup.js';
import { getSendToAgentButton } from './SendToAgentButton.js';
import { renderIcon } from './icons.js';

const HOVER_OPEN_DELAY_MS = 300;
const HOVER_CLOSE_DELAY_MS = 300;

function sortByCountDesc(items, getLabel) {
    return [...items].sort((a, b) => b.count - a.count || getLabel(a).localeCompare(getLabel(b)));
}

function getColumnCountFromWidth() {
    if (typeof window === 'undefined') return 2;
    return window.innerWidth >= 768 ? 2 : 1;
}

function balanceIntoColumns(items, colCount, getWeight) {
    const effectiveCols = Math.max(1, Math.min(colCount, items.length));
    const columns = Array.from({ length: effectiveCols }, () => []);
    const weights = new Array(effectiveCols).fill(0);

    items.forEach((item) => {
        let minIdx = 0;
        for (let i = 1; i < effectiveCols; i++) {
            if (weights[i] < weights[minIdx]) {
                minIdx = i;
            }
        }
        columns[minIdx].push(item);
        weights[minIdx] += getWeight(item);
    });

    return columns;
}

function renderSourceSection(html, tools, colCount, onToggleFilter, onToggleTools) {
    if (!tools || tools.length === 0) return null;

    const aiOption = tools.find((t) => t.value === 'ai');
    const staticTools = tools.filter((t) => t.value !== 'ai');
    if (staticTools.length === 0) return null;

    const groupsMap = new Map();
    staticTools.forEach((tool) => {
        const cat = String(tool.category || '').trim() || 'SAST Tools';
        const group = groupsMap.get(cat) || { category: cat, count: 0, tools: [] };
        group.count += tool.count;
        group.tools.push(tool);
        groupsMap.set(cat, group);
    });

    const orderedCategories = sortByCountDesc(
        [...groupsMap.values()].map((group) => ({
            ...group,
            tools: sortByCountDesc(group.tools, (t) => t.label),
        })),
        (g) => g.category
    );

    const totalStaticCount = staticTools.reduce((acc, t) => acc + t.count, 0);
    const isAllStaticActive = staticTools.length > 0 && staticTools.every((t) => t.active);
    const isAnyStaticActive = staticTools.some((t) => t.active);

    const toggleGroupTools = (groupTools, targetState) => {
        const values = groupTools.map((t) => t.value);
        if (onToggleTools) {
            onToggleTools(values, targetState);
            return;
        }
        groupTools.forEach((t) => {
            if (t.active !== targetState) {
                onToggleFilter('tool', t.value);
            }
        });
    };

    const sastColumns = balanceIntoColumns(orderedCategories, colCount, (g) => 2 + g.tools.length);

    return html`
        <div class="issue-filter-group issue-filter-tree-group">
            <span class="issue-filter-group-label">Source</span>
            <div class="issue-source-tree">
                ${aiOption && html`
                    <div class="issue-filter-chip-row">
                        <button
                            class="issue-filter-chip issue-source-root-chip ${aiOption.active ? 'active' : ''}"
                            onClick=${() => onToggleFilter('tool', 'ai')}
                            aria-pressed=${aiOption.active ? 'true' : 'false'}
                            title=${aiOption.active ? 'Disable AI Review comments' : 'Enable AI Review comments'}
                        >
                            <span class="issue-filter-chip-label">AI Review</span>
                            <span class="issue-filter-chip-count">${aiOption.count}</span>
                        </button>
                    </div>
                `}
                <div class="issue-static-tools-section">
                    <div class="issue-filter-chip-row">
                        <button
                            class="issue-filter-chip issue-source-root-chip ${isAllStaticActive ? 'active' : isAnyStaticActive ? 'partial' : ''}"
                            onClick=${() => toggleGroupTools(staticTools, !isAllStaticActive)}
                            aria-pressed=${isAllStaticActive ? 'true' : 'false'}
                            title=${isAllStaticActive ? 'Disable all SAST tools' : 'Enable all SAST tools'}
                        >
                            <span class="issue-filter-chip-label">SAST Tools</span>
                            <span class="issue-filter-chip-count">${totalStaticCount}</span>
                        </button>
                    </div>
                    <div
                        class="issue-balanced-columns issue-sast-indent"
                        style="grid-template-columns: repeat(${sastColumns.length}, minmax(0, 1fr));"
                    >
                        ${sastColumns.map((col, colIdx) => html`
                            <div key=${colIdx} class="issue-column-stack">
                                ${col.map((catGroup) => {
                                    const isCatAllActive = catGroup.tools.every((t) => t.active);
                                    const isCatAnyActive = catGroup.tools.some((t) => t.active);
                                    return html`
                                        <div key=${catGroup.category} class="issue-category-branch">
                                            <button
                                                class="issue-filter-chip issue-category-chip ${isCatAllActive ? 'active' : isCatAnyActive ? 'partial' : ''}"
                                                onClick=${() => toggleGroupTools(catGroup.tools, !isCatAllActive)}
                                                aria-pressed=${isCatAllActive ? 'true' : 'false'}
                                                title="Toggle all ${catGroup.category} tools"
                                            >
                                                <span class="issue-filter-chip-label">${catGroup.category}</span>
                                                <span class="issue-filter-chip-count">${catGroup.count}</span>
                                            </button>
                                            <div class="issue-subcategory-tree">
                                                ${catGroup.tools.map((tool) => html`
                                                    <button
                                                        key=${tool.value}
                                                        class="issue-filter-subchip ${tool.active ? 'active' : ''}"
                                                        onClick=${() => onToggleFilter('tool', tool.value)}
                                                        aria-pressed=${tool.active ? 'true' : 'false'}
                                                        title="Toggle ${tool.label}"
                                                    >
                                                        <span class="issue-filter-chip-label">${tool.label}</span>
                                                        <span class="issue-filter-chip-count">${tool.count}</span>
                                                    </button>
                                                `)}
                                            </div>
                                        </div>
                                    `;
                                })}
                            </div>
                        `)}
                    </div>
                </div>
            </div>
        </div>
    `;
}

function renderFacetSection(html, title, field, options, onToggleFilter) {
    if (!options || options.length === 0) {
        return null;
    }

    return html`
        <div class="issue-filter-group">
            <span class="issue-filter-group-label">${title}</span>
            <div class="issue-filter-chip-row">
                ${options.map((option) => html`
                    <button
                        class="issue-filter-chip ${field === 'severity' ? `severity-${option.value}` : ''} ${option.active ? 'active' : ''}"
                        onClick=${() => onToggleFilter(field, option.value)}
                        aria-pressed=${option.active ? 'true' : 'false'}
                        title="Toggle ${title.toLowerCase()} ${option.label}"
                    >
                        <span class="issue-filter-chip-label">${option.label}</span>
                        <span class="issue-filter-chip-count">${option.count}</span>
                    </button>
                `)}
            </div>
        </div>
    `;
}

function renderCategoryTree(html, categoryGroups, colCount, onToggleFilter) {
    if (!categoryGroups || categoryGroups.length === 0) {
        return null;
    }

    const orderedGroups = sortByCountDesc(
        categoryGroups.map((group) => ({
            ...group,
            subcategories: sortByCountDesc(group.subcategories || [], (s) => s.label),
        })),
        (g) => g.label
    );
    const categoryColumns = balanceIntoColumns(
        orderedGroups,
        colCount,
        (g) => 2 + Math.ceil((g.subcategories?.length || 0) / 3)
    );

    return html`
        <div class="issue-filter-group issue-filter-tree-group">
            <span class="issue-filter-group-label">Classification</span>
            <div
                class="issue-balanced-columns"
                style="grid-template-columns: repeat(${categoryColumns.length}, minmax(0, 1fr));"
            >
                ${categoryColumns.map((col, colIdx) => html`
                    <div key=${colIdx} class="issue-column-stack">
                        ${col.map((group) => {
                            const hasSubs = group.subcategories && group.subcategories.length > 0;
                            const isAllSubsActive = !hasSubs || group.subcategories.every((s) => s.active);
                            const isAnySubActive = !hasSubs || group.subcategories.some((s) => s.active);
                            const isCatActive = group.active && isAnySubActive;
                            return html`
                                <div key=${group.value} class="issue-category-branch ${isCatActive ? 'active' : ''}">
                                    <button
                                        class="issue-filter-chip issue-category-chip ${!isCatActive ? '' : isAllSubsActive ? 'active' : 'partial'}"
                                        onClick=${() => onToggleFilter('category', group.value)}
                                        aria-pressed=${isCatActive ? 'true' : 'false'}
                                        title="Toggle main category ${group.label}"
                                    >
                                        <span class="issue-filter-chip-label">${group.label}</span>
                                        <span class="issue-filter-chip-count">${group.count}</span>
                                    </button>
                                    ${hasSubs && html`
                                        <div class="issue-subcategory-tree">
                                            ${group.subcategories.map((subcategory) => html`
                                                <button
                                                    key=${subcategory.value}
                                                    class="issue-filter-subchip ${subcategory.active ? 'active' : ''}"
                                                    onClick=${() => onToggleFilter('subcategory', subcategory.value)}
                                                    aria-pressed=${subcategory.active ? 'true' : 'false'}
                                                    title="Toggle subcategory ${subcategory.label}"
                                                >
                                                    <span class="issue-filter-chip-label">${subcategory.label}</span>
                                                    <span class="issue-filter-chip-count">${subcategory.count}</span>
                                                </button>
                                            `)}
                                        </div>
                                    `}
                                </div>
                            `;
                        })}
                    </div>
                `)}
            </div>
        </div>
    `;
}

export async function createIssueFilterBar() {
    const { html, useEffect, useLayoutEffect, useRef, useState } = await waitForPreact();
    const FeedbackPopup = await getFeedbackPopup();
    const SendToAgentButton = await getSendToAgentButton();

    return function IssueFilterBar({
        issueFilters,
        filterOptions,
        categoryGroups,
        filterCounts,
        filterSummary,
        onToggleFilter,
        onToggleTools,
        onResetFilters,
        onCopyVisibleIssues,
        copyFeedbackStatus,
        copyFeedbackMessage,
        onSendToAgent,
        visibleCount,
        prVote,
        onVote,
    }) {
        const [openMode, setOpenMode] = useState(null); // 'hover' | 'click' | null
        const [suppressHover, setSuppressHover] = useState(false);
        const [hasMoreBelow, setHasMoreBelow] = useState(false);
        const [colCount, setColCount] = useState(getColumnCountFromWidth);
        const detailsInnerRef = useRef(null);
        const hoverOpenTimerRef = useRef(null);
        const hoverCloseTimerRef = useRef(null);

        const isPinnedOpen = openMode !== null;
        const isClickOpen = openMode === 'click';

        const clearHoverOpenTimer = () => {
            if (hoverOpenTimerRef.current !== null) {
                window.clearTimeout(hoverOpenTimerRef.current);
                hoverOpenTimerRef.current = null;
            }
        };

        const clearHoverCloseTimer = () => {
            if (hoverCloseTimerRef.current !== null) {
                window.clearTimeout(hoverCloseTimerRef.current);
                hoverCloseTimerRef.current = null;
            }
        };

        const clearHoverTimers = () => {
            clearHoverOpenTimer();
            clearHoverCloseTimer();
        };

        useEffect(() => {
            const onResize = () => setColCount(getColumnCountFromWidth());
            window.addEventListener('resize', onResize);
            return () => {
                window.removeEventListener('resize', onResize);
                clearHoverTimers();
            };
        }, []);

        useEffect(() => {
            if (!isPinnedOpen) return;
            const onKeyDown = (e) => {
                if (e.key === 'Escape') {
                    clearHoverTimers();
                    setOpenMode(null);
                    setSuppressHover(true);
                }
            };
            document.addEventListener('keydown', onKeyDown);
            return () => document.removeEventListener('keydown', onKeyDown);
        }, [isPinnedOpen]);

        const computeHasMoreBelow = () => {
            const scroller = detailsInnerRef.current;
            if (!scroller || !isPinnedOpen) return false;
            const remaining = scroller.scrollHeight - (scroller.scrollTop + scroller.clientHeight);
            return scroller.scrollHeight > scroller.clientHeight + 4 && remaining > 8;
        };

        const syncHasMoreBelow = () => {
            const next = computeHasMoreBelow();
            setHasMoreBelow((prev) => (prev === next ? prev : next));
        };

        useLayoutEffect(() => {
            syncHasMoreBelow();
        }, [isPinnedOpen, filterOptions, categoryGroups]);

        useEffect(() => {
            if (!isPinnedOpen) {
                setHasMoreBelow(false);
                return;
            }
            let rafId = null;
            const syncScrollMore = () => {
                if (rafId !== null) {
                    cancelAnimationFrame(rafId);
                }
                rafId = requestAnimationFrame(() => {
                    rafId = null;
                    syncHasMoreBelow();
                });
            };
            syncScrollMore();
            window.addEventListener('resize', syncScrollMore);
            let observer;
            if (typeof ResizeObserver !== 'undefined' && detailsInnerRef.current) {
                observer = new ResizeObserver(syncScrollMore);
                observer.observe(detailsInnerRef.current);
            }
            return () => {
                if (rafId !== null) {
                    cancelAnimationFrame(rafId);
                }
                window.removeEventListener('resize', syncScrollMore);
                observer?.disconnect();
            };
        }, [isPinnedOpen]);

        if (!filterCounts || filterCounts.total === 0) {
            return null;
        }

        const openFilters = (mode) => {
            clearHoverTimers();
            setOpenMode(mode);
            setSuppressHover(false);
        };

        const closeFilters = (target) => {
            clearHoverTimers();
            setOpenMode(null);
            setSuppressHover(true);
            target?.blur?.();
        };

        const handleMouseEnter = () => {
            clearHoverCloseTimer();
            if (isPinnedOpen || suppressHover) return;
            clearHoverOpenTimer();
            hoverOpenTimerRef.current = window.setTimeout(() => {
                hoverOpenTimerRef.current = null;
                openFilters('hover');
            }, HOVER_OPEN_DELAY_MS);
        };

        const handleMouseLeave = () => {
            clearHoverOpenTimer();
            setSuppressHover(false);
            if (openMode === 'hover') {
                clearHoverCloseTimer();
                hoverCloseTimerRef.current = window.setTimeout(() => {
                    hoverCloseTimerRef.current = null;
                    setOpenMode((prev) => (prev === 'hover' ? null : prev));
                }, HOVER_CLOSE_DELAY_MS);
            }
        };

        const handleToggleOpen = (e) => {
            if (!isClickOpen) {
                openFilters('click');
                return;
            }
            closeFilters(e.currentTarget);
        };

        const handleScrollMore = () => {
            const scroller = detailsInnerRef.current;
            if (!scroller) return;
            const step = Math.max(160, Math.round(scroller.clientHeight * 0.7));
            if (typeof scroller.scrollBy === 'function') {
                scroller.scrollBy({ top: step, behavior: 'smooth' });
            } else {
                scroller.scrollTop += step;
            }
        };

        const hasActiveFilters = hasActiveIssueFilters(issueFilters);
        const filterLabel = filterCounts.visible === filterCounts.total
            ? `${filterCounts.total} issues visible`
            : `${filterCounts.visible} of ${filterCounts.total} visible`;
        const buttonState = copyFeedbackStatus && copyFeedbackStatus !== 'idle' ? copyFeedbackStatus : '';
        const buttonLabel = copyFeedbackStatus === 'success'
            ? 'Copied!'
            : copyFeedbackStatus === 'empty'
                ? 'No Visible Issues'
                : copyFeedbackStatus === 'error'
                    ? 'Copy Failed'
                    : 'Copy Visible Issues';

        return html`
            <div
                data-issue-filter-bar
                onMouseEnter=${handleMouseEnter}
                onMouseLeave=${handleMouseLeave}
                class="issue-filter-bar ${isClickOpen ? 'expanded' : ''} ${openMode === 'hover' ? 'hover-open' : ''} ${suppressHover ? 'suppress-hover' : ''}"
            >
                <div class="issue-filter-main-row">
                    <div class="issue-filter-summary-block issue-filter-summary-block-collapsed">
                        <span class="issue-filter-title">Issue Filters</span>
                        <span class="issue-filter-summary-text">${filterLabel}</span>
                        ${filterSummary && filterSummary.length > 0 && html`
                            <span class="issue-filter-active-count">${filterSummary.length} active</span>
                        `}
                    </div>
                    <div class="issue-filter-toolbar-actions">
                        <button
                            class="issue-filter-expand-btn ${isClickOpen ? 'active' : ''}"
                            onClick=${handleToggleOpen}
                            onMouseEnter=${clearHoverOpenTimer}
                            aria-expanded=${isClickOpen ? 'true' : 'false'}
                            title=${isClickOpen ? 'Hide filter options' : 'Open filter options'}
                        >
                            ${renderIcon(html, 'filter', { size: 13 })}
                            <span class="btn-label">${isClickOpen ? 'Hide Filters' : 'Open Filters'}</span>
                        </button>
                        ${hasActiveFilters && html`
                            <button class="issue-filter-reset-btn" onClick=${onResetFilters} title="Reset all issue filters">
                                ${renderIcon(html, 'x', { size: 13 })}
                                <span class="btn-label">Reset Filters</span>
                            </button>
                        `}
                        <div class="issue-filter-votes">
                            <${FeedbackPopup}
                                type="up"
                                vote=${prVote}
                                onVote=${onVote}
                                visibilityKey="__pr_level__"
                                sourceType="pr_level"
                            />
                            <${FeedbackPopup}
                                type="down"
                                vote=${prVote}
                                onVote=${onVote}
                                visibilityKey="__pr_level__"
                                sourceType="pr_level"
                            />
                        </div>
                        <div class="copy-visible-wrapper issue-filter-copy-actions">
                            <button
                                class="btn btn-primary copy-visible-btn ${buttonState}"
                                onClick=${onCopyVisibleIssues}
                                title="Copy all visible issues to clipboard"
                            >
                                ${renderIcon(html, buttonLabel === 'Copied!' ? 'copied' : 'copyLogs')}
                                <span class="btn-label">${buttonLabel}</span>
                            </button>
                            <${SendToAgentButton}
                                visibleCount=${visibleCount}
                                onSendToAgent=${onSendToAgent}
                            />
                            ${copyFeedbackMessage && html`
                                <div class="copy-feedback copy-feedback-${copyFeedbackStatus}" role="status" aria-live="polite">
                                    ${copyFeedbackMessage}
                                </div>
                            `}
                        </div>
                    </div>
                </div>
                <div class="issue-filter-secondary-row">
                    <div class="issue-filter-quick-row">
                        <span class="issue-filter-quick-label">Severity</span>
                        <div class="issue-filter-chip-row issue-filter-chip-row-compact">
                            ${(filterOptions?.severities || []).map((option) => html`
                                <button
                                    class="issue-filter-chip issue-filter-chip-compact severity-${option.value} ${option.active ? 'active' : ''}"
                                    onClick=${() => onToggleFilter('severity', option.value)}
                                    aria-pressed=${option.active ? 'true' : 'false'}
                                    title="Toggle severity ${option.label}"
                                >
                                    <span class="issue-filter-chip-label">${option.label}</span>
                                    <span class="issue-filter-chip-count">${option.count}</span>
                                </button>
                            `)}
                        </div>
                    </div>
                </div>
                <div class="issue-filter-details ${isPinnedOpen ? 'open' : ''}">
                    <div
                        ref=${detailsInnerRef}
                        onScroll=${syncHasMoreBelow}
                        class="issue-filter-details-inner"
                    >
                        <div class="issue-filter-groups">
                            ${renderFacetSection(html, 'Confidence', 'confidence', filterOptions?.confidences, onToggleFilter)}
                            ${renderFacetSection(html, 'Type', 'type', filterOptions?.types, onToggleFilter)}
                            ${renderCategoryTree(html, categoryGroups, colCount, onToggleFilter)}
                            ${renderSourceSection(html, filterOptions?.tools, colCount, onToggleFilter, onToggleTools)}
                        </div>
                        <div class="issue-filter-details-footer">
                            <button
                                type="button"
                                class="issue-filter-collapse-btn"
                                onClick=${(e) => closeFilters(e.currentTarget)}
                            >
                                Collapse Filters
                            </button>
                        </div>
                    </div>
                    ${isPinnedOpen && hasMoreBelow && html`
                        <div class="issue-filter-more-overlay">
                            <button
                                type="button"
                                class="issue-filter-more-btn"
                                onClick=${handleScrollMore}
                            >
                                <span>More filters</span>
                                <span aria-hidden="true">▾</span>
                            </button>
                        </div>
                    `}
                </div>
            </div>
        `;
    };
}

let IssueFilterBarComponent = null;
export async function getIssueFilterBar() {
    if (!IssueFilterBarComponent) {
        IssueFilterBarComponent = await createIssueFilterBar();
    }
    return IssueFilterBarComponent;
}
