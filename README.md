<img width="4000" height="1570" alt="PancakeSlicer" src="https://github.com/user-attachments/assets/f6981d62-8efd-4ead-937a-9fa43abb82ce" />

# PancakeSlicer 日本語版 (`PancakeSlicer-ja`)

このリポジトリは、本家 [ZimengXiong/PancakeSlicer](https://github.com/ZimengXiong/PancakeSlicer)（`v0.6.7`）をベースに、**日本語ローカライズ** と **ノンプレナー モード適合チェック機能** を追加したフォークです。

### 日本語版フォークの主な追加機能
- **日本語 / English のリアルタイム切り替え**: **設定 → 一般 → 外観 → 言語** からいつでも切り替え可能（デスクトップ版のメニューバー・トレイも連動、OS 標準システムフォントを使用するため外部フォント同梱なし）
- **全 801 スライス設定項目の完全日本語化**: プロセス・フィラメント・プリンター・ノンプレナー全設定のラベル、項目名クリック時の説明ポップオーバー（788 件）、選択肢（enum）、およびエンジン警告メッセージ（60 種）を日本語化
- **ノンプレナー モード適合チェック**: プレート上のモデル姿勢・ノズル径・積層ピッチ・最大角度設定から、各ノンプレナー方式の適合度（最大角度・最大段差/凹み・条件）を一覧表で事前診断し、そのままワンクリックでモード切替可能

---

**PancakeSlicer** は、OrcaSlicer の C++ スライスエンジンをベースにネイティブ Web UI を備えた、**セルフホスト対応のノンプレナー（非平面）3D プリンタースライサー**です。[オンラインデモ](https://demo.pancake.cooking/)（事前スライス済みサンプル・バックエンドなし）を試すか、[解説動画 (YouTube)](https://youtu.be/cRSoVq_reGQ) や [公式ドキュメント・ブログ (pancake.cooking)](https://pancake.cooking/) もあわせてご覧ください。

単一の Docker コンテナ（`linux/amd64` / `linux/arm64`、VNC ストリーミング不要）または Windows / macOS / Linux 向けデスクトップアプリとして動作し、Bambu Lab (LAN)、Klipper (Moonraker)、OctoPrint、PrusaLink、Duet、Flashforge、Elegoo Link (Centauri)、Repetier Server へ直接送信できます。ライセンスは **AGPL-3.0** です。

> [!NOTE]
> 本家では WIP の [5軸対応ブランチ](https://github.com/ZimengXiong/PancakeSlicer/tree/dev) や G-code シミュレーション（[GoetheLab デモ](https://goethelab.pancake.cooking/?demo=floating_pour&size=large)）、[PancakeSlicer Advanced デモ](http://demo5x.pancake.cooking/) も公開されています。

本家のノンプレナー開発や議論は [公式 Discord](https://discord.gg/fubwyFYsen) で行われています。本家へのコントリビューション（[比較・PR](https://github.com/ZimengXiong/PancakeSlicer/compare)）や [スポンサー支援](https://github.com/sponsors/ZimengXiong) も歓迎されています。

## 目次

- [インストール](#インストール)
- [対応プリンター](#対応プリンター)
- [ノンプレナー（非平面スライス）](#ノンプレナー非平面スライス)
- [セルフホスト対応](#セルフホスト対応)
- [動的プロファイル](#動的プロファイル)
- [Web 標準に基づく使いやすい UI](#web-標準に基づく使いやすい-ui)
- [その他の機能](#その他の機能)
- [技術メモ・アーキテクチャ](#技術メモアーキテクチャ)

## インストール

### デスクトップ版
本家ビルドは [ZimengXiong/PancakeSlicer Releases](https://github.com/ZimengXiong/PancakeSlicer/releases/latest) からダウンロードできます。

この日本語版リポジトリからローカルビルドする場合は、`web/` と `desktop/` でビルドしてください：

```powershell
# Web UI のビルド
cd web
npm install
npm run build

# デスクトップ版のコンパイル・起動（desktop/build に web・engine・cli を配置後）
cd ../desktop
npm install
npm start
```

※macOS 版は未署名のため、インストール後の初回起動前に `xattr -dr com.apple.quarantine /Applications/PancakeSlicer.app` を実行してください。

### Docker
Docker Compose での起動を推奨します（[`deploy/docker-compose.yml`](deploy/docker-compose.yml)、または Caddy による自動 HTTPS 対応の [`deploy/docker-compose.proxy.yml`](deploy/docker-compose.proxy.yml) を参照）。公式イメージは Docker Hub（`zimengxiong/pancakeslicer`）と GHCR（`ghcr.io/zimengxiong/pancakeslicer`）で `linux/amd64` / `linux/arm64` ネイティブ提供されています。

```yaml
services:
  pancakeslicer:
    image: zimengxiong/pancakeslicer:latest
    restart: unless-stopped
    ports:
      - "6868:6868"
    environment:
      ORCA_WEB_PRINTER_NETWORK: lan
      # ORCA_WEB_BEARER_TOKEN: <20文字以上のランダム文字列>
    volumes:
      - pancakeslicer-data:/data

volumes:
  pancakeslicer-data:
```

`docker compose up -d` を実行し、`http://<host>:6868` にアクセスしてください。環境変数や詳細な手順は [pancake.cooking/self-hosted](https://pancake.cooking/self-hosted/) にあります。

## 対応プリンター
以下のプリンターは、プリントヘッドの 3D モデルを使ってノンプレナーパスの干渉チェックが行われます（32 ファミリー・ノズル種別・テストヘッドを含む計 54 種類のヘッドモデルを同梱）。一覧にないプリンターでも平面・非平面スライスは可能で、汎用ヘッドモデル（大きめのクリアランスで角度を制限）にフォールバックするか、8 本コーンのヘッドクリアランス調整プリント（**キャリブレーション → ノンプレナー → ヘッドクリアランス**）でカスタム設定できます。検索可能な全一覧は [pancake.cooking/printers](https://pancake.cooking/printers/) を参照してください。

> [!CAUTION]
> PancakeSlicer のノンプレナー機能は実験的機能です。**必ず G-code プレビューでパスと干渉を確認し、監視できる状態で印刷してください。**

| ブランド | 機種 | 曲面トップ対応 |
|---|---|---|
| Bambu Lab | A1, A1 mini, A2L, P1P, P1S, P2S, X1, X1 Carbon, X1E, H2S | ✅ |
| Bambu Lab | H2D, H2D Pro, H2C, X2D | ⚠️ 大きく制限あり / 非推奨（第2ノズルによりクリアランスが極端に狭い） |
| Prusa | MK4, MK4S, MK4S HF, MK4 MMU3, MK4 MMU3 HF, CORE One (HF / MMU3 含む) | ✅ |
| Prusa | MINI, MINI IS, MK3S | ⚠️ 大きく制限あり / 非推奨（プローブがノズルから約 1.5 mm 上に位置するため） |
| Creality | Ender-3 V3, V3 Plus, V3 KE, K1, K1C, K1 SE, K1 Max (CFS-C 含む), K2, K2 Plus, K2 Pro, K2 SE | ✅ |
| Voron | 0.1, 2.4, Trident, Switchwire (Stealthburner) | ✅ |
| RatRig | V-Core 3, V-Core 4, V-Core 4 HYBRID | ✅ |
| Sovol | SV06, SV06 Plus, SV06 ACE, SV06 Plus ACE, SV08, SV08 MAX | ✅ |
| Anycubic | Kobra 2 (Neo / Plus / Pro / Max), Kobra 3, Kobra 3 V2, Kobra 3 Max | ✅ |
| Elegoo | Centauri Carbon, Neptune 4, 4 Plus, 4 Pro, 4 Max | ✅ |
| Flashforge | Adventurer 5M, 5M Pro, A5, AD5X, Creator 5, Creator 5 Pro, Guider4, Guider4 Pro | ✅ |
| Qidi | Q1 Pro, X-Max 3 | ✅ |
| Snapmaker | U1 | ✅ |

## ノンプレナー（非平面スライス）

誰でも手軽にノンプレナー造形を使えるようにすることが、このプロジェクトの最大の目的です。

https://github.com/user-attachments/assets/be7bebe1-bed5-4b60-bb04-9381344389ad

現在、**平面積層 (Flat layers)**、**曲面トップ (Curved tops)**、**スムーズモーフ (Smooth morph)**、**傾斜積層 (Slant・実験的)**、**曲面沿い積層 (Conformal layers・実験的)**、**応力配向 (Stress-aligned)**、**自動 (Auto)** に加え、Z コンタリングや波状レイヤーに対応しています。概要は [ノンプレナー解説](https://pancake.cooking/non-planar/)、技術詳細は [アルゴリズム解説ブログ](https://pancake.cooking/blog/how-non-planar-slicing-works/)、動画は [YouTube](https://youtu.be/cRSoVq_reGQ)、事前スライス済みサンプルは [デモ](https://demo.pancake.cooking/) で確認できます。

<img width="3840" height="2160" alt="image" src="https://github.com/user-attachments/assets/341f383d-551d-4d7f-a7bc-3c459c9d09ef" />

## セルフホスト対応
<img width="6024" height="4024" alt="ipad_image_btw" src="https://github.com/user-attachments/assets/b14fbeb9-f755-4a1c-acb1-b47890c3da86" />

ネイティブ Web アプリとしてセルフホストできます（VNC やリモートデスクトップ配信は不要で、PC ブラウザでも iPadOS でも快適に動作します）。

- メイカースペースや自宅ラボ全体で **1 つのスライサー・1 セットのプロファイルと設定** を共有可能
  - PC 間での設定同期が不要
  - 家族や友人が Bambu アカウントにログインしなくてもリモートから印刷可能
- プリンターごとに個別のリモートアクセス設定をする必要なし
  - PancakeSlicer をリバースプロキシ経由で公開するだけで、Bambu Lab (LAN)、Klipper (Moonraker)、OctoPrint、PrusaLink、Duet、Flashforge、Elegoo Link、Repetier Server へどこからでも直接送信可能
  - 組み込み認証として単一の共有トークン（`ORCA_WEB_BEARER_TOKEN`）も利用でき、独自ドメイン＋SSO の背後に置くことも可能

読み込み形式は **STL / OBJ / 3MF / STEP**、書き出し形式は **G-code / Bambu `.gcode.3mf` / プロジェクト `.3mf` / STL** に対応しています。他ソリューション（OrcaSlicer KasmVNC、Unlayered Slicer、WASM スライサー等）との比較は [pancake.cooking/compare](https://pancake.cooking/compare/) と [FAQ](https://pancake.cooking/faq/) をご覧ください。

## 動的プロファイル
<p width="100%" align="center">
  <img src="https://github.com/user-attachments/assets/08a25910-3786-46e2-821f-f12725ff9685" width="49%" alt="">
  <img src="https://github.com/user-attachments/assets/da0b5ba5-5b79-4141-94e8-9dec7a5a6565" width="49%" alt="">
</p>
<p align="center"><sub><i>(左: PancakeSlicer / 右: BambuStudio)</i></sub></p>

従来のスライサーでは、システムプロファイルが大量に表示され、積層ピッチ・ノズル径・プリンター機種ごとにプロファイルが分断されているため、お気に入りのインフィル設定などを変えるたびに別の積層ピッチや別機種で再設定し直す手間がありました。

PancakeSlicer ではプロファイルの考え方を刷新し、初期プロファイルは以下の **4 種類だけ** に絞っています：

- **Draft**（高速・試作用）
- **Everyday**（普段使い）
- **Fine detail**（高精細）
- **Strong**（高強度）

<img width="1600" height="891" alt="image" src="https://github.com/user-attachments/assets/36b95b56-3455-4fac-86af-6bb027110529" />

これらのプロファイルは **動的（Dynamic）** に計算されるため、すべてのプリンター・ノズル径・積層ピッチに横断してそのまま使えます。ライン幅などノズル径や積層ピッチから計算可能な項目は数式で自動算出し、速度など機種固有の値だけを上書きすることで、プロファイル数と管理コストを大幅に減らしています。

<img width="413" height="214" alt="image" src="https://github.com/user-attachments/assets/69ff399c-4a32-4f07-891a-088ef02028d5" />

## Web 標準に基づく使いやすい UI
約 20 年にわたりスライサー UI は C++ の wxWidgets で作られてきましたが、テキストボックスのリサイズ不可・Undo/Redo 不足・ESC キーでモーダルを閉じられない・シンタックスハイライトなし・開発時のホットリロード不可といった課題がありました。

<img width="1600" height="1540" alt="image" src="https://github.com/user-attachments/assets/a4042bb4-44a2-4cbb-a4b8-2d1719ff90e6" />

UI を Web 標準で構築することで、これらの問題を一挙に解決し、G-code エディタもシンタックスハイライトや補完を備えたモダンな編集体験になっています。

<img width="1600" height="891" alt="image" src="https://github.com/user-attachments/assets/877d6564-8c2a-4f4a-96ab-11346d24912d" />

## その他の機能
[オンラインデモ](https://demo.pancake.cooking/) でも各機能を試せます。

1. **フィラメント・プリンター・プロファイルの一元管理**
<img width="1600" height="891" alt="image" src="https://github.com/user-attachments/assets/dee93343-2ab5-4c33-b51a-380d9d72e097" />

2. **表面誤差推定付きの並列スライス比較**
<img width="1600" height="1005" alt="image" src="https://github.com/user-attachments/assets/42ee6c93-28a0-4593-9755-8494976674e9" />

3. **バージョン履歴**
<img width="1600" height="823" alt="image" src="https://github.com/user-attachments/assets/06d1cff7-a5ae-45cf-82cc-1cc44a8e3e31" />

4. **見やすいプリンター・プロファイル・フィラメントのドロップダウン**
<img width="1600" height="1163" alt="image" src="https://github.com/user-attachments/assets/9700a388-aa25-46de-8310-088ef02028d5" />

## 技術メモ・アーキテクチャ

- **デスクトップアプリ (Electron)**: 3D ビューポートの WebGL 性能・フォント描画の一貫性・オフスレッド Canvas 描画、そして Web 版と完全同一の UI コードを全 OS へ届けるため Electron を採用しています。
- **スライスエンジン (C++)**: OrcaSlicer の C++ スライスエンジンをベースにしており、上流のスライス改善を継続的に取り込めます。
- **バックエンドサービス (Go)**: プロジェクト、3D モデル、下書き、プロファイル、設定、送信履歴を管理します。スライスエンジンは隔離された子プロセスとしてオンデマンド起動（デフォルト最大 2 並列、`ORCA_WEB_MAX_JOBS` で変更可能）し、SSE でブラウザへ進捗をストリーミングします。エンジンを子プロセス分離することで、万一のクラッシュやメモリ急増でもサービス本体が落ちない設計になっています（詳細は [アーキテクチャ解説](https://pancake.cooking/blog/self-hosted-orcaslicer-architecture/)）。

UI モックアップと開発時の記録：
<img width="1600" height="943" alt="image" src="https://github.com/user-attachments/assets/7ea30137-ba8c-4f39-867d-f3beee2aa945" />
<img width="828" height="584" alt="image" src="https://github.com/user-attachments/assets/8dc6b38e-131b-4329-b8ee-61443cb201a9" />
<img width="820" height="648" alt="image" src="https://github.com/user-attachments/assets/7c1b212f-2026-4b2a-9e3b-fd66049854fc" />
<img width="556" height="745" alt="image" src="https://github.com/user-attachments/assets/d1986b74-42f3-4ad9-ac9c-97692a8fcfce" />
