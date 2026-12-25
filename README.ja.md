# @webbel/ui-review

React 19 / Next.js（App Router）向けの、開発時だけ使う UI レビューパネルです。
開発サーバーの画面上で文言を試し書きしたり、要素に指示を付けたり、スタイルを
試したり、複数案を切り替えて比べたりして、その結果を AI への依頼文として
渡せます。パネルがソースを書き換えることはありません。直すのは AI の役目です。

[English README](README.md)

## 導入（必須 2 手順）

```sh
npm i -D @webbel/ui-review
```

ルートレイアウトにマウントを置きます。既存のレイアウトでは import と
`<UiReviewMount />` の2行を足すだけです。フォント・metadata・CSS import は
そのまま残してください。

```tsx
// app/layout.tsx
import { UiReviewMount } from "@webbel/ui-review";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        {children}
        <UiReviewMount />
      </body>
    </html>
  );
}
```

これで「AI に渡す」が依頼文をクリップボードにコピーします。パネルのコードは
本番ビルドから消えます（packed tgz で Turbopack / webpack 両方を CI 検査）。
自動操作ブラウザ（`navigator.webdriver`）では自動で隠れるので、E2E 側の
設定は不要です。Playwright からパネル自体を確認したい場合は `enabled` を
`enabled={true}` を渡してください。自動非表示より優先されます。

任意の追加手順：

3. **依頼文をファイルに保存する** — 1 行のルートを追加します（`src/`
   構成なら `src/app/...` の下）。保存先はリポジトリルートの
   `.ui-review/request.md` です。リポジトリルートは dev サーバーの作業ディレクトリから
   上方向に探して最初に `.git` がある場所で、モノレポではアプリのフォルダ
   ではなくモノレポのルートになります（`.git` がどこにもなければ作業
   ディレクトリ自体）。`.ui-review/.gitignore` も自動で作られます。

   ```ts
   // app/api/dev/ui-review/route.ts
   export { POST } from "@webbel/ui-review/server";
   ```

4. **AI 向け案内を指す** — `AGENTS.md`（または `CLAUDE.md`）に書きます。

   ```md
   ## UI レビュー
   - 「.ui-review/request.md を読んで直して」「比べられるように直して」と
     言われたら、node_modules/@webbel/ui-review/AI.md に従う。
   - 文言の場所: <例: src/i18n>
   - スタイルの書き方: <例: Tailwind>
   ```

5. **比較の消し忘れ検査** — CI に追加します。

   ```sh
   npx @webbel/ui-review check
   ```

   必ずスコープ付きで書いてください。`npx ui-review` は別人のパッケージです。

注意：layout から import するため、**ビルド時に devDependencies が必要**です。
`npm ci --omit=dev` の後にビルドする構成では解決に失敗します。

## 使い方

| 操作                   | やり方                                                                                                                                                                                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 編集モードのオン・オフ | `Alt+E`（Mac は `⌥E`）、またはパネルのボタン                                                                                                                                                                |
| 文言を書き換える       | 編集モードで文字をクリックして打ち替える（Enter で確定・Esc で取り消し）。文字だけの要素が対象で、子要素が混ざる要素は指示の入力になります                                                                  |
| 指示を付ける           | Shift+クリック（文字のない要素は普通のクリック）                                                                                                                                                            |
| スタイルを試す         | `Alt+クリック`（Mac は `⌥+クリック`）で色・文字・余白・並びを変更。数値は ↑↓（Shift で 10 ずつ）。色はサイトの CSS 変数からも選べます。「同じクラスの要素すべて」で一覧などの同じ部品にまとめて当てられます |
| 変更の場所を確かめる   | 一覧にマウスを乗せる。指示は番号のピンで画面に出ます                                                                                                                                                        |
| 変更を直す             | 一覧の項目かピンを押す                                                                                                                                                                                      |
| AI に渡す              | 依頼文をコピーし、ルートがあれば `.ui-review/request.md` にも保存。AI に貼るか「`.ui-review/request.md` を読んで直して」と伝えます                                                                          |

試した変更はタブを閉じるまで残り、再読み込みしても同じ画面なら当て直されます。

### 案を比べる（`<Variant>`）

AI に「旧版も残して比較できるように直して」と頼むと、次の形になります。

```tsx
import { Variant } from "@webbel/ui-review/variant";

<Variant
  id="post-card-header"
  description="見出しの位置"
  options={{ before: <OldHeader />, after: <NewHeader /> }}
/>
```

編集モードにすると枠と切り替えボタンが出ます（パネルの「比較」からも選べます）。
選んで「AI に渡す」と、AI が選んだ案に確定して他を消します。本番では常に
最初の案が出ます。`npx @webbel/ui-review check` は variant の import が
残っていると落ちるので、比べ終わる前にコミットする事故を防げます。

## オプション

```tsx
<UiReviewMount
  enabled={process.env.UI_REVIEW === "off" ? false : undefined} // 未設定：自動操作ブラウザでのみ隠す
  lang="ja" // 既定：ブラウザ言語（ja* なら日本語）
  endpoint="/api/dev/ui-review" // 既定値。false ならコピーのみ
/>
```

`basePath` がある場合は `endpoint` に含めてください。環境変数と
`instructions` prop は意図的にありません。クライアント部品に渡した文字列は
本番のペイロードに載ってしまうためです。プロジェクト固有の案内は
`AGENTS.md` に書いてください。

サーバーハンドラは必要なら設定できます。

```ts
import { createUiReviewHandler } from "@webbel/ui-review/server";

export const POST = createUiReviewHandler({
  root: "/path/to/project", // 既定：.git を上方向に探索
  allowedHosts: ["dev.internal"], // 既定：loopback のみ
});
```

## セキュリティ

`.ui-review/request.md` は AI への指示になるため、保存口は守っています。
開発時のみ（本番は 404）、Host は loopback のみ（DNS rebinding 対策）、
Origin 必須で Host ヘッダと比較、`text/markdown` のみ、512 KiB 上限、
出力パス固定、CORS なし。postinstall・テレメトリ・外部通信はありません。

防げないもの：

- **同じ PC の別プロセス**によるヘッダ偽装。同じユーザー権限なら直接
  ファイルを書けるので対象外です。
- **同じ LAN の端末**。Next の既定は全インターフェースで待ち受けるため、
  素の `next dev` では LAN の端末が保存ルートに届き、Host と Origin を
  偽装した要求を送れます。`next dev -H 127.0.0.1` で loopback のみに
  絞るか、リスクを承知で公開してください。
- **URL のクエリに含まれる秘密値**。依頼文には画面 URL が載ります。秘密値を
  含む画面では渡す前に確認してください。画面の文字はエスケープされ、データ
  として明記されますが、ページ内容を AI に渡すこと自体は変わりません。

既知の制約：厳しい CSP やフォーカスを閉じ込めるモーダルと干渉することが
あります。React 18、Pages Router、Vite、React 以外は v1 では未対応です
（保存ハンドラは標準の `Request`/`Response` で、コピー機能は他でも動く
見込みですが未検証です）。

## サポート

Issue は歓迎しますが、作者自身のプロジェクトを優先するため、対応は
保証しません。

## ライセンス

MIT。もとは Knit リポジトリの中で開発され、独立パッケージとして切り出されました。
