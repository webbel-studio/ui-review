# UI レビューパネル（開発時だけ）

demo と dashboard の開発サーバー（`npm run dev`）で、画面の右下に「UI レビュー」が出ます。
画面の上で文言を書き換えたり、要素に指示を付けたり、AI が作った複数の案を切り替えて比べたりして、その結果を AI に渡すための道具です。ソースは書き換えません（直すのは AI）。

本番ビルドには含まれません。開発中に消したいときは `NEXT_PUBLIC_KNIT_UI_REVIEW=off`。

## 使い方

| 操作 | やり方 |
|---|---|
| 編集モードのオン・オフ | `Alt+E`（Mac は `⌥E`）、またはパネルのボタン |
| 文言を書き換える | 編集モードで文字をクリック → 打ち替えて Enter（Esc で取り消し） |
| 要素に指示を付ける | 編集モードで Shift+クリック（文字のない要素は普通のクリック） |
| スタイルを試す | 編集モードで `Alt+クリック`（Mac は `⌥+クリック`）→ 色・文字・余白・並びを変える。数値は ↑↓（Shift で 10 ずつ）。色はサイトの CSS 変数からも選べる。「同じクラスの要素すべて」で、一覧などの同じ部品にまとめて当てる |
| 変更の場所を確かめる | パネルの一覧にマウスを乗せる。指示は、パネルを開いている間、画面の要素に番号のピンが出る |
| 変更を直す | 一覧の項目か、指示のピンを押す（指示は窓が開いて直せる・消せる。スタイルはスタイルの窓、文言はその場の書き換えが開く） |
| AI に渡す | 「AI に渡す」→ 依頼文がクリップボードにコピーされ、`.ui-review/request.md` にも保存される |

AI には依頼文を貼るか、「`.ui-review/request.md` を読んで直して」と伝えます。
書き換えはタブを閉じるまで残り、再読み込みしても同じ画面なら当て直されます。

## 案を比べる（`<Variant>`）

1. AI に「〇〇を、旧版も残して比べられるように直して」と頼む。
2. AI は次の形で実装する：

   ```tsx
   import { Variant } from "@knit/ui-review";

   <Variant
     id="post-card-header"
     description="見出しの位置"
     options={{ before: <OldHeader />, after: <NewHeader /> }}
   />
   ```

3. 編集モードにすると、切り替えられる箇所にオレンジの枠と切り替えボタンが出るので、その場で案を選ぶ（パネルの「比較」からも選べる。一覧にマウスを乗せると、その箇所に移って枠が出る。選択はブラウザに残る）。
4. 「AI に渡す」で、選んだ案に確定してもらう（他の案と `<Variant>` を消す）。

`<Variant>` が残っていると `npm run check` のテスト（`noVariantLeft.test.ts`）が落ちます。比べ終わる前にコミットしないための仕掛けです。

## AI 向け：依頼の受け方

- **文言の変更**：`before` の文字列で辞書を検索して直す。画面の URL のポートで、どのアプリかが分かる（4100 が demo：`apps/demo/src/i18n`・`lib/knitMessagesJa.ts`。4101 が dashboard：`src/console/i18n`・`src/marketing/i18n`・`src/docs/content`）。`@webbel/knit-react` の既定文言のこともある。日英の両方を直す。部品名とセレクタは場所の目安。
- **指示**：対象の文字・部品名から場所を探し、指示どおりに直す。
- **スタイルの変更**：値は試しに当てたもので、書き写すものではない。クラス名と部品名から定義を探し、そのアプリの書き方で直す（demo は `site.css` の `hx-` クラスと CSS 変数、dashboard は Tailwind のクラスとテーマの色）。`var(--…)` が選ばれていればその変数を使う。「同じクラスの要素すべて」なら部品の定義を、「この要素だけ」ならその箇所だけを直す。画面幅は、スマホ幅だけの変更かを判断する手がかり。
- **「比べられるように」と頼まれたとき**：旧版を消さずに `<Variant>` で包み、案に短い名前（`before`/`after`、`a`/`b`/`c`）を付ける。
- **比較の結果**：採用された案の中身だけを残し、`<Variant>` と import を消す。使われなくなった旧部品も消す。

## 別のアプリに組み込む

Next.js（App Router）のアプリなら 4 か所です。

1. `package.json` の `devDependencies` に `"@knit/ui-review": "*"`、`next.config.ts` の `transpilePackages` に `"@knit/ui-review"`。
2. ルートレイアウトの `<body>` の中に `<UiReviewMount />`（`import { UiReviewMount } from "@knit/ui-review"`）。
3. `src/app/api/dev/ui-review/route.ts`：

   ```ts
   import { handleUiReviewPost } from "@knit/ui-review/server";
   export function POST(req: Request) {
     return handleUiReviewPost(req);
   }
   ```

4. E2E で起動する dev サーバーの env に `NEXT_PUBLIC_KNIT_UI_REVIEW: "off"`（右下のボタンが操作に混ざらないように）。

本番では `<UiReviewMount />` は何も出さず、パネルのコードも配信されない。書き出しのルートも 404 を返す。
