#!/usr/bin/env bash
set -euo pipefail

cache_dir=${1:?expected a cache directory}
version=$(node -p 'require("./openapitools.json")["generator-cli"].version')
read -r digest jar < tools/openapi/generator-jar.sha256
if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ || "$jar" != "$version.jar" || ! "$digest" =~ ^[0-9a-f]{64}$ ]]; then
  echo "OpenAPI Generator version and SHA-256 lock must agree" >&2
  exit 1
fi

verify() {
  printf '%s  %s\n' "$digest" "$1" | sha256sum --check --status
}

mkdir -p "$cache_dir"
cached="$cache_dir/$jar"
if [[ -f "$cached" ]] && verify "$cached"; then
  echo "Verified cached OpenAPI Generator $version"
else
  artifact="org/openapitools/openapi-generator-cli/$version/openapi-generator-cli-$version.jar"
  download=$(mktemp "$cache_dir/.download.XXXXXX")
  trap 'rm -f "$download"' EXIT
  curl --fail --silent --show-error --location "https://maven-central.storage-download.googleapis.com/maven2/$artifact" --output "$download" ||
    curl --fail --silent --show-error --location "https://repo.maven.apache.org/maven2/$artifact" --output "$download"
  if ! verify "$download"; then
    echo "Downloaded OpenAPI Generator $version failed SHA-256 verification" >&2
    exit 1
  fi
  mv -f "$download" "$cached"
  echo "Verified downloaded OpenAPI Generator $version"
fi

install -D -m 644 "$cached" "node_modules/@openapitools/openapi-generator-cli/versions/$jar"
