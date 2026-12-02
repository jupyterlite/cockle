#!/bin/bash

set -eux

names=(check_termios wasm-data wasm-test)

for name in ${names[@]}; do
    extra_args=""
    if [ "$name" == "wasm-data" ]; then
        # Also has a .data file which contains a file that is preloaded into its file system.
        extra_args="--preload-file wasm-data.txt@/usr/local/share/wasm-data/wasm-data.txt"
    fi

    emcc \
        -Os \
        -sALLOW_MEMORY_GROWTH=1 \
        -sEXIT_RUNTIME=1 \
        -sEXPORTED_FUNCTIONS=_main,_raise \
        -sEXPORTED_RUNTIME_METHODS=FS,ENV,PROXYFS,TTY \
        -sFORCE_FILESYSTEM=1 \
        -sMODULARIZE=1 \
        -lproxyfs.js \
        $extra_args \
        $name.c \
        -o wasm/$name.js
done
