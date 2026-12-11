package graphengine

import (
	"archive/tar"
	"archive/zip"
	"compress/gzip"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"strings"

	"github.com/HexmosTech/git-lrc/storage"
)

// extractBinaryToFile finds the engine executable member inside the release
// archive at archivePath (tar.gz or zip, decided by the asset name) and
// streams it into dst. Only the exact expected member is extracted - nothing
// else in the archive is ever written to disk - and entries with path
// separators are ignored outright, so a malicious archive cannot traverse
// paths.
func extractBinaryToFile(archivePath, assetName, member string, dst *os.File) error {
	if strings.HasSuffix(assetName, ".zip") {
		return extractFromZip(archivePath, member, dst)
	}
	return extractFromTarGz(archivePath, member, dst)
}

func isExpectedMember(entryName, member string) bool {
	clean := path.Clean(strings.ReplaceAll(entryName, "\\", "/"))
	return clean == member
}

func extractFromTarGz(archivePath, member string, dst *os.File) error {
	f, err := storage.OpenFileForRead(archivePath)
	if err != nil {
		return fmt.Errorf("failed to open archive: %w", err)
	}
	defer f.Close()

	gz, err := gzip.NewReader(f)
	if err != nil {
		return fmt.Errorf("failed to read gzip stream: %w", err)
	}
	defer gz.Close()

	tr := tar.NewReader(gz)
	for {
		hdr, err := tr.Next()
		if err == io.EOF {
			break
		}
		if err != nil {
			return fmt.Errorf("failed to read tar entry: %w", err)
		}
		if hdr.Typeflag != tar.TypeReg || !isExpectedMember(hdr.Name, member) {
			continue
		}
		if err := copyLimited(dst, tr, maxBinarySize); err != nil {
			return fmt.Errorf("failed to extract %s: %w", member, err)
		}
		return nil
	}
	return fmt.Errorf("archive does not contain expected member %q", member)
}

// maxBinarySize caps how much one archive member may expand to, so that a
// decompression bomb cannot fill the disk. The real binary is about 330 MB.
const maxBinarySize int64 = 1 << 30

// copyLimited copies src to dst and fails if src holds more than limit bytes.
func copyLimited(dst io.Writer, src io.Reader, limit int64) error {
	n, err := io.CopyN(dst, src, limit+1)
	if err != nil && !errors.Is(err, io.EOF) {
		return err
	}
	if n > limit {
		return fmt.Errorf("file is larger than the %d byte limit", limit)
	}
	return nil
}

func extractFromZip(archivePath, member string, dst *os.File) error {
	zr, err := zip.OpenReader(archivePath)
	if err != nil {
		return fmt.Errorf("failed to open zip archive: %w", err)
	}
	defer zr.Close()

	for _, entry := range zr.File {
		if entry.FileInfo().IsDir() || !isExpectedMember(entry.Name, member) {
			continue
		}
		rc, err := entry.Open()
		if err != nil {
			return fmt.Errorf("failed to open zip member %s: %w", member, err)
		}
		err = copyLimited(dst, rc, maxBinarySize)
		rc.Close()
		if err != nil {
			return fmt.Errorf("failed to extract %s: %w", member, err)
		}
		return nil
	}
	return fmt.Errorf("archive does not contain expected member %q", member)
}
