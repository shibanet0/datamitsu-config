// Package main transfers OCI bundles and their registry manifests.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"

	ociDigest "github.com/opencontainers/go-digest"
	ociSpec "github.com/opencontainers/image-spec/specs-go/v1"

	oras "github.com/oras-project/oras-go/v3"
	"github.com/oras-project/oras-go/v3/registry/remote"
	"github.com/oras-project/oras-go/v3/registry/remote/auth"
	"github.com/oras-project/oras-go/v3/registry/remote/credentials"
	"github.com/oras-project/oras-go/v3/registry/remote/properties"
)

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(args []string) error {
	if len(args) == 0 {
		return errors.New("expected digest, copy, or postprocess operation")
	}
	switch args[0] {
	case "probe":
		if len(args) != 2 {
			return errors.New("usage: oci-transport probe <reference>")
		}
		return probe(context.Background(), args[1])
	case "digest":
		if len(args) != 2 {
			return errors.New("usage: oci-transport digest <reference>")
		}
		repo, ref, err := repository(context.Background(), args[1])
		if err != nil {
			return wrapOperationError(err)
		}
		desc, err := repo.Resolve(context.Background(), ref)
		if err != nil {
			return fmt.Errorf("resolve tag: %w", err)
		}
		fmt.Println(desc.Digest)
		return nil
	case "copy":
		if len(args) != 3 {
			return errors.New("usage: oci-transport copy <source> <destination>")
		}
		return copyImage(args[1], args[2])
	case "manifest-get", "manifest-put", "blob-get":
		return transfer(context.Background(), args)
	default:
		return fmt.Errorf("unknown operation %q", args[0])
	}
}

type scopedTokens struct {
	auth.TokenFetcher

	realm string
}

func (s scopedTokens) FetchToken(ctx context.Context, params auth.TokenParams, cred credentials.Credential) (string, error) {
	if cred != credentials.EmptyCredential {
		realm, err := url.Parse(params.Realm)
		if err != nil || realm.Scheme != "https" || !strings.EqualFold(realm.Host, s.realm) || realm.User != nil {
			return "", errors.New("registry requested credentials for an unapproved token origin")
		}
	}
	token, err := s.TokenFetcher.FetchToken(ctx, params, cred)
	if err != nil {
		return "", fmt.Errorf("fetch token: %w", err)
	}
	return token, nil
}

func repository(ctx context.Context, input string) (*remote.Repository, string, error) {
	ref, err := properties.NewReference(input)
	if err != nil {
		return nil, "", fmt.Errorf("parse reference: %w", err)
	}
	reg, err := remote.NewRegistry(ref.Registry)
	if err != nil {
		return nil, "", fmt.Errorf("open registry: %w", err)
	}
	client := new(auth.Client)
	client.Cache = auth.NewCache()
	{
		store, err := credentials.NewStoreFromDocker(credentials.StoreOptions{AllowPlaintextPut: false, IgnoreDefaultNativeStore: false, Hierarchical: false})
		if err != nil {
			return nil, "", fmt.Errorf("open Docker credentials: %w", err)
		}
		client.CredentialFunc = func(ctx context.Context, resource properties.Resource) (credentials.Credential, error) {
			if resource.Registry != ref.Registry {
				return credentials.EmptyCredential, nil
			}
			return store.Get(ctx, remote.ServerAddressFromRegistry(ref.Registry))
		}
		realm := ref.Host()
		if ref.Registry == "docker.io" {
			realm = "auth.docker.io"
		}
		tokenHTTP := *http.DefaultClient
		tokenHTTP.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
		client.TokenFetcher = scopedTokens{auth.NewCompositeTokenFetcher(&tokenHTTP, nil, "", true), realm}
	}
	reg.Client = client
	repo, err := reg.Repository(ctx, ref.Repository)
	if err != nil {
		return nil, "", fmt.Errorf("open repository: %w", err)
	}
	result, ok := repo.(*remote.Repository)
	if !ok {
		return nil, "", errors.New("unexpected OCI repository type")
	}
	return result, ref.ReferenceOrDefault(), nil
}

func copyImage(source, destination string) error {
	src, srcRef, err := repository(context.Background(), source)
	if err != nil {
		return wrapOperationError(err)
	}
	dst, dstRef, err := repository(context.Background(), destination)
	if err != nil {
		return wrapOperationError(err)
	}
	_, err = oras.Copy(context.Background(), src, srcRef, dst, dstRef, oras.DefaultCopyOptions)
	return wrapOperationError(err)
}

var errManifestAbsent = errors.New("registry confirmed manifest absence")

type manifestLookup struct{ remote.Client }

func (c manifestLookup) Do(req *http.Request) (*http.Response, error) {
	resp, err := c.Client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("read registry response: %w", err)
	}
	if resp.StatusCode != http.StatusNotFound || req.Method != http.MethodGet {
		return resp, nil
	}
	defer func() { _ = resp.Body.Close() }()
	var payload struct {
		Errors []struct {
			Code string `json:"code"`
		} `json:"errors"`
	}
	decoder := json.NewDecoder(io.LimitReader(resp.Body, 64<<10))
	if decoder.Decode(&payload) == nil && len(payload.Errors) != 0 && decoder.Decode(new(any)) == io.EOF {
		for _, entry := range payload.Errors {
			if entry.Code != "MANIFEST_UNKNOWN" {
				return nil, errors.New("registry returned an unconfirmed manifest 404")
			}
		}
		return nil, errManifestAbsent
	}
	return nil, errors.New("registry returned an unconfirmed manifest 404")
}

func probe(ctx context.Context, input string) error {
	repo, ref, err := repository(ctx, input)
	if err != nil {
		return wrapOperationError(err)
	}
	repo.Registry.Client = manifestLookup{repo.Registry.Client}
	_, body, err := repo.FetchReference(ctx, ref)
	if errors.Is(err, errManifestAbsent) {
		_, err = fmt.Println("absent")
		return wrapOperationError(err)
	}
	if err != nil {
		return wrapOperationError(err)
	}
	defer func() { _ = body.Close() }()
	data, err := io.ReadAll(io.LimitReader(body, (4<<20)+1))
	if err != nil {
		return fmt.Errorf("read manifest: %w", err)
	}
	if len(data) > 4<<20 || !json.Valid(data) {
		return errors.New("invalid registry manifest body")
	}
	_, err = fmt.Println(ociDigest.FromBytes(data))
	return wrapOperationError(err)
}

func transfer(ctx context.Context, args []string) error {
	if len(args) < 2 || len(args) > 4 {
		return errors.New("invalid OCI transfer arguments")
	}
	repo, ref, err := repository(ctx, args[1])
	if err != nil {
		return wrapOperationError(err)
	}
	if args[len(args)-1] == "--plain-http" {
		repo.Registry.PlainHTTP = true
		repo.Registry.Client = new(auth.Client)
		args = args[:len(args)-1]
	}
	if args[0] == "manifest-put" {
		if len(args) != 3 {
			return errors.New("manifest media type required")
		}
		body, err := io.ReadAll(io.LimitReader(os.Stdin, (4<<20)+1))
		if err != nil {
			return fmt.Errorf("read manifest input: %w", err)
		}
		if len(body) > 4<<20 || !json.Valid(body) {
			return errors.New("invalid manifest body")
		}
		desc := ociSpec.Descriptor{MediaType: args[2], Digest: ociDigest.FromBytes(body), Size: int64(len(body)), URLs: nil, Annotations: nil, Data: nil, Platform: nil, ArtifactType: ""}
		return wrapOperationError(repo.PushReference(ctx, desc, bytes.NewReader(body), ref))
	}
	if len(args) != 2 {
		return errors.New("unexpected OCI transfer argument")
	}
	if args[0] == "blob-get" {
		_, body, err := repo.Blobs().FetchReference(ctx, ref)
		if err != nil {
			return fmt.Errorf("fetch blob: %w", err)
		}
		defer func() { _ = body.Close() }()
		_, err = io.Copy(os.Stdout, body)
		return wrapOperationError(err)
	}
	desc, body, err := repo.FetchReference(ctx, ref)
	if err != nil {
		return fmt.Errorf("fetch manifest: %w", err)
	}
	defer func() { _ = body.Close() }()
	data, err := io.ReadAll(io.LimitReader(body, (4<<20)+1))
	if err != nil {
		return fmt.Errorf("read manifest: %w", err)
	}
	if len(data) > 4<<20 || !json.Valid(data) {
		return errors.New("invalid manifest body")
	}
	if strings.HasPrefix(ref, "sha256:") && ociDigest.FromBytes(data).String() != ref {
		return errors.New("manifest digest mismatch")
	}
	if _, err = fmt.Fprintln(os.Stdout, desc.MediaType); err != nil {
		return fmt.Errorf("write media type: %w", err)
	}
	_, err = os.Stdout.Write(data)
	return wrapOperationError(err)
}

func wrapOperationError(err error) error {
	if err != nil {
		return fmt.Errorf("OCI transport: %w", err)
	}
	return nil
}
