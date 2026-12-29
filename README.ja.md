# SimReady ローポリ

[English](README.md) | [한국어](README.ko.md) | 日本語

NVIDIA SimReady の3Dモデル10点をローポリ化したファイルです。17.14 MB を 337.4 KB に縮小しました。テクスチャを使わず頂点カラーだけを持つGLBなので、three.js など `KHR_mesh_quantization` に対応した glTF 2.0 ビューアーでそのまま開けます。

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
- ビール瓶のガラスを不透明にし、ラベルを除外

## モデル

| 分類 | モデル | 三角形 | サイズ |
|---|---|---|---|
| 食品・飲料 | [ビール瓶](lowpoly/food/food_beverage_beerBottle_a01.glb) | 8,856 → 300 | 124.9 KB → 4.9 KB |
| 食品・飲料 | [ナス](lowpoly/food/food_produce_eggplant_a01.glb) | 1,884 → 500 | 137.4 KB → 7.4 KB |
| 梱包・容器 | [段ボール箱](lowpoly/packaging/box_cardboard_a01.glb) | 554 → 300 | 55.9 KB → 4.7 KB |
| 梱包・容器 | [プラスチックドラム](lowpoly/packaging/drum_plastic_blue_a01.glb) | 27,858 → 498 | 235.8 KB → 7.2 KB |
| 物流・保管 | [パレット](lowpoly/logistics/pallet_a01.glb) | 2,052 → 300 | 248.6 KB → 5.1 KB |
| 物流・保管 | [大型ラック](lowpoly/logistics/rack_bulk_storage_a03.glb) | 323,200 → 5,846 | 3.47 MB → 62.7 KB |
| 物流・保管 | [フォークリフト](lowpoly/logistics/vehicle_forklift_blue_a01.glb) | 329,784 → 5,026 | 2.55 MB → 96.2 KB |
| 工具・整備 | [電動ドリル](lowpoly/tools/powerTool_drill_b01.glb) | 151,101 → 1,684 | 1.20 MB → 22.5 KB |
| 自動車部品 | [V8エンジン](lowpoly/automotive/engineAssembly_v8_engine_a01.glb) | 958,715 → 7,611 | 7.40 MB → 99.1 KB |
| 家具・オフィス | [オフィスチェア](lowpoly/furniture/chair_office_fabric_manager_a01.glb) | 91,424 → 1,963 | 1.72 MB → 27.5 KB |

## 分類

[catalog.csv](catalog.csv) に、元のデータセットの全2,595モデルを12の分類に整理しました。ローポリのファイルは上記の10点のみです。

| フォルダー | 分類 | 元のモデル数 | 収録数 |
|---|---|---:|---:|
| `food` | 食品・飲料 | 531 | 2 |
| `kitchen` | キッチン・食器 | 225 | 0 |
| `packaging` | 梱包・容器 | 255 | 2 |
| `logistics` | 物流・保管 | 157 | 3 |
| `tools` | 工具・整備 | 403 | 1 |
| `automotive` | 自動車部品 | 283 | 1 |
| `medical` | 医療 | 215 | 0 |
| `furniture` | 家具・オフィス | 78 | 1 |
| `safety` | 安全・標識 | 95 | 0 |
| `cleaning` | 清掃・廃棄物 | 66 | 0 |
| `facility` | 建築・設備 | 110 | 0 |
| `hobby` | 文具・画材・その他 | 177 | 0 |

## 注意事項

- このプロジェクトは NVIDIA および codepawl が制作、後援、承認したものではありません。
- NVIDIA および SimReady は NVIDIA Corporation の名称です。CC BY 4.0 は商標の使用を許諾するものではありません。
- モデルは現状のまま提供され、いかなる保証もありません。
