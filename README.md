# ライブ撮影 焦点距離シミュレーター

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE) [![Demo](https://img.shields.io/badge/demo-pages.dev-orange.svg)](https://focal-length-simulator.pages.dev/)

ライブ、アイドル、舞台、スポーツ、イベント撮影の前に、センサーサイズ・焦点距離・撮影距離から被写体の写る大きさを見積もる静的Webツールです。計算はすべてブラウザ内で行い、入力値を外部へ送信しません。

## 公開URL

- サイト: https://focal-length-simulator.pages.dev/
- GitHub: https://github.com/KenN46-bit/focal-length-simulator

## 主な機能

- 主要5種類とカスタムのセンサーサイズ
- 焦点距離、撮影距離、被写体身長、横位置／縦位置による即時計算
- 35mm判換算、画角、撮影範囲、画面占有率の表示
- 全身が入る最短距離と、現在位置で使える最大焦点距離の逆算
- CSSで描いた人物によるフレーミングプレビュー
- 希望する画面占有率から必要焦点距離と市販レンズ候補を逆算
- 条件を含むURLの共有
- 日本語の入力エラー表示、キーボード操作、`aria-live`通知
- レスポンシブ表示とOS設定に連動するダークモード

## ファイル構成

```text
.
├── index.html                  # ページ構造とコンテンツ
├── styles.css                  # レスポンシブ／ダークモードを含む見た目
├── script.js                   # 純粋な計算関数、URL処理、UI処理
├── package.json                # Node.jsでES Modulesとしてテストするための設定
├── .gitignore                  # 秘密情報・一時ファイルなどの除外設定
├── README.md                   # このファイル
└── tests/
    └── calculator.test.mjs     # Node.js標準テスト
```

## ローカルでの確認方法

ビルドや依存パッケージのインストールは不要です。ES Modulesを使っているため、任意の静的HTTPサーバーでルートを配信してください。

```bash
python3 -m http.server 8000
```

ブラウザで `http://localhost:8000/` を開きます。Pythonを使わない場合は、任意の静的サーバーでも確認できます。

## テストの実行方法

Node.js 18以降を推奨します。外部テストライブラリは使用していません。

```bash
node --test
```

または次のコマンドでも同じテストを実行できます。

```bash
npm test
```

## Cloudflare Pagesへの公開手順

1. このフォルダーをGitHubリポジトリへpushします。
2. Cloudflareダッシュボードで「Workers & Pages」からPagesプロジェクトを作成します。
3. 「Gitに接続」を選び、対象のGitHubリポジトリを選択します。
4. フレームワークプリセットは「なし」にします。
5. ビルドコマンドは空欄にします。
6. ビルド出力ディレクトリは `.`（リポジトリのルート）にします。
7. 保存してデプロイします。

追加の環境変数、バックエンド、データベースは不要です。`index.html` がルートにあるため、そのまま静的サイトとして公開できます。

## 今後の更新方法

### ローカルで変更する方法

このリポジトリをローカルへcloneするか、現在のプロジェクトフォルダーで `index.html`、`styles.css`、`script.js` などを編集します。変更中は静的HTTPサーバーを起動し、ブラウザで表示を確認してください。

```bash
python3 -m http.server 8000
```

### テストを実行する方法

変更後は、GitHubへ反映する前に必ずテストを実行します。

```bash
node --test
```

### GitHubへ変更を反映する方法

変更内容を確認してからコミットし、`main` ブランチへpushします。

```bash
git add .
git commit -m "変更内容"
git push
```

`.env`、APIトークン、パスワードなどの秘密情報は追加しないでください。

### Cloudflare Pagesへ再デプロイする方法

Git連携による自動デプロイを使用している場合は、`main` へのpush後にCloudflare Pagesが自動で更新します。Wranglerで直接再デプロイする場合は、プロジェクトルートで次を実行します。

```bash
npx wrangler pages deploy . \
  --project-name=focal-length-simulator \
  --branch=main
```

ビルド処理は不要で、公開対象は `index.html` があるリポジトリのルートです。

## 計算式

画面上のセンサー横幅を `sensorWidth`、縦幅を `sensorHeight`、焦点距離を `focalLength`、撮影距離を `distance` とします。縦位置では横幅と縦幅を入れ替えます。

```text
horizontalFov = 2 × atan(sensorWidth ÷ (2 × focalLength))
verticalFov   = 2 × atan(sensorHeight ÷ (2 × focalLength))
frameWidth    = 2 × distance × tan(horizontalFov ÷ 2)
frameHeight   = 2 × distance × tan(verticalFov ÷ 2)
occupancy     = subjectHeight ÷ frameHeight × 100
faceHeight    = subjectHeight ÷ 7.5
faceOccupancy = faceHeight ÷ frameHeight × 100
```

同じ単位系にそろえると、撮影範囲は `distance × sensorDimension ÷ focalLength` と同値です。35mm判換算焦点距離は、フルサイズの対角長と選択センサーの対角長の比（クロップ係数）から求めます。

逆算は以下を使用します。

```text
minimumDistance = subjectHeight × focalLength ÷ sensorHeight
maximumFocal    = distance × sensorHeight ÷ subjectHeight
maximumFaceFocal = distance × sensorHeight ÷ faceHeight
requiredFocal   = desiredOccupancy ÷ 100 × distance × sensorHeight ÷ subjectHeight
```

## 既知の制限

- ピンホールモデルによる理論値で、レンズのフォーカスブリージングや歪曲収差は考慮しません。
- カメラメーカーや機種による有効センサー寸法の差は、プリセットでは丸めています。
- 被写体の姿勢、靴や髪、ステージとの高低差、カメラの俯角・仰角は考慮しません。
- 顔アップの目安は顔高を身長の約1/7.5として算出しており、個人差や髪型、表情、構図は考慮しません。
- 人物プレビューは身長比率を示す簡易図で、構図やポーズを厳密に再現するものではありません。
- 市販焦点距離は代表的な単焦点／ズーム端の候補で、製品の販売状況を保証しません。

## 今後追加できる機能

- 複数レンズ・撮影位置の比較表示
- 被写体の横幅やグループ人数を考慮したシミュレーション
- テレコンバーター、クロップ撮影、デジタルズームへの対応
- 座席表上での距離入力やステージ高低差の計算
- 設定プリセットの端末内保存と画像／PDFへの書き出し

## フィードバック・コントリビュート

不具合の報告、計算結果の誤り、機能の要望は [Issues](https://github.com/KenN46-bit/focal-length-simulator/issues) からお気軽にどうぞ。Pull Request も歓迎します。

1. リポジトリを fork し、作業用ブランチを作成します。
2. 変更後に `npm test` を実行し、すべてのテストが通ることを確認します。
3. 変更内容と理由を書いて Pull Request を送ってください。

外部パッケージを追加しない、ビルド不要の静的サイトという方針を保つ変更を優先します。

## ライセンス

[MIT License](LICENSE) で公開しています。
