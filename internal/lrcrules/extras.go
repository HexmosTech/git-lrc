package lrcrules

import (
	"bytes"
	"fmt"
	"io/fs"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"github.com/HexmosTech/git-lrc/storage"
)

// maxExtraFileSize caps the size of any single file under .lrc/ that gets
// read into memory and bundled into the review zip. .lrc/ is meant to hold
// small text configs (rules, ignore patterns, policy); anything larger is
// almost certainly accidental and is skipped with a warning rather than
// silently inflating every review's payload.
const maxExtraFileSize = 1 << 20 // 1 MiB

// CollectZipExtras walks .lrc/ under repoRoot (if present) and returns its
// files as a map suitable for reviewapi.CreateZipArchiveWithExtras, keyed
// by repo-relative path (e.g. ".lrc/rules/security.md") with "/"
// separators. Returns a nil map (no error) when .lrc/ does not exist.
//
// A file or subdirectory that can't be read (e.g. a permission error) is
// skipped and reported via the returned warnings slice rather than
// aborting the whole walk, so a single unreadable entry doesn't drop all
// Repository Rules from the review bundle.
func CollectZipExtras(repoRoot string) (map[string][]byte, []string, error) {
	extras, _, warnings, err := CollectZipExtrasWithModTimes(repoRoot)
	return extras, warnings, err
}

// CollectZipExtrasWithModTimes behaves like CollectZipExtras and also returns
// authoritative modification timestamps for .lrc policy files: disk mtime when
// modified locally in the working tree, or git commit timestamp when clean.
func CollectZipExtrasWithModTimes(repoRoot string) (map[string][]byte, map[string]time.Time, []string, error) {
	if abs, absErr := filepath.Abs(repoRoot); absErr == nil {
		repoRoot = abs
	}

	lrcDir, ok, err := Load(repoRoot)
	if err != nil {
		return nil, nil, nil, err
	}
	if !ok {
		return nil, nil, nil, nil
	}

	extras := map[string][]byte{}
	modTimes := map[string]time.Time{}
	var warnings []string
	walkErr := filepath.WalkDir(lrcDir, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			warnings = append(warnings, fmt.Sprintf("skipping %s: %v", path, err))
			if d != nil && d.IsDir() {
				return fs.SkipDir
			}
			return nil
		}
		if d.IsDir() {
			return nil
		}
		relPath, err := filepath.Rel(repoRoot, path)
		if err != nil {
			warnings = append(warnings, fmt.Sprintf("skipping %s: failed to compute relative path: %v", path, err))
			return nil
		}
		info, infoErr := d.Info()
		if infoErr == nil && info.Size() > maxExtraFileSize {
			warnings = append(warnings, fmt.Sprintf("skipping %s: file is %d bytes, exceeding the %d byte limit for .lrc/ files", relPath, info.Size(), maxExtraFileSize))
			return nil
		}
		content, err := storage.ReadFile(path)
		if err != nil {
			warnings = append(warnings, fmt.Sprintf("skipping %s: failed to read file: %v", relPath, err))
			return nil
		}
		slashRel := filepath.ToSlash(relPath)
		extras[slashRel] = content
		if slashRel == ".lrc/policy/tools.toml" || slashRel == ".lrc/tools.toml" {
			var fallback time.Time
			if infoErr == nil {
				fallback = info.ModTime().UTC()
			}
			if ts := resolveLRCPolicyTimestamp(repoRoot, slashRel, fallback); !ts.IsZero() {
				modTimes[slashRel] = ts
			}
		}
		return nil
	})
	if walkErr != nil {
		return extras, modTimes, warnings, walkErr
	}

	return extras, modTimes, warnings, nil
}

func resolveLRCPolicyTimestamp(repoRoot, relSlash string, fallback time.Time) time.Time {
	if repoRoot != "" {
		// If uncommitted/untracked in working tree or index, disk mtime reflects the latest edit.
		statusCmd := exec.Command("git", "-C", repoRoot, "status", "--porcelain", "--", relSlash)
		if statusOut, err := statusCmd.Output(); err == nil && len(bytes.TrimSpace(statusOut)) > 0 {
			if !fallback.IsZero() {
				return fallback.UTC()
			}
			return time.Now().UTC()
		}

		// Clean in git: use the last commit timestamp that touched this file.
		logCmd := exec.Command("git", "-C", repoRoot, "log", "-1", "--format=%cI", "--", relSlash)
		if logOut, err := logCmd.Output(); err == nil {
			raw := strings.TrimSpace(string(logOut))
			if raw != "" {
				if ts, pErr := time.Parse(time.RFC3339Nano, raw); pErr == nil {
					return ts.UTC()
				}
				if ts, pErr := time.Parse(time.RFC3339, raw); pErr == nil {
					return ts.UTC()
				}
			}
		}
	}
	if !fallback.IsZero() {
		return fallback.UTC()
	}
	return time.Time{}
}
