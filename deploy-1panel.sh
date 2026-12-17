#!/usr/bin/env bash
set -Eeuo pipefail

export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
export GIT_TERMINAL_PROMPT=0
export COMPOSE_PROJECT_NAME=questions

project_dir=${QUESTIONS_PROJECT_DIR:-/root/data/python/questions}
cd "$project_dir"

exec 9>.git/deploy-1panel.lock
if ! flock -n 9; then
    echo '已有题库更新任务正在运行。' >&2
    exit 1
fi

if [[ $(git branch --show-current) != main ]]; then
    echo '请将部署目录切换到 main 分支后再运行。' >&2
    exit 1
fi

# 服务器上的 deploy.sh 设有执行权限，仍检查所有已跟踪文件的内容改动。
export GIT_CONFIG_COUNT=1
export GIT_CONFIG_KEY_0=core.fileMode
export GIT_CONFIG_VALUE_0=false
bash ./deploy.sh --branch main

curl -fsS --retry 10 --retry-delay 2 --retry-all-errors --max-time 5 \
    http://127.0.0.1:3011/api/health >/dev/null
echo "题库已更新到 $(git rev-parse --short HEAD)，前端 API 健康检查通过。"
