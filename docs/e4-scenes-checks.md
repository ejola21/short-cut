# E4 장면 자원 검증

## 글꼴

| 글꼴 | 버전 | 원본 굵기 | 예약 글꼴 이름 | 바이트 |
|---|---|---|---|---:|
| Pretendard | 1.3.9 | Regular·SemiBold·Bold·ExtraBold | Pretendard | 6,303,228 |
| Black Han Sans | 1.001 | Regular | 명시 없음 | 998,424 |
| LINE Seed Sans KR | 1.000 | Regular·Bold | 확인한 원문과 파일에 명시 없음 | 6,355,200 |
| SUIT | 2.0.5 | Regular·Bold | SUIT | 703,716 |
| 합계 | | 원본 OTF·TTF 9개 | | **14,360,568** |

네 글꼴에 SIL OFL 1.1과 출처를 동봉했다. LINE Seed Sans KR 공식 ZIP에는 별도 라이선스 파일이 없어 OTF 내부 저작권 표시와 SIL의 공식 OFL 전문을 동봉했다. 파일·라이선스 해시와 원본 확인 경로는 [글꼴 목록](../packages/scenes/_fonts/sources.json)에 있다. [LINE 공식 안내](https://seed.line.me/index_kr.html)

잘난체는 별도 배포 라이선스를 사용하므로 OFL 글꼴 묶음에서 제외했다. [잘난체 공식 안내](https://image.goodchoice.kr/images/jalnan_font/jalnan-font-202004ver.pdf#page=3)

## 릴스 안전 영역

1080×1920 프레임에서 설계의 위 8%(153.6px), 아래 20%(384px), 오른쪽 12%(129.6px)를 적용했다. 공개 릴스의 공통 좌표를 명시한 공식 자료는 확인하지 못했다. Meta 광고 안내는 별도 광고 배치에 위 14%, 아래 35%, 좌우 6%를 권장한다. [Meta Instagram 릴스 동영상 광고 안내](https://business-auth.facebook.com/business/ads-guide/update/video/instagram-reels)

같은 합성 계획의 정지 장면을 네 룩으로 렌더했고 네 RGBA 해시가 모두 달랐다. 안전 영역 참고 그림은 설계 비율을 1080×1920 합성 배경에 표시했다.

## 장면 도구 모음

도구 모음으로 옮기기 전과 후의 네 룩 RGBA 해시가 모두 일치했다. 확대·얼굴 따라가기 각각 211개 키프레임도 값과 순서가 같았다.

## 효과음

모든 파일은 [자체 합성기](../tools/sounds/generate.mjs)가 만든 48 kHz·스테레오·PCM 16비트 WAV 원본이다. 파일마다 시드, 출처, 원본과 배포 파일의 SHA-256을 [효과음 목록](../packages/sounds/sources.json)에 기록했다.

| 파일 | 바이트 | 파일 | 바이트 |
|---|---:|---|---:|
| whoosh-soft | 46,124 | swipe | 34,604 |
| whoosh-fast | 30,764 | riser-short | 80,684 |
| pop | 21,164 | impact-soft | 38,444 |
| ding | 38,444 | correct | 61,484 |
| click | 10,604 | wrong | 53,804 |
| tick | 15,404 | sparkle | 69,164 |

총 500,688바이트다. 기본 제목과 확대에만 사용 신호를 두었다. 자막과 얼굴 따라가기는 연속 구간이므로 별도 신호를 두지 않았다.

- 0.600초 효과음은 AAC로 인코딩한 출력에서 0.603초에 시작했다. 오차 3ms, 30 fps 한 프레임 이내다.
- 겹치는 효과음 버스는 −31.62 LUFS였다. 합성 음성 구간만 비교했을 때 −27.09 → −27.10 LUFS로 0.01 LU 차이였다.
- 미등록 WAV는 빌드에서 거부됐다. 효과음을 끈 렌더의 AAC 스트림 해시도 원본과 일치했다.
