#!/bin/zsh
# typ.sh "text" — types slowly into the focused simulator field
t="$1"; for ((i=1;i<=${#t};i++)); do c="${t[i]}"; osascript -e "tell application \"System Events\" to keystroke \"$c\""; sleep 0.05; done
