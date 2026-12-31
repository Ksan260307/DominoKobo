#!/bin/sh
# 全部の試験を4つ並べて走らせる
cd "$(dirname "$0")"; for s in trace gim turn save; do node run.mjs $s > /tmp/t_$s.log 2>&1 & done; wait; cat /tmp/t_trace.log /tmp/t_gim.log /tmp/t_turn.log /tmp/t_save.log
