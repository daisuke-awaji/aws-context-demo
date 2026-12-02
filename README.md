# aws-context-demo

AWS Context のメリットを見せるライブデモ用アプリです。架空の行政機関の情報公開請求の事務を題材に、4つのタブで見せます。

| タブ | 見せること |
|---|---|
| Compare | 業務ルールを知っているかどうかで答えが変わる（41件 → 6件） |
| Trace | 請求から対象文書・所管課・第三者・期限までを1回でたどる |
| Access | ログインした人の権限で見える範囲が変わる |
| Curate | 担当者の修正が、別のエージェントの回答にも効く |

画面右上で MOCK / LIVE を切り替えます。MOCK は MSW がブラウザ内で応答するので、AWS がなくても動きます。LIVE は第2段階で接続します。

| Compare | Trace | Access | Curate |
|---|---|---|---|
| ![Compare](docs/screenshots/compare.png) | ![Trace](docs/screenshots/trace.png) | ![Access](docs/screenshots/access.png) | ![Curate](docs/screenshots/curate.png) |

件数・評価スコア・文書のページ番号はデモ用の架空データです。

## 動かす

Node.js 22 が必要です。

```bash
cd web
npm ci
npm run dev        # http://localhost:3000
```

静的に書き出したものを確認するとき:

```bash
npm run build      # web/out に出力
npm run preview    # http://localhost:4173（CloudFront と同じ URL の書き換え）
```

URL に `?speed=0.2` を付けると MOCK の応答が速くなります（`0` で待ち時間なし）。

### デモの進め方
1. **Compare** で「実行」→ 41件と6件の違いを見せ、「20 問を一括実行」
2. **Trace** で「影響範囲をたどる」
3. **Access** で委託先 → 情報公開室 → 会計課と切り替え、「回答の経路を再現」
4. **Curate** で「FAQ エージェントに聞く」→「承認して反映」→ もう一度聞く → Compare に戻って再実行すると 4件
5. ヘッダーのリセットボタン（↺）で最初の状態に戻る

## テスト

```bash
cd web
npm run lint && npm run typecheck
npm test           # Vitest（SSE の読み取り・MSW ハンドラー）
npm run build && npm run e2e   # Playwright（4タブの流れ、スマホ幅とデスクトップ）
```

```bash
cd infra
npm ci && npm run build && npm test
```

## デプロイ（CloudFront + S3）

```bash
cd web && npm ci && npm run build
cd ../infra && npm ci
npx cdk bootstrap   # 初回のみ
npx cdk deploy      # 出力の Url が公開 URL
```

リージョンは `CDK_DEFAULT_REGION`（未指定なら us-east-1）です。削除は `npx cdk destroy` です（バケットの中身も消えます）。

## 構成

```
web/      Next.js（静的書き出し）+ Tailwind CSS + MSW
  src/api/       API の型（zod）・SSE の読み取り・クライアント
  src/mocks/     MSW のハンドラーと収録データ
  src/features/  4つの画面
infra/    CDK（S3 + CloudFront + URL 書き換え関数）
docs/     計画・モック・スクリーンショット
```

API の形は [docs/PLAN.md](docs/PLAN.md#apimock-と-live-で共通) にあります。LIVE ではこの API を実装した接続先を `NEXT_PUBLIC_LIVE_API_URL` に設定してビルドします。

## ドキュメント
- [実装計画](docs/PLAN.md)
- [今後の実装計画（第2段階以降）](docs/ROADMAP.md)
- [モック画面](docs/mocks/)

## ライセンス
MIT-0
