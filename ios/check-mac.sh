#!/bin/sh
set -eu
cd "$(dirname "$0")"
out="$(mktemp -d)"
plutil -lint Tempo/Info.plist
xcrun swiftc Tempo/Heart.swift Tests/main.swift -o "$out/check"
"$out/check"
xcodebuild -project Tempo.xcodeproj -target Tempo -configuration Debug -sdk iphoneos CODE_SIGNING_ALLOWED=NO SYMROOT="$out/products" OBJROOT="$out/objects" build
