#!/bin/bash
# keep.sh <name>: puts out/<name> on the branch shots-<name>, so the pictures can be fetched with git
cd "$(dirname "$0")/out/$1" || exit 0
echo '{ "git": { "deploymentEnabled": false } }' > vercel.json
rm -rf .git xcodebuild.log.tmp; git init -q -b "shots-$1" && git add -A
git -c user.name=Sai-Sourabh -c user.email=108829432+Sai-Sourabh@users.noreply.github.com commit -q -m "iPhone screens for the video"
git push -q --force "https://x-access-token:$TOKEN@github.com/$GITHUB_REPOSITORY.git" "shots-$1"; rm -rf .git
