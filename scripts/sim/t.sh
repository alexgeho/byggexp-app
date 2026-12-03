#!/bin/zsh
# t.sh x y — bring Device Hub forward, tap, screenshot to $S/now.png
S=/private/tmp/claude-501/-Users-alex-byggexp-app-1/23099598-e76e-426c-8571-121d8d47158b/scratchpad
osascript -e 'tell application "System Events" to tell (first process whose name contains "DeviceHub") to set frontmost to true' -e 'delay 0.3'
$S/tap $1 $2; sleep ${3:-2}
xcrun simctl io 037852CE-15D6-4F16-8963-CFA8953C6344 screenshot $S/now.png >/dev/null 2>&1
