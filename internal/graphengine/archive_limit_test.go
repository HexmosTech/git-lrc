package graphengine

import (
	"bytes"
	"strings"
	"testing"
)

func TestCopyLimited(t *testing.T) {
	for _, tc := range []struct {
		input   string
		wantErr bool
	}{
		{input: "abc"},
		{input: "abcd"},
		{input: "abcde", wantErr: true},
	} {
		var dst bytes.Buffer
		err := copyLimited(&dst, strings.NewReader(tc.input), 4)
		if (err != nil) != tc.wantErr {
			t.Fatalf("copyLimited(%q) error = %v, wantErr %v", tc.input, err, tc.wantErr)
		}
		if !tc.wantErr && dst.String() != tc.input {
			t.Fatalf("copyLimited(%q) wrote %q", tc.input, dst.String())
		}
	}
}
