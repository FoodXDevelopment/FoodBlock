#!/bin/sh
# Words of the core: from "## The core" to the line before "## Bytes and crypto", wc -w, markup included.
awk '/^## The core/{f=1} /^## Bytes and crypto/{f=0} f' "${1:-core.md}" | wc -w | tr -d ' '
