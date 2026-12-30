package lrcrules

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func writeFile(t *testing.T, path, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatalf("failed to create dir for %s: %v", path, err)
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatalf("failed to write %s: %v", path, err)
	}
}

func TestLoadMissing(t *testing.T) {
	dir := t.TempDir()
	_, ok, err := Load(dir)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if ok {
		t.Fatalf("expected ok=false when .lrc/ does not exist")
	}
}

func TestLoadNotADirectory(t *testing.T) {
	dir := t.TempDir()
	writeFile(t, filepath.Join(dir, ".lrc"), "not a directory")

	_, _, err := Load(dir)
	if err == nil {
		t.Fatalf("expected error when .lrc exists but is not a directory")
	}
}

func TestBuildRulesBundle(t *testing.T) {
	dir := t.TempDir()
	lrcDir := filepath.Join(dir, ".lrc")

	writeFile(t, filepath.Join(lrcDir, "rules", "README.md"), "should be excluded")
	writeFile(t, filepath.Join(lrcDir, "rules", "design.md"), "  Use hexagonal architecture.  ")
	writeFile(t, filepath.Join(lrcDir, "rules", "empty.md"), "   \n  ")
	writeFile(t, filepath.Join(lrcDir, "rules", "security.md"), "No secrets in logs.")
	writeFile(t, filepath.Join(lrcDir, "rules", "notes.txt"), "ignored, not markdown")

	text, charCount, issues := BuildRulesBundle(lrcDir)
	if len(issues) != 0 {
		t.Fatalf("unexpected issues: %v", issues)
	}

	want := "## rules/design.md\n\nUse hexagonal architecture.\n\n## rules/security.md\n\nNo secrets in logs."
	if text != want {
		t.Fatalf("unexpected bundle text:\ngot:  %q\nwant: %q", text, want)
	}
	if charCount != len(want) {
		t.Fatalf("charCount = %d, want %d", charCount, len(want))
	}
}

func TestBuildRulesBundleInstructionsFirst(t *testing.T) {
	dir := t.TempDir()
	lrcDir := filepath.Join(dir, ".lrc")

	writeFile(t, filepath.Join(lrcDir, "rules", "README.md"), "should be excluded")
	writeFile(t, filepath.Join(lrcDir, "rules", "design.md"), "Use hexagonal architecture.")
	writeFile(t, filepath.Join(lrcDir, "rules", "INSTRUCTIONS.md"), "Read this first.")

	text, _, issues := BuildRulesBundle(lrcDir)
	if len(issues) != 0 {
		t.Fatalf("unexpected issues: %v", issues)
	}

	want := "## rules/INSTRUCTIONS.md\n\nRead this first.\n\n## rules/design.md\n\nUse hexagonal architecture."
	if text != want {
		t.Fatalf("unexpected bundle text:\ngot:  %q\nwant: %q", text, want)
	}
}

func TestBuildRulesBundleMissingRulesDir(t *testing.T) {
	dir := t.TempDir()
	lrcDir := filepath.Join(dir, ".lrc")
	if err := os.MkdirAll(lrcDir, 0o755); err != nil {
		t.Fatalf("failed to create .lrc: %v", err)
	}

	text, charCount, issues := BuildRulesBundle(lrcDir)
	if text != "" || charCount != 0 || len(issues) != 0 {
		t.Fatalf("expected empty result when rules/ is missing, got text=%q charCount=%d issues=%v", text, charCount, issues)
	}
}

func TestBuildRulesBundleOverLimit(t *testing.T) {
	dir := t.TempDir()
	lrcDir := filepath.Join(dir, ".lrc")
	writeFile(t, filepath.Join(lrcDir, "rules", "design.md"), strings.Repeat("x", CharLimit+100))

	_, charCount, issues := BuildRulesBundle(lrcDir)
	if charCount <= CharLimit {
		t.Fatalf("expected charCount > %d, got %d", CharLimit, charCount)
	}

	found := false
	for _, issue := range issues {
		if issue.Level == "error" && issue.Path == "rules" {
			found = true
		}
	}
	if !found {
		t.Fatalf("expected an error issue for exceeding the char limit, got %v", issues)
	}
}

func TestValidateStructure(t *testing.T) {
	dir := t.TempDir()
	lrcDir := filepath.Join(dir, ".lrc")
	if err := os.MkdirAll(lrcDir, 0o755); err != nil {
		t.Fatalf("failed to create .lrc: %v", err)
	}

	issues := ValidateStructure(lrcDir)

	wantPaths := map[string]bool{"rules": false, "ignore": false}
	for _, issue := range issues {
		if issue.Level != "warning" {
			t.Fatalf("expected warning-level issue, got %v", issue)
		}
		if _, ok := wantPaths[issue.Path]; ok {
			wantPaths[issue.Path] = true
		}
	}
	for path, seen := range wantPaths {
		if !seen {
			t.Fatalf("expected an issue for %q, got %v", path, issues)
		}
	}
}

func TestValidateStructureComplete(t *testing.T) {
	dir := t.TempDir()
	lrcDir := filepath.Join(dir, ".lrc")
	writeFile(t, filepath.Join(lrcDir, "rules", "INSTRUCTIONS.md"), "")
	writeFile(t, filepath.Join(lrcDir, "ignore"), "")

	issues := ValidateStructure(lrcDir)
	if len(issues) != 0 {
		t.Fatalf("expected no issues for a complete structure, got %v", issues)
	}
}

func TestCheckIgnoreSyntax(t *testing.T) {
	dir := t.TempDir()
	lrcDir := filepath.Join(dir, ".lrc")
	writeFile(t, filepath.Join(lrcDir, "ignore"), "# comment\n\nnode_modules/\n**/**\n*.log\n")

	issues := CheckIgnoreSyntax(lrcDir)
	if len(issues) != 1 {
		t.Fatalf("expected 1 issue, got %v", issues)
	}
	if !strings.Contains(issues[0].Message, "**/**") {
		t.Fatalf("expected issue about '**/**', got %v", issues[0])
	}
}

func TestCheckIgnoreSyntaxMissingFile(t *testing.T) {
	dir := t.TempDir()
	lrcDir := filepath.Join(dir, ".lrc")
	if err := os.MkdirAll(lrcDir, 0o755); err != nil {
		t.Fatalf("failed to create .lrc: %v", err)
	}

	issues := CheckIgnoreSyntax(lrcDir)
	if issues != nil {
		t.Fatalf("expected no issues when ignore file is absent, got %v", issues)
	}
}

func TestInitCreatesScaffold(t *testing.T) {
	repoRoot := t.TempDir()

	created, err := Init(repoRoot)
	if err != nil {
		t.Fatalf("Init failed: %v", err)
	}

	wantFiles := []string{
		".lrc/README.md",
		".lrc/ignore",
		".lrc/rules/INSTRUCTIONS.md",
		".lrc/rules/design.md",
		".lrc/rules/security.md",
		".lrc/rules/style.md",
		".lrc/policy/sast.toml",
	}
	if len(created) != len(wantFiles) {
		t.Fatalf("created = %v, want %v", created, wantFiles)
	}
	for _, f := range wantFiles {
		if _, err := os.Stat(filepath.Join(repoRoot, f)); err != nil {
			t.Fatalf("expected %s to be created: %v", f, err)
		}
	}
}

func TestInitIsIdempotent(t *testing.T) {
	repoRoot := t.TempDir()

	if _, err := Init(repoRoot); err != nil {
		t.Fatalf("first Init failed: %v", err)
	}

	customContent := "custom rules"
	securityPath := filepath.Join(repoRoot, ".lrc", "rules", "security.md")
	writeFile(t, securityPath, customContent)

	created, err := Init(repoRoot)
	if err != nil {
		t.Fatalf("second Init failed: %v", err)
	}
	if len(created) != 0 {
		t.Fatalf("expected no files created on second Init, got %v", created)
	}

	content, err := os.ReadFile(securityPath)
	if err != nil {
		t.Fatalf("failed to read security.md: %v", err)
	}
	if string(content) != customContent {
		t.Fatalf("Init overwrote existing file: got %q, want %q", string(content), customContent)
	}
}

func TestCollectZipExtras(t *testing.T) {
	repoRoot := t.TempDir()
	if _, err := Init(repoRoot); err != nil {
		t.Fatalf("Init failed: %v", err)
	}

	extras, warnings, err := CollectZipExtras(repoRoot)
	if err != nil {
		t.Fatalf("CollectZipExtras failed: %v", err)
	}
	if len(warnings) != 0 {
		t.Fatalf("unexpected warnings: %v", warnings)
	}

	wantKeys := []string{
		".lrc/README.md",
		".lrc/ignore",
		".lrc/rules/INSTRUCTIONS.md",
		".lrc/rules/design.md",
		".lrc/rules/security.md",
		".lrc/rules/style.md",
		".lrc/policy/sast.toml",
	}
	if len(extras) != len(wantKeys) {
		t.Fatalf("extras = %v, want keys %v", extras, wantKeys)
	}
	for _, k := range wantKeys {
		if _, ok := extras[k]; !ok {
			t.Fatalf("expected extras to contain %q, got %v", k, extras)
		}
	}
}

func TestCollectZipExtrasNoLRC(t *testing.T) {
	repoRoot := t.TempDir()

	extras, warnings, err := CollectZipExtras(repoRoot)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(extras) != 0 {
		t.Fatalf("expected no extras when .lrc/ is absent, got %v", extras)
	}
	if len(warnings) != 0 {
		t.Fatalf("expected no warnings when .lrc/ is absent, got %v", warnings)
	}
}

// TestCollectZipExtrasUnreadableFile verifies that a single unreadable file
// under .lrc/ is reported as a warning rather than aborting collection of
// the rest of the .lrc/ tree.
func TestCollectZipExtrasUnreadableFile(t *testing.T) {
	if os.Getuid() == 0 {
		t.Skip("running as root: file permissions are not enforced")
	}

	repoRoot := t.TempDir()
	if _, err := Init(repoRoot); err != nil {
		t.Fatalf("Init failed: %v", err)
	}

	secretPath := filepath.Join(repoRoot, ".lrc", "rules", "security.md")
	if err := os.Chmod(secretPath, 0o000); err != nil {
		t.Fatalf("failed to chmod %s: %v", secretPath, err)
	}
	defer os.Chmod(secretPath, 0o644)

	extras, warnings, err := CollectZipExtras(repoRoot)
	if err != nil {
		t.Fatalf("CollectZipExtras failed: %v", err)
	}
	if len(warnings) == 0 {
		t.Fatalf("expected a warning about the unreadable file, got none")
	}

	if _, ok := extras[".lrc/rules/security.md"]; ok {
		t.Fatalf("expected unreadable file to be excluded from extras, got %v", extras)
	}
	if _, ok := extras[".lrc/rules/design.md"]; !ok {
		t.Fatalf("expected readable files to still be collected, got %v", extras)
	}
}
func TestExtractToolsConfig(t *testing.T) {
	// 1. Table format with secrets (both top-level and nested)
	tomlData := []byte(`
api_key = "secret_key_123"
api_url = "https://example.com"
jwt = "secret_jwt"

[tools]
top_level_secret = "secret_in_tools_table"

[tools.ruff]
enabled = true
include = ["**/*.py"]
api_key = "nested_ruff_secret"
private_key = "nested_ruff_privkey"
aws_key_id = "test_aws_key_id"
oauth_client_id = "test_oauth_client_id"

[tools.gitleaks]
enabled = true
auth_token = "nested_gitleaks_token"

[tools.bandit]
enabled = false
`)

	summaries, sanitized, err := ExtractToolsConfig(tomlData)
	if err != nil {
		t.Fatalf("ExtractToolsConfig failed: %v", err)
	}

	wantSummaries := []string{"bandit (disabled)", "gitleaks (enabled)", "ruff (enabled)"}
	if len(summaries) != len(wantSummaries) {
		t.Fatalf("summaries = %v, want %v", summaries, wantSummaries)
	}
	for i, s := range wantSummaries {
		if summaries[i] != s {
			t.Errorf("summaries[%d] = %q, want %q", i, summaries[i], s)
		}
	}

	// Verify secrets are NOT in sanitized output at any level
	sanitizedStr := string(sanitized)
	leakedKeywords := []string{
		"secret_key_123", "secret_jwt", "secret_in_tools_table",
		"nested_ruff_secret", "nested_ruff_privkey", "nested_gitleaks_token",
		"test_aws_key_id", "test_oauth_client_id",
	}
	for _, kw := range leakedKeywords {
		if strings.Contains(sanitizedStr, kw) {
			t.Fatalf("sanitized tools TOML leaked secret %q:\n%s", kw, sanitizedStr)
		}
	}
	if !strings.Contains(sanitizedStr, "ruff") || !strings.Contains(sanitizedStr, "gitleaks") {
		t.Fatalf("sanitized tools TOML missing tools:\n%s", sanitizedStr)
	}

	// 1b. Policy format without [tools] wrapper, but with nested secrets and arrays
	policyData := []byte(`
api_key = "root_api_key"

[ruff]
enabled = true
api_key = "nested_ruff_api_key"
custom_tokens = [
  { token = "nested_array_token", role = "scanner" }
]

[shellcheck]
enabled = true
`)
	policySummaries, policySanitized, err := ExtractToolsConfig(policyData)
	if err != nil {
		t.Fatalf("ExtractToolsConfig on policyData failed: %v", err)
	}
	if len(policySummaries) != 2 || policySummaries[0] != "ruff (enabled)" || policySummaries[1] != "shellcheck (enabled)" {
		t.Fatalf("policySummaries = %v, want [ruff (enabled), shellcheck (enabled)]", policySummaries)
	}
	policySanitizedStr := string(policySanitized)
	if strings.Contains(policySanitizedStr, "root_api_key") ||
		strings.Contains(policySanitizedStr, "nested_ruff_api_key") ||
		strings.Contains(policySanitizedStr, "nested_array_token") {
		t.Fatalf("sanitized policy TOML leaked nested secrets:\n%s", policySanitizedStr)
	}

	// 2. Boolean mapping format
	boolData := []byte(`
[tools]
gitleaks = true
ruff = false
`)
	boolSummaries, _, err := ExtractToolsConfig(boolData)
	if err != nil {
		t.Fatalf("ExtractToolsConfig failed: %v", err)
	}
	if len(boolSummaries) != 2 || boolSummaries[0] != "gitleaks (enabled)" || boolSummaries[1] != "ruff (disabled)" {
		t.Fatalf("boolSummaries = %v, want [gitleaks (enabled), ruff (disabled)]", boolSummaries)
	}

	// 3. No tools section
	emptyData := []byte(`api_key = "test"`)
	noSummaries, noBytes, err := ExtractToolsConfig(emptyData)
	if err != nil || noSummaries != nil || noBytes != nil {
		t.Fatalf("expected nil for no tools, got %v, %v, %v", noSummaries, noBytes, err)
	}
}

func runGitForTest(t *testing.T, dir string, extraEnv []string, args ...string) {
	t.Helper()
	cmd := exec.Command("git", append([]string{"-C", dir}, args...)...)
	if len(extraEnv) > 0 {
		cmd.Env = append(os.Environ(), extraEnv...)
	}
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("git %v failed: %v\n%s", args, err, out)
	}
}

func TestCollectZipExtrasWithModTimes_GitCommitVsLocalEdit(t *testing.T) {
	dir := t.TempDir()
	runGitForTest(t, dir, nil, "init")
	runGitForTest(t, dir, nil, "config", "core.hooksPath", filepath.Join(dir, ".git", "hooks"))
	runGitForTest(t, dir, nil, "config", "user.email", "test@example.com")
	runGitForTest(t, dir, nil, "config", "user.name", "Test User")

	policyRel := filepath.Join(".lrc", "policy", "sast.toml")
	policyPath := filepath.Join(dir, policyRel)
	writeFile(t, policyPath, "[ruff]\nenabled = true\n")
	commit1Date := "2026-10-15T12:34:56Z"
	runGitForTest(t, dir, nil, "add", policyRel)
	runGitForTest(t, dir, []string{
		"GIT_AUTHOR_DATE=" + commit1Date,
		"GIT_COMMITTER_DATE=" + commit1Date,
	}, "commit", "--no-verify", "-m", "add sast policy")

	// A later commit to another file must NOT change sast.toml's commit timestamp.
	writeFile(t, filepath.Join(dir, "main.py"), "print('hi')\n")
	commit2Date := "2026-11-20T08:00:00Z"
	runGitForTest(t, dir, nil, "add", "main.py")
	runGitForTest(t, dir, []string{
		"GIT_AUTHOR_DATE=" + commit2Date,
		"GIT_COMMITTER_DATE=" + commit2Date,
	}, "commit", "--no-verify", "-m", "unrelated code edit")

	// Set disk mtime to something else to prove clean files use git commit date.
	staleDisk := time.Date(2026, 1, 2, 3, 4, 5, 0, time.UTC)
	if err := os.Chtimes(policyPath, staleDisk, staleDisk); err != nil {
		t.Fatalf("Chtimes failed: %v", err)
	}

	_, modTimes, warnings, err := CollectZipExtrasWithModTimes(dir)
	if err != nil {
		t.Fatalf("CollectZipExtrasWithModTimes failed: %v (warnings=%v)", err, warnings)
	}
	wantCommit1, _ := time.Parse(time.RFC3339, commit1Date)
	got, ok := modTimes[".lrc/policy/sast.toml"]
	if !ok {
		t.Fatalf("missing .lrc/policy/sast.toml in modTimes: %+v", modTimes)
	}
	if !got.UTC().Equal(wantCommit1) {
		t.Fatalf("committed sast.toml modTime = %s, want %s", got.UTC(), wantCommit1)
	}

	// Local uncommitted modification should pick up working-tree mtime.
	writeFile(t, policyPath, "[ruff]\nenabled = false\n")
	dirtyTime := time.Date(2026, 11, 29, 10, 20, 30, 0, time.UTC)
	if err := os.Chtimes(policyPath, dirtyTime, dirtyTime); err != nil {
		t.Fatalf("Chtimes failed: %v", err)
	}
	_, dirtyModTimes, warnings, err := CollectZipExtrasWithModTimes(dir)
	if err != nil {
		t.Fatalf("CollectZipExtrasWithModTimes (dirty) failed: %v (warnings=%v)", err, warnings)
	}
	gotDirty := dirtyModTimes[".lrc/policy/sast.toml"]
	if !gotDirty.UTC().Equal(dirtyTime) {
		t.Fatalf("dirty sast.toml modTime = %s, want %s", gotDirty.UTC(), dirtyTime)
	}
}

func TestCheckToolsSyntax_OnlySastToml(t *testing.T) {
	dir := t.TempDir()
	sastPath := filepath.Join(dir, ".lrc", "policy", "sast.toml")
	writeFile(t, sastPath, "[ruff]\nenabled = true\n")
	if issues := CheckToolsSyntax(filepath.Join(dir, ".lrc")); len(issues) != 0 {
		t.Fatalf("expected valid sast.toml, got issues: %+v", issues)
	}
	writeFile(t, sastPath, "[broken\n")
	if issues := CheckToolsSyntax(filepath.Join(dir, ".lrc")); len(issues) == 0 {
		t.Fatal("expected syntax issue for invalid sast.toml")
	}
}
