#!/bin/bash
for pid in $(pgrep -f "node tmp/ba-run"); do
  [ "$pid" = "$$" ] && continue
  kill -9 "$pid" 2>/dev/null
done
