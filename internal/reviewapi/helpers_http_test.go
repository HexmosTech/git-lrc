package reviewapi

import (
	"archive/zip"
	"bytes"
	"net/http"
	"net/url"
	"testing"
	"time"

	"github.com/HexmosTech/git-lrc/network"
)

func TestNewReviewHTTPClient_BlocksCrossHostRedirect(t *testing.T) {
	client := network.NewHTTPClient(5 * time.Second)
	if client.CheckRedirect == nil {
		t.Fatal("expected CheckRedirect to be configured")
	}

	req := &http.Request{URL: &url.URL{Scheme: "https", Host: "attacker.example"}}
	via := []*http.Request{{URL: &url.URL{Scheme: "https", Host: "livereview.hexmos.com"}}}

	err := client.CheckRedirect(req, via)
	if err != http.ErrUseLastResponse {
		t.Fatalf("expected http.ErrUseLastResponse, got %v", err)
	}
}

func TestNewReviewHTTPClient_AllowsSameHostRedirect(t *testing.T) {
	client := network.NewHTTPClient(5 * time.Second)
	if client.CheckRedirect == nil {
		t.Fatal("expected CheckRedirect to be configured")
	}

	req := &http.Request{URL: &url.URL{Scheme: "https", Host: "livereview.hexmos.com"}}
	via := []*http.Request{{URL: &url.URL{Scheme: "https", Host: "livereview.hexmos.com"}}}

	err := client.CheckRedirect(req, via)
	if err != nil {
		t.Fatalf("expected nil for same host redirect, got %v", err)
	}
}

func TestCreateZipArchiveWithExtrasAndModTimes_PreservesModified(t *testing.T) {
	wantTime := time.Date(2026, 10, 15, 12, 34, 56, 0, time.UTC)

	zipBytes, err := CreateZipArchiveWithExtrasAndModTimes(
		[]byte("diff --git a/a b/a\n"),
		map[string][]byte{".lrc/policy/tools.toml": []byte("[ruff]\nenabled = true\n")},
		map[string]time.Time{".lrc/policy/tools.toml": wantTime},
	)
	if err != nil {
		t.Fatalf("CreateZipArchiveWithExtrasAndModTimes failed: %v", err)
	}

	zr, err := zip.NewReader(bytes.NewReader(zipBytes), int64(len(zipBytes)))
	if err != nil {
		t.Fatalf("zip.NewReader failed: %v", err)
	}

	var found bool
	for _, f := range zr.File {
		if f.Name == ".lrc/policy/tools.toml" {
			found = true
			if !f.Modified.UTC().Equal(wantTime) {
				t.Fatalf("zip entry Modified = %s, want %s", f.Modified.UTC(), wantTime)
			}
		}
	}
	if !found {
		t.Fatal("missing .lrc/policy/tools.toml in zip")
	}
}
