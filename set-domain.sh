#!/bin/sh
# Put the site's real web address into every file that needs it.
# Usage: ./set-domain.sh https://www.example.com
set -e
cd "$(dirname "$0")"
case "$1" in https://?*) ;; *) echo "Usage: ./set-domain.sh https://www.example.com"; exit 1;; esac
new="${1%/}/"
old=$(sed -n 's:.*<loc>\(.*\)</loc>.*:\1:p' sitemap.xml | head -1)
OLD="$old" NEW="$new" perl -pi -e 's/\Q$ENV{OLD}\E/$ENV{NEW}/g' index.html sitemap.xml robots.txt llms.txt
echo "Changed $old to $new"
