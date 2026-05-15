# Secure Node App Template

`/home` 配下で Codex から新しい Node.js プロジェクトを作るための、最小構成の安全テンプレートです。

## 含まれるガードレール

- `.npmrc` で npm lifecycle script を無効化し、依存関係を exact version で保存します。
- `npm run check:supply-chain` で `package.json`、lockfile、workflow、エディタ自動化設定、`node_modules` 内の既知 payload ファイル名を検査します。
- Mini Shai-Hulud / TanStack IOC 候補は生成物、依存関係、script、workflow、エディタ自動化に入れません。
- 省略した候補はプロジェクト内の `supply-chain-omissions.log` に記録します。
- GitHub Actions で `push` と `pull_request` のたびに同じ supply-chain チェックを実行します。
- CI では依存関係を install する前にも supply-chain チェックを実行し、Git URL dependency が混入した状態で `npm ci` に進まないようにします。
- 任意で Git の `pre-commit` hook を有効化し、コミット前にも同じチェックを実行できます。

## 含まれないガード（限界）
- 感染後の対応、つまり gh-token-monitor 停止、シークレット失効、GitHub Actions cache 削除までは自動化していません。
- 「公開直後 N 日以内の新規バージョンを使わない」クールダウン戦略はまだ入っていません。
- ローカルでユーザーが直接 npm install <git-url> を実行する瞬間までは完全には止められません。CI と pre-commit では止まります。

## 新規プロジェクト作成手順

1. dotfile を含めてテンプレート一式をコピーします。

```sh
cp -a /home/templates/secure-node-app/. /home/projects/my-app/
cd /home/projects/my-app
```

2. 必要なら `package.json` の `name`、`version`、`description` を新しいプロジェクト用に変更します。

3. 初回チェックを実行します。

```sh
npm run check:supply-chain
```

4. ローカルのコミット前チェックを有効化します。

```sh
npm run setup:hooks
git config --get core.hooksPath
```

`git config --get core.hooksPath` が `.githooks` を返せば有効です。この設定は `.git/config` に入るため、コピー先プロジェクトごとに一回実行してください。

5. GitHub に push します。

`.github/workflows/supply-chain.yml` が含まれているため、GitHub Actions でも supply-chain チェックが走ります。
CI は `npm ci --ignore-scripts` の前後で `node scripts/check-supply-chain.mjs` を実行します。

## 日常の使い方

依存関係、lockfile、`.npmrc`、workflow、エディタタスク、生成テンプレートを変更する前後でチェックします。

```sh
npm run check:supply-chain
```

Codex が安全性の理由で候補を省略した場合は、理由と代替案を記録します。

```sh
npm run log:omission -- "<item>" "<reason>" "<replacement or none>"
```

## 依存関係ポリシー

- registry から取得できる package を優先し、version は exact に固定します。
- Git URL dependency は使いません。必要な場合は、対象 commit をレビューしてから明示的に承認してください。
- `ignore-scripts=true` を維持します。ただし npm 10 系以前では Git dependency の `prepare` を完全には止められないため、Git URL dependency は manifest と lockfile の段階でブロックします。
- lifecycle script を有効にする install は、リスクを理解したうえで明示的に承認された場合だけ行ってください。
- Mini Shai-Hulud / TanStack IOC 候補を依存関係、script、workflow、エディタ自動化に入れません。
- `pull_request_target`、`id-token: write`、`permissions: write-all` を通常 workflow に入れません。公開・署名用の OIDC 権限は PR workflow から分離してください。

## ローカル Hook

`npm run setup:hooks` は `git config core.hooksPath .githooks` を設定します。

有効化後は、コミット前に `.githooks/pre-commit` が `node scripts/check-supply-chain.mjs` を実行します。これは npm lifecycle hook ではないため、install-time script を無効化する方針とは衝突しません。

## English Summary

This is a minimal Node.js template with supply-chain guardrails for Codex-generated projects. Copy it with dotfiles, run `npm run check:supply-chain`, optionally enable the local Git hook with `npm run setup:hooks`, and keep GitHub Actions enabled for push and pull request checks.
