import { createDefaultIssueFilters, normalizeSeverity } from './issue_filter_model.mjs';

const STATIC_SAST_CATEGORIES = [
    { id: 4, parentId: 3, key: 'api & schemas', label: 'API & Schemas' },
    { id: 7, parentId: 3, key: 'ci/cd pipeline', label: 'CI/CD Pipeline' },
    { id: 9, parentId: 3, key: 'code quality', label: 'Code Quality' },
    { id: 13, parentId: 3, key: 'dependency vulnerabilities', label: 'Dependency Vulnerabilities' },
    { id: 16, parentId: 3, key: 'infrastructure & iac', label: 'Infrastructure & IaC' },
    { id: 19, parentId: 3, key: 'secret scanning', label: 'Secret Scanning' },
    { id: 23, parentId: 3, key: 'security scanning', label: 'Security Scanning' },
];

const STATIC_SAST_TOOLS = [
    { id: 5, parentId: 4, key: 'openapi', label: 'openapi' },
    { id: 6, parentId: 4, key: 'spectral', label: 'spectral' },
    { id: 8, parentId: 7, key: 'actionlint', label: 'actionlint' },
    { id: 10, parentId: 9, key: 'eslint', label: 'eslint' },
    { id: 11, parentId: 9, key: 'golangci-lint', label: 'golangci-lint' },
    { id: 12, parentId: 9, key: 'ruff', label: 'ruff' },
    { id: 14, parentId: 13, key: 'osv', label: 'osv' },
    { id: 15, parentId: 13, key: 'trivy', label: 'trivy' },
    { id: 17, parentId: 16, key: 'hadolint', label: 'hadolint' },
    { id: 18, parentId: 16, key: 'tfsec', label: 'tfsec' },
    { id: 20, parentId: 19, key: 'detect-secrets', label: 'detect-secrets' },
    { id: 21, parentId: 19, key: 'gitleaks', label: 'gitleaks' },
    { id: 22, parentId: 19, key: 'trufflehog', label: 'trufflehog' },
    { id: 24, parentId: 23, key: 'bandit', label: 'bandit' },
    { id: 25, parentId: 23, key: 'semgrep', label: 'semgrep' },
];

const STATIC_SEVERITY_NODES = [
    { id: 31, parentId: 30, key: 'critical', label: 'Critical' },
    { id: 32, parentId: 30, key: 'warning', label: 'Warning' },
    { id: 33, parentId: 30, key: 'info', label: 'Info' },
];

const STATIC_CONFIDENCE_NODES = [
    { id: 35, parentId: 34, key: 'high', label: 'High' },
    { id: 36, parentId: 34, key: 'medium', label: 'Medium' },
    { id: 37, parentId: 34, key: 'low', label: 'Low' },
];

const STATIC_TYPE_NODES = [
    { id: 39, parentId: 38, key: 'bug', label: 'Bug' },
    { id: 40, parentId: 38, key: 'risk', label: 'Risk' },
    { id: 41, parentId: 38, key: 'optimization', label: 'Optimization' },
    { id: 42, parentId: 38, key: 'code smell', label: 'Code Smell' },
    { id: 43, parentId: 38, key: 'best practice', label: 'Best Practice' },
    { id: 44, parentId: 38, key: 'technical debt', label: 'Technical Debt' },
];

const STATIC_CLASSIFICATION_DEFS = [
    {
        id: 61,
        label: 'Security',
        subcategories: [
            'Authentication', 'Authorization', 'Secrets Management', 'Input Validation',
            'Injection Vulnerabilities', 'Cryptography', 'Dependency Vulnerabilities',
            'Data Exposure', 'Session Management', 'Security Logging & Auditing',
        ],
    },
    {
        id: 72,
        label: 'Reliability',
        subcategories: [
            'Error Handling', 'Fault Tolerance', 'Retry Logic', 'Timeout Management',
            'Resilience Patterns', 'Availability Risks', 'Data Integrity', 'Race Conditions',
            'Resource Cleanup', 'Failure Recovery',
        ],
    },
    {
        id: 83,
        label: 'Correctness',
        subcategories: [
            'Logic Errors', 'Edge Cases', 'Data Validation', 'State Management',
            'Concurrency Bugs', 'Business Rule Violations', 'Numerical Accuracy',
            'Null Handling', 'Type Safety', 'API Contract Violations',
        ],
    },
    {
        id: 94,
        label: 'Performance',
        subcategories: [
            'Database Efficiency', 'Algorithmic Complexity', 'Memory Usage', 'CPU Utilization',
            'Network Efficiency', 'Caching', 'Concurrency', 'Resource Contention',
            'Rendering Performance', 'Startup Performance',
        ],
    },
    {
        id: 105,
        label: 'Scalability',
        subcategories: [
            'Horizontal Scaling', 'Vertical Scaling', 'Distributed Systems', 'Load Balancing',
            'Capacity Planning', 'Bottleneck Risks', 'Concurrency Limits',
            'Service Growth Constraints', 'Database Scaling', 'Queue Backpressure',
        ],
    },
    {
        id: 116,
        label: 'Compliance & Governance',
        subcategories: [
            'Privacy', 'Regulatory Compliance', 'Auditability', 'Data Retention',
            'Data Residency', 'Licensing', 'Policy Enforcement', 'Access Controls',
            'Change Management', 'Governance Standards',
        ],
    },
    {
        id: 127,
        label: 'Maintainability',
        subcategories: [
            'Code Complexity', 'Readability', 'Documentation', 'Code Duplication', 'Dead Code',
            'Naming Quality', 'Testability', 'Technical Debt', 'Refactoring Opportunities',
            'Configuration Management', 'UI/UX', 'Accessibility',
        ],
    },
    {
        id: 140,
        label: 'Architecture',
        subcategories: [
            'Separation of Concerns', 'Modularity', 'Coupling', 'Cohesion',
            'Layering Violations', 'Dependency Management', 'Service Boundaries',
            'Domain Modeling', 'API Design', 'Extensibility',
        ],
    },
    {
        id: 151,
        label: 'Developer Experience',
        subcategories: [
            'Testing', 'CI/CD', 'Build System', 'Local Development', 'Debuggability',
            'Observability', 'Deployment Process', 'Automation', 'Developer Tooling',
            'Documentation Quality', 'UI/UX', 'Accessibility',
        ],
    },
    {
        id: 164,
        label: 'Cost',
        subcategories: [
            'Cloud Resource Waste', 'Infrastructure Overprovisioning', 'Storage Optimization',
            'Database Cost Optimization', 'Excessive API Usage', 'Third-Party Service Costs',
            'Redundant Computation', 'LLM Token Consumption', 'Caching Opportunities',
            'Data Transfer Costs',
        ],
    },
];

const TOOL_ID_BY_KEY = new Map(STATIC_SAST_TOOLS.map((t) => [t.key, t.id]));
const SAST_CAT_ID_BY_KEY = new Map(STATIC_SAST_CATEGORIES.map((c) => [c.key, c.id]));
const SEV_ID_BY_KEY = new Map(STATIC_SEVERITY_NODES.map((s) => [s.key, s.id]));
const CONF_ID_BY_KEY = new Map(STATIC_CONFIDENCE_NODES.map((c) => [c.key, c.id]));
const TYPE_ID_BY_KEY = new Map(STATIC_TYPE_NODES.map((t) => [t.key, t.id]));

const CAT_ID_BY_KEY = new Map();
const SUB_ID_BY_CAT_AND_KEY = new Map();
for (const cat of STATIC_CLASSIFICATION_DEFS) {
    const catKey = cat.label.toLowerCase();
    CAT_ID_BY_KEY.set(catKey, cat.id);
    cat.subcategories.forEach((sub, offset) => {
        SUB_ID_BY_CAT_AND_KEY.set(`${catKey}|${sub.toLowerCase()}`, cat.id + 1 + offset);
    });
}

function buildFlatGroupNode(id, key, label, defs, nodeComments) {
    return {
        id,
        key,
        label,
        children: defs.map((d) => ({
            id: d.id,
            parent_id: id,
            key: d.key,
            label: d.label,
            comments: nodeComments.get(d.id),
        })),
    };
}

function aggregateTreeComments(node) {
    if (!node.children || node.children.length === 0) {
        return node.comments || [];
    }
    const seen = new Set(node.comments || []);
    for (const child of node.children) {
        for (const idx of aggregateTreeComments(child)) {
            seen.add(idx);
        }
    }
    const merged = Array.from(seen).sort((a, b) => a - b);
    node.comments = merged;
    return merged;
}

/**
 * Builds the stable numeric filter tree (IDs 1-174+) from review comments.
 * Unknown tool names are deterministically assigned IDs 175+.
 */
export function buildFilterTreeFromComments(comments) {
    const nodeComments = new Map();
    const addComment = (nodeId, idx) => {
        const list = nodeComments.get(nodeId);
        if (list) list.push(idx);
        else nodeComments.set(nodeId, [idx]);
    };

    let nextDynamicId = 175;
    const extraTools = new Map();
    const extraToolsOrder = [];

    (comments || []).forEach((c, i) => {
        if (!c) return;

        const tn = String(c.ToolName ?? c.tool_name ?? '').trim().toLowerCase();
        if (tn) {
            const staticId = TOOL_ID_BY_KEY.get(tn);
            if (staticId !== undefined) {
                addComment(staticId, i);
            } else {
                let def = extraTools.get(tn);
                if (!def) {
                    let parentId = 3;
                    const tc = String(c.ToolCategory ?? c.tool_category ?? '').trim().toLowerCase();
                    if (tc) {
                        const cid = SAST_CAT_ID_BY_KEY.get(tc);
                        if (cid !== undefined) parentId = cid;
                    }
                    const rawName = String(c.ToolName ?? c.tool_name ?? '').trim();
                    def = { id: nextDynamicId++, parentId, key: tn, label: rawName };
                    extraTools.set(tn, def);
                    extraToolsOrder.push(tn);
                }
                addComment(def.id, i);
            }
        } else if (String(c.Source ?? c.source ?? '').trim().toLowerCase() === 'tool') {
            addComment(3, i);
        } else {
            addComment(2, i);
        }

        const sevId = SEV_ID_BY_KEY.get(normalizeSeverity(c.Severity ?? c.severity));
        if (sevId !== undefined) addComment(sevId, i);

        const confId = CONF_ID_BY_KEY.get(String(c.Confidence ?? c.confidence ?? '').trim().toLowerCase());
        if (confId !== undefined) addComment(confId, i);

        const typeId = TYPE_ID_BY_KEY.get(String(c.Type ?? c.type ?? '').trim().toLowerCase());
        if (typeId !== undefined) addComment(typeId, i);

        const catKey = String(c.Category ?? c.category ?? '').trim().toLowerCase();
        const catId = CAT_ID_BY_KEY.get(catKey);
        if (catId !== undefined) {
            const subKey = String(c.Subcategory ?? c.subcategory ?? '').trim().toLowerCase();
            const subId = SUB_ID_BY_CAT_AND_KEY.get(`${catKey}|${subKey}`);
            addComment(subId !== undefined ? subId : catId, i);
        }
    });

    extraToolsOrder.sort();

    const sastChildren = STATIC_SAST_CATEGORIES.map((cat) => {
        const children = STATIC_SAST_TOOLS
            .filter((t) => t.parentId === cat.id)
            .map((tool) => ({
                id: tool.id,
                parent_id: cat.id,
                key: tool.key,
                label: tool.label,
                comments: nodeComments.get(tool.id),
            }));

        for (const key of extraToolsOrder) {
            const extra = extraTools.get(key);
            if (extra.parentId === cat.id) {
                children.push({
                    id: extra.id,
                    parent_id: cat.id,
                    key: extra.key,
                    label: extra.label,
                    comments: nodeComments.get(extra.id),
                });
            }
        }

        return {
            id: cat.id,
            parent_id: 3,
            key: cat.key,
            label: cat.label,
            children,
        };
    });

    for (const key of extraToolsOrder) {
        const extra = extraTools.get(key);
        if (extra.parentId === 3) {
            sastChildren.push({
                id: extra.id,
                parent_id: 3,
                key: extra.key,
                label: extra.label,
                comments: nodeComments.get(extra.id),
            });
        }
    }

    const sourceNode = {
        id: 1,
        key: 'source',
        label: 'Source',
        children: [
            { id: 2, parent_id: 1, key: 'ai', label: 'AI Review', comments: nodeComments.get(2) },
            {
                id: 3,
                parent_id: 1,
                key: 'sast',
                label: 'SAST Tools',
                comments: nodeComments.get(3),
                children: sastChildren,
            },
        ],
    };

    const sevNode = buildFlatGroupNode(30, 'severity', 'Severity', STATIC_SEVERITY_NODES, nodeComments);
    const confNode = buildFlatGroupNode(34, 'confidence', 'Confidence', STATIC_CONFIDENCE_NODES, nodeComments);
    const typeNode = buildFlatGroupNode(38, 'type', 'Type', STATIC_TYPE_NODES, nodeComments);

    const classChildren = STATIC_CLASSIFICATION_DEFS.map((cat) => ({
        id: cat.id,
        parent_id: 60,
        key: cat.label.toLowerCase(),
        label: cat.label,
        comments: nodeComments.get(cat.id),
        children: cat.subcategories.map((sub, offset) => {
            const subId = cat.id + 1 + offset;
            return {
                id: subId,
                parent_id: cat.id,
                key: sub.toLowerCase(),
                label: sub,
                comments: nodeComments.get(subId),
            };
        }),
    }));

    const classNode = {
        id: 60,
        key: 'classification',
        label: 'Classification',
        children: classChildren,
    };

    const tree = [sourceNode, sevNode, confNode, typeNode, classNode];
    for (const root of tree) {
        aggregateTreeComments(root);
    }
    return tree;
}

/**
 * Extracts comments from git-lrc UI files (Hunks[].Lines[].Comments[]) or API files (comments[]).
 */
export function buildFilterTreeFromUIFiles(files) {
    if (!Array.isArray(files) || files.length === 0) return [];
    const comments = [];
    for (const file of files) {
        const direct = file?.Comments || file?.comments;
        if (Array.isArray(direct) && direct.length > 0) {
            comments.push(...direct);
        }
        for (const hunk of (file?.Hunks || file?.hunks || [])) {
            for (const line of (hunk?.Lines || hunk?.lines || [])) {
                if (line?.IsComment && Array.isArray(line?.Comments)) {
                    comments.push(...line.Comments);
                }
            }
        }
    }
    return buildFilterTreeFromComments(comments);
}

const flatTreeCache = new WeakMap();

export function flattenFilterTree(tree) {
    if (!Array.isArray(tree)) {
        return { nodeMap: new Map(), nodeById: new Map(), groupKeyById: new Map(), leafByGroupAndKey: new Map() };
    }
    const cached = flatTreeCache.get(tree);
    if (cached) return cached;

    const nodeMap = new Map();
    const nodeById = new Map();
    const groupKeyById = new Map();
    const leafByGroupAndKey = new Map();

    const walk = (node, rootGroupKey) => {
        nodeById.set(node.id, node);
        groupKeyById.set(node.id, rootGroupKey);
        const set = new Set(node.comments || []);
        if (Array.isArray(node.children)) {
            for (const child of node.children) {
                const childSet = walk(child, rootGroupKey);
                childSet.forEach((idx) => set.add(idx));
            }
        }
        nodeMap.set(node.id, set);
        if (node.id !== 1 && node.id !== 30 && node.id !== 34 && node.id !== 38 && node.id !== 60) {
            leafByGroupAndKey.set(`${rootGroupKey}|${node.key.toLowerCase()}`, node.id);
        }
        return set;
    };

    for (const root of tree) {
        walk(root, root.key.toLowerCase());
    }
    const result = { nodeMap, nodeById, groupKeyById, leafByGroupAndKey };
    flatTreeCache.set(tree, result);
    return result;
}

export function encodeIdsToBase36Bitmask(ids) {
    let mask = BigInt(0);
    for (const id of ids) {
        if (Number.isInteger(id) && id >= 0) {
            mask |= BigInt(1) << BigInt(id);
        }
    }
    return mask === BigInt(0) ? '' : mask.toString(36);
}

export function decodeBase36BitmaskToIds(encoded) {
    const clean = String(encoded || '').trim().toLowerCase();
    if (!clean || !/^[0-9a-z]+$/.test(clean)) return [];
    try {
        let mask = BigInt(0);
        for (const ch of clean) {
            const digit = parseInt(ch, 36);
            if (Number.isNaN(digit)) return [];
            mask = mask * BigInt(36) + BigInt(digit);
        }
        const ids = [];
        let bit = 0;
        while (mask > BigInt(0)) {
            if ((mask & BigInt(1)) === BigInt(1)) {
                ids.push(String(bit));
            }
            mask >>= BigInt(1);
            bit += 1;
        }
        return ids;
    } catch {
        return [];
    }
}

export function encodeFiltersToTreeHide(tree, filters) {
    const { leafByGroupAndKey, nodeById } = flattenFilterTree(tree);
    const disabled = filters?.disabled || {};
    const tokens = [];

    const pushMatched = (groupKey, values) => {
        if (!values) return;
        values.forEach((val) => {
            const id = leafByGroupAndKey.get(`${groupKey}|${String(val).toLowerCase()}`);
            if (id !== undefined) tokens.push(String(id));
        });
    };

    pushMatched('severity', disabled.severities);
    pushMatched('confidence', disabled.confidences);
    pushMatched('type', disabled.types);

    const coveredSubIDs = new Set();
    (disabled.categories || []).forEach((catVal) => {
        const catID = leafByGroupAndKey.get(`classification|${String(catVal).toLowerCase()}`);
        if (catID !== undefined) {
            tokens.push(String(catID));
            const catNode = nodeById.get(catID);
            catNode?.children?.forEach((sub) => coveredSubIDs.add(sub.id));
        }
    });
    (disabled.subcategories || []).forEach((subVal) => {
        const subID = leafByGroupAndKey.get(`classification|${String(subVal).toLowerCase()}`);
        if (subID !== undefined && !coveredSubIDs.has(subID)) {
            tokens.push(String(subID));
        }
    });

    const sastNode = nodeById.get(3);
    const sastToolIDs = [];
    const collectToolLeafs = (n) => {
        if (!n.children || n.children.length === 0) {
            if (n.id !== 3) sastToolIDs.push(n.id);
            return;
        }
        n.children.forEach(collectToolLeafs);
    };
    if (sastNode) collectToolLeafs(sastNode);

    const disabledToolIDs = [];
    (disabled.tools || []).forEach((val) => {
        const id = leafByGroupAndKey.get(`source|${String(val).toLowerCase()}`);
        if (id !== undefined) disabledToolIDs.push(id);
    });

    if (sastToolIDs.length > 0 && sastToolIDs.every((id) => disabledToolIDs.includes(id))) {
        tokens.push('3');
        for (const id of disabledToolIDs) {
            if (!sastToolIDs.includes(id)) tokens.push(String(id));
        }
    } else {
        for (const id of disabledToolIDs) tokens.push(String(id));
    }

    return Array.from(new Set(tokens));
}

export function decodeTreeHideToFilters(tree, tokens) {
    const filters = createDefaultIssueFilters();
    const { nodeById, groupKeyById } = flattenFilterTree(tree);

    const applyNode = (node, groupKey) => {
        if (groupKey === 'severity') {
            if (node.children && node.children.length > 0) {
                node.children.forEach((c) => applyNode(c, groupKey));
            } else {
                filters.disabled.severities.add(node.key.toLowerCase());
            }
            return;
        }
        if (groupKey === 'confidence') {
            if (node.children && node.children.length > 0) {
                node.children.forEach((c) => applyNode(c, groupKey));
            } else {
                filters.disabled.confidences.add(node.key.toLowerCase());
            }
            return;
        }
        if (groupKey === 'type') {
            if (node.children && node.children.length > 0) {
                node.children.forEach((c) => applyNode(c, groupKey));
            } else {
                filters.disabled.types.add(node.key.toLowerCase());
            }
            return;
        }
        if (groupKey === 'classification') {
            if (node.id === 60 && node.children) {
                node.children.forEach((c) => applyNode(c, groupKey));
                return;
            }
            if (node.children && node.children.length > 0) {
                filters.disabled.categories.add(node.key.toLowerCase());
                node.children.forEach((sub) => filters.disabled.subcategories.add(sub.key.toLowerCase()));
            } else {
                filters.disabled.subcategories.add(node.key.toLowerCase());
            }
            return;
        }
        if (groupKey === 'source') {
            if (node.children && node.children.length > 0) {
                node.children.forEach((c) => applyNode(c, groupKey));
            } else {
                filters.disabled.tools.add(node.key.toLowerCase());
            }
        }
    };

    for (const tok of tokens || []) {
        const id = parseInt(tok, 10);
        if (!Number.isFinite(id)) continue;
        const node = nodeById.get(id);
        const groupKey = groupKeyById.get(id);
        if (node && groupKey) {
            applyNode(node, groupKey);
        }
    }

    return filters;
}

export function resolveIssueFiltersFromSearch(search, tree) {
    const params = new URLSearchParams(search || '');
    const raw = params.get('f') || params.get('hide');
    if (!raw || !Array.isArray(tree) || tree.length === 0) {
        return createDefaultIssueFilters();
    }
    const clean = raw.trim();
    if (!clean) return createDefaultIssueFilters();
    const ids = clean.includes(',')
        ? clean.split(',').map((s) => s.trim()).filter(Boolean)
        : decodeBase36BitmaskToIds(clean);
    return decodeTreeHideToFilters(tree, ids);
}

export function buildSearchWithIssueFilters(search, tree, filters) {
    const params = new URLSearchParams(search || '');
    params.delete('f');
    params.delete('hide');
    if (Array.isArray(tree) && tree.length > 0) {
        const tokens = encodeFiltersToTreeHide(tree, filters);
        const numericIds = tokens
            .map((t) => parseInt(t, 10))
            .filter((n) => Number.isInteger(n) && n >= 0);
        const encoded = encodeIdsToBase36Bitmask(numericIds);
        if (encoded) {
            params.set('hide', encoded);
        }
    }
    const next = params.toString();
    return next ? `?${next}` : '';
}
