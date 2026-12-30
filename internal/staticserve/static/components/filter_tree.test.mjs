import test from 'node:test';
import assert from 'node:assert/strict';
import {
    buildFilterTreeFromComments,
    buildFilterTreeFromUIFiles,
    buildSearchWithIssueFilters,
    decodeBase36BitmaskToIds,
    encodeFiltersToTreeHide,
    encodeIdsToBase36Bitmask,
    resolveIssueFiltersFromSearch,
} from './filter_tree.mjs';
import { createDefaultIssueFilters, toggleIssueFilterValue } from './issue_filter_model.mjs';

function sampleFiles() {
    return [
        {
            FilePath: 'internal/auth.go',
            Hunks: [
                {
                    Lines: [
                        {
                            IsComment: true,
                            Comments: [
                                {
                                    Severity: 'CRITICAL',
                                    Confidence: 'High',
                                    Type: 'Risk',
                                    Category: 'Security',
                                    Subcategory: 'Secrets Management',
                                    ToolName: 'gitleaks',
                                    ToolCategory: 'Secret Scanning',
                                    Source: 'tool',
                                    Content: 'Hardcoded secret detected.',
                                    Line: 12,
                                },
                                {
                                    Severity: 'INFO',
                                    Confidence: 'Medium',
                                    Type: 'Bug',
                                    Category: 'Correctness',
                                    Subcategory: 'Null Handling',
                                    Content: 'Nil dereference possible.',
                                    Line: 25,
                                },
                            ],
                        },
                    ],
                },
            ],
        },
    ];
}

test('buildFilterTreeFromUIFiles maps static SAST tools and AI comments cleanly', () => {
    const tree = buildFilterTreeFromUIFiles(sampleFiles());
    const sourceRoot = tree.find((n) => n.id === 1);
    assert.ok(sourceRoot);
    const aiNode = sourceRoot.children.find((n) => n.id === 2);
    const sastNode = sourceRoot.children.find((n) => n.id === 3);
    assert.deepEqual(aiNode.comments, [1]);
    assert.deepEqual(sastNode.comments, [0]);
});

test('buildFilterTreeFromComments assigns deterministic 175+ IDs to unknown tools', () => {
    const tree = buildFilterTreeFromComments([
        { tool_name: 'custom-zebra', severity: 'warning', category: 'Correctness' },
        { tool_name: 'custom-alpha', severity: 'info', category: 'Security' },
    ]);
    const sast = tree.find((n) => n.id === 1).children.find((n) => n.id === 3);
    const customNodes = sast.children.filter((n) => n.id >= 175);
    assert.equal(customNodes.length, 2);
    assert.deepEqual(customNodes.map((n) => n.label), ['custom-alpha', 'custom-zebra']);
});

test('base36 bitmask encode/decode roundtrips filter state via URL query', () => {
    const tree = buildFilterTreeFromUIFiles(sampleFiles());
    let filters = createDefaultIssueFilters();
    filters = toggleIssueFilterValue(filters, 'severity', 'info');
    filters = toggleIssueFilterValue(filters, 'tool', 'gitleaks');

    const ids = encodeFiltersToTreeHide(tree, filters).map((t) => parseInt(t, 10));
    const encoded = encodeIdsToBase36Bitmask(ids);
    assert.ok(encoded.length > 0);
    assert.deepEqual(decodeBase36BitmaskToIds(encoded).sort(), ['21', '33']);

    const search = buildSearchWithIssueFilters('?r=15394', tree, filters);
    assert.ok(search.includes('r=15394'));
    assert.ok(search.includes(`hide=${encoded}`));

    const restored = resolveIssueFiltersFromSearch(search, tree);
    assert.deepEqual([...restored.disabled.severities], ['info']);
    assert.deepEqual([...restored.disabled.tools], ['gitleaks']);
});

test('resetting filters removes hide and f params while preserving session param', () => {
    const tree = buildFilterTreeFromUIFiles(sampleFiles());
    const cleared = buildSearchWithIssueFilters('?r=15394&hide=21&f=foo', tree, createDefaultIssueFilters());
    assert.equal(cleared, '?r=15394');
});
