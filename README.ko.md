# SimReady 로우폴리

[English](README.md) | 한국어 | [日本語](README.ja.md)

**[탐색기 열기](https://ff-1204.github.io/simready-lowpoly/?lang=ko)**: 브라우저에서 물건을 찾아 3D로 보고 GLB 파일로 받을 수 있습니다.

NVIDIA SimReady 3D 모델 2,594개를 로우폴리로 줄인 파일입니다. 3.14 GB를 78.1 MB로 줄였습니다. 텍스처 없이 꼭짓점 색만 담은 GLB라서 three.js 등 `KHR_mesh_quantization`을 지원하는 glTF 2.0 뷰어에서 바로 열립니다.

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
- 투과율이 낮은 유리를 불투명하게 바꾸고, 라벨과 인쇄는 흐려지거나 제외됨

## 모델

모델별 용량과 삼각형 수는 [lowpoly/report.json](lowpoly/report.json)에 있습니다.

## 분류

[catalog.csv](catalog.csv)에 원본 데이터셋의 모델 2,595개를 12개 분류로 정리했습니다. 그중 2,594개를 변환했고, `set_office_main_a01`은 줄이면 모양이 깨져서 뺐습니다.

| 폴더 | 분류 | 원본 모델 수 | 포함된 수 | 용량 | 미리보기 |
|---|---|---:|---:|---:|---|
| `food` | 식품·음료 | 531 | 531 | 9.4 MB | [보기](preview/food.png) |
| `kitchen` | 주방·식기 | 225 | 225 | 2.7 MB | [보기](preview/kitchen.png) |
| `packaging` | 포장·용기 | 255 | 255 | 6.8 MB | [보기](preview/packaging.png) |
| `logistics` | 물류·보관 | 157 | 157 | 10.4 MB | [보기](preview/logistics.png) |
| `tools` | 공구·정비 | 403 | 403 | 16.0 MB | [보기](preview/tools.png) |
| `automotive` | 자동차 부품 | 283 | 283 | 13.3 MB | [보기](preview/automotive.png) |
| `medical` | 의료 | 215 | 215 | 6.2 MB | [보기](preview/medical.png) |
| `furniture` | 가구·사무 | 78 | 77 | 1.3 MB | [보기](preview/furniture.png) |
| `safety` | 안전·표지 | 95 | 95 | 2.8 MB | [보기](preview/safety.png) |
| `cleaning` | 청소·폐기물 | 66 | 66 | 1.2 MB | [보기](preview/cleaning.png) |
| `facility` | 건축·설비 | 110 | 110 | 5.0 MB | [보기](preview/facility.png) |
| `hobby` | 문구·미술·기타 | 177 | 177 | 3.1 MB | [보기](preview/hobby.png) |

## 참고

- 이 프로젝트는 NVIDIA나 codepawl이 제작, 후원, 보증한 것이 아닙니다.
- NVIDIA와 SimReady는 NVIDIA Corporation의 명칭입니다. CC BY 4.0은 상표 사용권을 주지 않습니다.
- 모델은 있는 그대로 제공되며 어떠한 보증도 하지 않습니다.
