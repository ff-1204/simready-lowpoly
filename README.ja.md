# SimReady ローポリ

[English](README.md) | [한국어](README.ko.md) | 日本語

**[エクスプローラーを開く](https://ff-1204.github.io/simready-lowpoly/?lang=ja)**: ブラウザでモデルを検索し、3Dで確認してGLBファイルをダウンロードできます。

NVIDIA SimReady の3Dモデル2,594点をローポリ化したファイルです。3.14 GB を 78.1 MB に縮小しました。テクスチャを使わず頂点カラーだけを持つGLBなので、three.js など `KHR_mesh_quantization` に対応した glTF 2.0 ビューアーでそのまま開けます。

![左が元のモデル、右がローポリ](compare.png)

## クレジット

- 元の3Dモデル: **NVIDIA SimReady**、[nvidia/simready-assets](https://huggingface.co/datasets/nvidia/simready-assets)
- 入力に使用したGLB変換版: **codepawl**、[codepawl/simready-glb](https://huggingface.co/datasets/codepawl/simready-glb)
- ローポリ化: **ff-1204**
- ライセンス: [クリエイティブ・コモンズ 表示 4.0 国際 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)

モデルを再利用する場合は、次のクレジットを記載してください。

```text
"SimReady Low-Poly" by ff-1204, modified from NVIDIA SimReady (https://huggingface.co/datasets/nvidia/simready-assets) via codepawl/simready-glb (https://huggingface.co/datasets/codepawl/simready-glb), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
```

## 元のモデルからの変更点

- 三角形の数を減らし、外側から見えない面を削除
- テクスチャと法線を削除し、色を頂点に保存
- すべての部品を1つのメッシュに統合し、ジョイント、質量、衝突判定のデータを削除
- 透過率の低いガラスを不透明に変更し、ラベルや印刷はぼかすか除外

## モデル

モデルごとのサイズと三角形の数は [lowpoly/report.json](lowpoly/report.json) にあります。

## 分類

[catalog.csv](catalog.csv) に、元のデータセットの全2,595モデルを12の分類に整理しました。そのうち2,594モデルを変換し、`set_office_main_a01` は削減すると形が崩れるため除外しました。

| フォルダー | 分類 | 元のモデル数 | 収録数 | サイズ | プレビュー |
|---|---|---:|---:|---:|---|
| `food` | 食品・飲料 | 531 | 531 | 9.4 MB | [表示](preview/food.png) |
| `kitchen` | キッチン・食器 | 225 | 225 | 2.7 MB | [表示](preview/kitchen.png) |
| `packaging` | 梱包・容器 | 255 | 255 | 6.8 MB | [表示](preview/packaging.png) |
| `logistics` | 物流・保管 | 157 | 157 | 10.4 MB | [表示](preview/logistics.png) |
| `tools` | 工具・整備 | 403 | 403 | 16.0 MB | [表示](preview/tools.png) |
| `automotive` | 自動車部品 | 283 | 283 | 13.3 MB | [表示](preview/automotive.png) |
| `medical` | 医療 | 215 | 215 | 6.2 MB | [表示](preview/medical.png) |
| `furniture` | 家具・オフィス | 78 | 77 | 1.3 MB | [表示](preview/furniture.png) |
| `safety` | 安全・標識 | 95 | 95 | 2.8 MB | [表示](preview/safety.png) |
| `cleaning` | 清掃・廃棄物 | 66 | 66 | 1.2 MB | [表示](preview/cleaning.png) |
| `facility` | 建築・設備 | 110 | 110 | 5.0 MB | [表示](preview/facility.png) |
| `hobby` | 文具・画材・その他 | 177 | 177 | 3.1 MB | [表示](preview/hobby.png) |

## 注意事項

- このプロジェクトは NVIDIA および codepawl が制作、後援、承認したものではありません。
- NVIDIA および SimReady は NVIDIA Corporation の名称です。CC BY 4.0 は商標の使用を許諾するものではありません。
- モデルは現状のまま提供され、いかなる保証もありません。
