# 今後の実装計画（第2段階以降）

第1段階（MOCK の4タブと CloudFront + S3 配信）の次に、LIVE で実際の AWS Context につなぐまでの計画です。全体の方針は [PLAN.md](PLAN.md) にあります。

## 目標
- 4タブすべてを LIVE で動かし、MOCK と同じ流れで約8分のデモができる
- 画面と API の形（[PLAN.md の API](PLAN.md#apimock-と-live-で共通)）は変えない。違いは接続先の設定だけにする
- 本番の会場でつながらないときは、ワンクリックで MOCK に戻せる（すでに実装済み）

## 前提と制約（2026-12-02 時点で公開情報から確認）
| 項目 | 内容 | 影響 |
|---|---|---|
| 提供リージョン | AWS Context は us-east-1 / us-west-2 / eu-west-1 で GA | すべて us-east-1 に置く（東京は不可） |
| 料金 | 対象の AWS データ・分析サービス（S3 Tables、Athena など）については、コンテキストグラフの作成・保存は無料 | 主な費用は Bedrock のモデル呼び出し・Athena・AgentCore |
| プレビュー機能 | オントロジー、エージェントのフィードバックからの学習は**プレビュー** | Curate は GA の「修正の提案・レビュー」の機能を使い、プレビューに頼らない |
| エージェントとの接続 | AWS Context MCP ツール（グラフ検索・取得・データへの問い合わせ） | ツール名と引数は第2段階の最初に確認して決める |
| 権限 | 呼び出したユーザーの IAM・Lake Formation 権限を引き継いで問い合わせる | Access タブの肝。どう引き継ぐかを最初に検証する |
| 評価 | 評価シナリオ（アサーション形式のテスト）を定義でき、変更セットは承認前に評価できる | Compare の「20 問を一括実行」と Curate の承認前チェックに使う |
| AgentCore Runtime | Cognito の JWT で呼び出せる（Inbound Auth）。OAuth で呼ぶ場合は SDK ではなく HTTPS で直接呼ぶ。応答はストリーミング | ブラウザから直接呼べるか（CORS）を検証し、だめなら中継を置く |

## 全体構成（LIVE）
```mermaid
flowchart LR
  B[Browser<br/>Next.js 静的] -->|ログイン| COG[Cognito<br/>3つのグループ]
  B -->|JWT + SSE| RT[AgentCore Runtime<br/>demo-api]
  RT --> BA[Baseline agent<br/>スキーマのみ]
  RT --> CA[Context agent]
  RT --> FAQ[FAQ agent]
  BA -->|Athena| ST
  CA -->|MCP| CTX[AWS Context]
  FAQ -->|MCP| CTX
  CTX --> ST[(S3 Tables<br/>請求・決定・延長・補正)]
  CTX --> DOC[(S3 文書<br/>規程・審査基準・通知)]
  CTX -. 権限 .- LF[Lake Formation<br/>列マスク・行フィルター]
  RT -->|経路の記録| DDB[(DynamoDB<br/>audit)]
```

- エージェントは Strands Agents（Python）で書き、1つの AgentCore Runtime に入れる。`agent` 引数で Baseline / Context / FAQ を切り替える
- Runtime の応答を、画面が使う SSE のイベント（`tool_call` / `source` / `graph` / `answer` / `done`）に変換して返す
- 回答の経路（Access の「回答の経路を再現」）は Runtime が DynamoDB に保存し、`/api/audit/:requestId` で返す

## API の LIVE での実装
| API | LIVE での実装 |
|---|---|
| `POST /api/ask` | Runtime を呼ぶ。Baseline は Athena のスキーマとSQLだけ、Context は AWS Context MCP を使う |
| `POST /api/eval` | AWS Context の評価シナリオを実行し、結果を `EvalResult` の形にして返す。評価シナリオが使えない場合は、Runtime で20問を順に実行して採点する |
| `GET /api/proposals` | AWS Context の修正の提案（変更セット）の一覧 |
| `POST /api/proposals/:id/approve` / `reject` | 提案の承認・差し戻し。承認前に評価を実行し、結果を画面に出す |
| `GET /api/audit/:requestId` | DynamoDB の経路の記録 |
| `POST /api/reset` | LIVE ではデモ用の変更セットを元に戻すスクリプトとして提供（画面からは呼ばない） |

## 進め方
1段階ずつ PR を分け、各段階の「完了の条件」を確認してから次に進みます。

### 2-0. 検証（スパイク）
本実装の前に、結果で設計が変わる点を小さく確かめます。結果は `docs/spikes/` に残します。

| # | 確かめること | だめだった場合 |
|---|---|---|
| S1 | AWS Context MCP のツール名・引数・応答に、出典（データ・文書）と経路が含まれるか | 応答から出典を取り出せる範囲で `source` / `graph` を組み立てる |
| S2 | ユーザーごとの権限を AWS Context に渡す方法（ユーザーの ID を伝えるのか、グループごとの IAM ロールで代替するのか） | グループごとに IAM ロールを用意し、Runtime がそのロールを引き受けて呼ぶ（デモ用の簡略化として明記） |
| S3 | 修正の提案・レビューのツールで、Curate の「指摘 → 提案 → 承認 → 反映」ができるか | 提案を DynamoDB に置き、承認時にデータ辞書・用語集を更新する |
| S4 | ブラウザから AgentCore Runtime を JWT で直接呼び、ストリーミングで受け取れるか（CORS） | Lambda（レスポンスのストリーミング）を中継に置き、CloudFront の `/api/*` から流す |
| S5 | 評価シナリオの実行時間と結果の形 | Runtime 側で採点する |

**完了の条件**: S1〜S5 の結果と、採用する方式が `docs/spikes/` にまとまっている。

### 2-1. 合成データと文書
- `data/` に、乱数の種を固定した合成データの生成スクリプトを置く
  - 表: 請求、開示決定、延長、特例延長、補正、対象文書、所管課、第三者
  - 文書: 規程、審査基準、運用通知（Markdown → S3）。期限の数え方（翌日起算・延長・特例延長・補正期間の不算入）を書く
- デモの数字が出るように作る: Context なし 41件 / あり 6件 / 補正期間を除くと 4件
- S3 Tables（Iceberg）に入れ、Glue Data Catalog に登録する（CDK）
- 個人名や実在の組織名は使わない

**完了の条件**: ローカル（DuckDB）で同じ SQL を流し、41 / 6 / 4 になるテストが CI で通る。

### 2-2. AWS Context のグラフ
- S3 Tables と S3 文書をつなぎ、コンテキストグラフを作る
- 用語集（開示決定期限、延長、特例延長、補正など）、データ辞書、問い合わせ例、手順（Skill）を入れる
- 担当者のレビューを必須にする修正ポリシーを設定する
- 評価シナリオに Compare の20問を入れる
- CDK や API で作れないものは、手順書（`docs/runbooks/context-setup.md`）にする

**完了の条件**: 評価シナリオで、Compare の質問に 6件と答える。結果を記録する。

### 2-3. エージェントと Runtime
- `agents/` に Strands Agents（Python）で Baseline / Context / FAQ を作る
- イベントの形は web 側の zod スキーマと合わせる。`web/src/mocks/fixtures` の収録データを契約テストの期待値として使う
- AgentCore Runtime に arm64 のイメージでデプロイする（CDK）
- モデルは Bedrock から選ぶ（2-0 で決める）

**完了の条件**: Runtime を呼ぶと、Compare と Trace が MOCK と同じ種類のイベントを返す。契約テストが CI で通る。

### 2-4. ログインと権限（Access）
- Cognito にデモ用の3ユーザー（情報公開室 / 会計課 / 委託先）とグループを作る
- Lake Formation で、委託先は個人情報の列をマスク、会計課は自課の行だけに絞る
- 2-0 の S2 で決めた方法で、ユーザーの権限を AWS Context に渡す
- 回答の経路を DynamoDB に保存する

**完了の条件**: 3ユーザーで同じ質問をし、見える範囲が MOCK と同じように変わる。経路が再現できる。

### 2-5. 修正の反映（Curate）
- 担当者の指摘を修正の提案にし、承認前に評価を実行する
- 承認すると、Compare の答えが 4件に変わり、FAQ エージェントの回答も変わる
- デモ後に元に戻すスクリプト（`scripts/reset-live`）を用意する

**完了の条件**: 「指摘 → 評価 → 承認 → 2つのエージェントに反映 → 元に戻す」を繰り返しても同じ結果になる。

### 2-6. 画面の LIVE 接続
- ログイン画面（Cognito、PKCE）を追加する。MOCK ではログインなしのまま
- `src/api/client.ts` に LIVE の接続先を追加する。設定は `NEXT_PUBLIC_LIVE_API_URL` などのビルド時の値
- 2-0 の S4 の結果で、直接呼ぶか中継を置くかを決める
- LIVE でエラーや遅延が起きたら、MOCK に戻す案内を出す

**完了の条件**: デプロイした画面から LIVE で4タブの流れが最後まで動く。Playwright の LIVE 用シナリオ（手動で実行）が通る。

### 2-7. 収録データの更新
- LIVE で4タブのシナリオを流し、応答を `web/src/mocks/fixtures` に保存するスクリプトを作る
- 保存前に、アカウント ID・ARN・ユーザー ID などを取り除く
- MOCK と LIVE の差分を確認できるようにする

**完了の条件**: 収録し直した MOCK で既存の Playwright が通り、インフラの識別子が含まれていない。

### 2-8. 仕上げ
- CI に Python のテストと全スタックの `cdk synth` を追加する
- AWS Budgets のアラート、デモ後の削除手順（`cdk destroy` と手作業で消すもの）を README に書く
- 本番前のリハーサル用チェックリスト（ログイン確認、リセット、MOCK への切り替え）を作る

**完了の条件**: 新しい AWS アカウントで README の手順だけで構築・デモ・削除ができる。

## リポジトリ構成（第2段階後）
```
aws-context-demo/
  web/       画面（変更は client とログインのみ）
  agents/    Strands Agents（Python）と Runtime のイメージ
  data/      合成データと文書の生成
  infra/     CDK（WebStack に加えて DataStack / AuthStack / AgentStack）
  scripts/   収録・リセット
  docs/      計画・スパイクの結果・手順書
```

## 決めてほしいこと
| 項目 | 選択肢 | いつまでに |
|---|---|---|
| AWS アカウント | デモ専用のアカウントを用意するか | 2-0 の前 |
| モデル | Bedrock のどのモデルを使うか（速さと精度） | 2-3 の前 |
| ログイン | Cognito か IAM Identity Center か（S2 の結果で変わる） | 2-4 の前 |
| 公開範囲 | デモ後も URL を残すか、毎回作って消すか | 2-8 の前 |

## リスク
| リスク | 対策 |
|---|---|
| AWS Context が GA 直後で、MCP ツールの仕様が変わる | ツール呼び出しを1か所にまとめ、契約テストで検知する |
| ユーザーの権限を渡す方法がデモの形に合わない | S2 で早めに確かめ、グループごとのロールで代替する |
| プレビュー機能が使えない・変わる | Curate は GA の提案・レビュー機能だけで組む |
| 会場のネットワークや応答の遅さ | MOCK に戻すボタン、本番と同じ間隔の収録データ |
| 費用 | 予算アラート、デモ後に削除する手順 |
| ブラウザから直接呼べない（CORS・認証） | Lambda の中継を CloudFront の `/api/*` に置く |

## 参照した情報
- [AWS Context is now generally available](https://aws.amazon.com/about-aws/whats-new/2026/12/aws-context-is-now-generally-available/)（2026-11-30）
- [AWS Context の機能一覧](https://aws.amazon.com/data/context/features/)（2026-12-01）
- [AWS Context 製品ページ](https://aws.amazon.com/data/context/)（2026-12-01）
- [AWS Context makes AI agents more accurate with free graph creation](https://www.aboutamazon.com/news/aws/aws-context-launches-free-context-graph-creation)（2026-12-01）
- [Context intelligence for your data and AI agents at scale](https://aws.amazon.com/blogs/machine-learning/context-intelligence-for-your-data-and-ai-agents-at-scale/)（2026-06-17）
- [Identity-aware AI data agents with AWS Lake Formation and Trusted Identity Propagation](https://aws.amazon.com/blogs/security/identity-aware-ai-data-agents-with-aws-lake-formation-and-trusted-identity-propagation/)（2026-10-06）
- [Authenticate and authorize with Inbound Auth and Outbound Auth（AgentCore）](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-oauth.html)
- [Invoke an AgentCore Runtime agent](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/runtime-invoke-agent.html)
