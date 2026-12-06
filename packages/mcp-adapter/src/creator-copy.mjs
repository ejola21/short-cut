// 엔진의 코드와 대본은 그대로 두고, 앱이 만든 안내 문장에만 적용한다.
export function creatorCopy(message) {
  return message.replace(/작업 번호/gu, '진행 번호').replace(/작업/gu, '만들기')
    .replace(/계획/gu, '구성').replace(/렌더(?:링)?/gu, '영상 만들기')
    .replace(/스키마/gu, '입력 형식').replace(/매니페스트/gu, '장면 정보')
    .replace(/공급자/gu, 'AI 연결 방법').replace(/검증 경고/gu, '확인할 점').replace(/검증/gu, '확인')
    .replace(/\bAPI 키/gu, 'AI 연결 키').replace(/\b(?:API|CLI)\b/gu, '앱 연결')
    .replace(/\bpayload\b/giu, '보낸 내용').replace(/\bjob\b/giu, '만들기')
}
