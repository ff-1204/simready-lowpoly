# SimReady 로우폴리

[English](README.md) | 한국어 | [日本語](README.ja.md)

NVIDIA SimReady 3D 모델 10개를 로우폴리로 줄인 파일입니다. 17.14 MB를 337.4 KB로 줄였습니다. 텍스처 없이 꼭짓점 색만 담은 GLB라서 three.js 등 `KHR_mesh_quantization`을 지원하는 glTF 2.0 뷰어에서 바로 열립니다.

![왼쪽이 원본, 오른쪽이 로우폴리](compare.png)

## 출처

- 원본 3D 모델: **NVIDIA SimReady**, [nvidia/simready-assets](https://huggingface.co/datasets/nvidia/simready-assets)
- 입력으로 쓴 GLB 변환본: **codepawl**, [codepawl/simready-glb](https://huggingface.co/datasets/codepawl/simready-glb)
- 로우폴리 수정: **ff-1204**
- 라이선스: [크리에이티브 커먼즈 저작자표시 4.0 국제 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)

이 모델을 다시 사용할 때는 아래 출처를 함께 적어 주세요.

```text
"SimReady Low-Poly" by ff-1204, modified from NVIDIA SimReady (https://huggingface.co/datasets/nvidia/simready-assets) via codepawl/simready-glb (https://huggingface.co/datasets/codepawl/simready-glb), licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
```

## 원본에서 바꾼 점

- 삼각형 수를 줄이고 밖에서 보이지 않는 면을 제거
- 텍스처와 법선을 제거하고 색을 꼭짓점에 저장
- 모든 부품을 메시 하나로 합치고 관절, 질량, 충돌 정보를 제거
- 맥주병 유리를 불투명하게 바꾸고 라벨을 제외

## 모델

| 분류 | 모델 | 삼각형 | 용량 |
|---|---|---|---|
| 식품·음료 | [맥주병](lowpoly/food/food_beverage_beerBottle_a01.glb) | 8,856 → 300 | 124.9 KB → 4.9 KB |
| 식품·음료 | [가지](lowpoly/food/food_produce_eggplant_a01.glb) | 1,884 → 500 | 137.4 KB → 7.4 KB |
| 포장·용기 | [종이 상자](lowpoly/packaging/box_cardboard_a01.glb) | 554 → 300 | 55.9 KB → 4.7 KB |
| 포장·용기 | [플라스틱 드럼통](lowpoly/packaging/drum_plastic_blue_a01.glb) | 27,858 → 498 | 235.8 KB → 7.2 KB |
| 물류·보관 | [팔레트](lowpoly/logistics/pallet_a01.glb) | 2,052 → 300 | 248.6 KB → 5.1 KB |
| 물류·보관 | [대형 선반](lowpoly/logistics/rack_bulk_storage_a03.glb) | 323,200 → 5,846 | 3.47 MB → 62.7 KB |
| 물류·보관 | [지게차](lowpoly/logistics/vehicle_forklift_blue_a01.glb) | 329,784 → 5,026 | 2.55 MB → 96.2 KB |
| 공구·정비 | [전동드릴](lowpoly/tools/powerTool_drill_b01.glb) | 151,101 → 1,684 | 1.20 MB → 22.5 KB |
| 자동차 부품 | [V8 엔진](lowpoly/automotive/engineAssembly_v8_engine_a01.glb) | 958,715 → 7,611 | 7.40 MB → 99.1 KB |
| 가구·사무 | [사무용 의자](lowpoly/furniture/chair_office_fabric_manager_a01.glb) | 91,424 → 1,963 | 1.72 MB → 27.5 KB |

## 분류

[catalog.csv](catalog.csv)에 원본 데이터셋의 모델 2,595개를 12개 분류로 정리했습니다. 로우폴리 파일은 위의 10개만 들어 있습니다.

| 폴더 | 분류 | 원본 모델 수 | 포함된 수 |
|---|---|---:|---:|
| `food` | 식품·음료 | 531 | 2 |
| `kitchen` | 주방·식기 | 225 | 0 |
| `packaging` | 포장·용기 | 255 | 2 |
| `logistics` | 물류·보관 | 157 | 3 |
| `tools` | 공구·정비 | 403 | 1 |
| `automotive` | 자동차 부품 | 283 | 1 |
| `medical` | 의료 | 215 | 0 |
| `furniture` | 가구·사무 | 78 | 1 |
| `safety` | 안전·표지 | 95 | 0 |
| `cleaning` | 청소·폐기물 | 66 | 0 |
| `facility` | 건축·설비 | 110 | 0 |
| `hobby` | 문구·미술·기타 | 177 | 0 |

## 참고

- 이 프로젝트는 NVIDIA나 codepawl이 제작, 후원, 보증한 것이 아닙니다.
- NVIDIA와 SimReady는 NVIDIA Corporation의 명칭입니다. CC BY 4.0은 상표 사용권을 주지 않습니다.
- 모델은 있는 그대로 제공되며 어떠한 보증도 하지 않습니다.
