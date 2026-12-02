# AWS Context デモアプリ 実装計画

## 決定事項
| 項目 | 内容 |
|---|---|
| タブ | Compare / Trace / Access / Curate |
| 題材 | 公共・行政（架空の行政機関 `demo-agency` の情報公開請求の事務） |
| 見た目 | ダークのみ（Vercel 風、Geist フォント）、スマホ対応 |
| 用途 | ライブデモ。画面右上で MOCK / LIVE を切り替える |
| 配信 | CloudFront + S3（Next.js を静的に書き出す） |
| 最初の範囲 | MOCK の4タブ（AWS なしで動く状態）まで |
| LIVE の AWS アカウント | 後で決める |

モック画面: [docs/mocks](mocks/)

## デモの流れ（約8分）
1. **Compare**: 「昨年度、開示決定が期限を超えた件数は？」→ Context なし 41件 / あり 6件（翌日起算・延長・特例延長を適用）
2. **Trace**: 新しい請求 R8-0123 を受け付け → 対象文書・所管課・第三者情報・期限をグラフでたどる → 次にやることを表示
3. **Access**: 情報公開室 / 会計課 / 委託先 を切り替えて同じ質問 → 列のマスクと行の除外、監査ログ
4. **Curate**: 担当者の指摘「補正期間は算入しない」→ 承認 → Compare を再実行すると 4件になり、窓口 FAQ エージェントの回答も変わる

件数・評価スコア・文書のページ番号はデモ用の架空データ。業務ルールは公開されている情報公開法の運用に沿う。

## 構成
```mermaid
flowchart LR
  B[Browser] -->|静的ファイル| CF[CloudFront] --> S3[(S3)]
  B -. MOCK .-> MSW[MSW<br/>ブラウザ内で応答]
  B -. LIVE（後で） .-> RT[AgentCore Runtime]
  RT --> BA[Baseline agent<br/>スキーマのみ]
  RT --> CA[Context agent]
  CA -->|MCP| CTX[AWS Context<br/>us-east-1]
  CTX --> DATA[(S3 Tables / Glue / Lake Formation / S3 文書)]
```

| 層 | 技術 |
|---|---|
| Frontend | Next.js（App Router, `output: 'export'`）+ TypeScript + Tailwind CSS + Geist |
| MOCK | MSW（Mock Service Worker）。API の形を先に決め、ブラウザ内で収録データを流す |
| 配信 | CloudFront + S3（OAC）、CDK (TypeScript) |
| LIVE（第2段階） | Cognito / AgentCore Runtime / Strands Agents / AWS Context MCP / S3 Tables + Glue + Lake Formation |

## API（MOCK と LIVE で共通）
| メソッド | パス | 用途 |
|---|---|---|
| POST | `/api/ask` | 質問する。応答は SSE |
| POST | `/api/eval` | 評価セットを一括実行 |
| GET | `/api/proposals` | 修正提案の一覧 |
| POST | `/api/proposals/:id/approve` / `reject` | 承認・差し戻し |
| GET | `/api/audit/:requestId` | 回答の経路 |
| POST | `/api/reset` | デモの状態を初期化（MOCK のみ） |

`/api/ask` の入力: `{ scenario, question, agent: "baseline" | "context", role }`

SSE のイベント:
| event | data |
|---|---|
| `tool_call` | `{ name, args, ms }` |
| `source` | `{ kind, name, ref, status }`（status: ok / deny / masked / filtered） |
| `graph` | `{ nodes, edges }` |
| `answer` | `{ text, value?, unit?, verdict? }` |
| `done` | `{ requestId, totalMs }` |

型は zod で定義し、MSW のハンドラーと画面の両方で使う。

## MOCK / LIVE の切り替え
- MOCK: MSW が `/api/*` を受けて、収録データを本番と同じ間隔で SSE として流す。状態（承認済みの提案など）は sessionStorage に保存し、ヘッダーのリセットボタンで初期化する。`?speed=` で待ち時間を変えられる
- LIVE: API の接続先を設定で切り替える（第2段階で実装）
- 切り替えは画面右上のトグル。URL の `?mode=live` でも指定できる

## リポジトリ構成
```
aws-context-demo/
  web/               Next.js
    src/app/         画面（/compare /trace /access /curate）
    src/api/         API の型（zod）とクライアント
    src/mocks/       MSW のハンドラーと収録データ
  infra/             CDK（S3 + CloudFront）
  docs/              計画・モック
```

## 進め方
### 第1段階（完了）
1. リポジトリ作成、計画と README をコミット
2. `web/` の足場（Next.js・Tailwind・Geist・MSW）と共通レイアウト（ヘッダー・タブ・MOCK/LIVE トグル）
3. API の型と MSW のハンドラー、収録データ
4. 4タブの画面（Compare → Trace → Access → Curate）
5. テスト: Vitest（型・ハンドラー）、Playwright（4タブの流れ、スマホ幅）
6. `infra/`: S3 + CloudFront の CDK（デプロイはユーザーが実行）
7. GitHub Actions: lint・型チェック・テスト・ビルド

### 第2段階以降
[ROADMAP.md](ROADMAP.md) にまとめています（検証 → 合成データ → グラフ → エージェント → 権限 → 修正の反映 → 画面の接続 → 収録データの更新 → 仕上げ）。

## リスク
- AWS Context は GA 直後のため、MCP ツール名や引数は第2段階でドキュメントを確認して決める。API の形は画面側に合わせて先に固定し、差分はエージェント側で吸収する
- 利用者の権限を AWS Context に渡す方法（Access タブの肝）は要確認
- Curate の「フィードバックから学ぶ」機能はプレビュー。使えない場合は修正・承認の API で代替する
- 東京リージョンは対象外（us-east-1）
- 静的書き出しのため、LIVE ではブラウザから AgentCore Runtime などを直接呼ぶ必要がある（認証と CORS を第2段階で確認）
