# 기도

Vite + React + TypeScript + Supabase + Capacitor

## 처음 실행하기

1. [supabase.com](https://supabase.com)에서 프로젝트를 만들고, SQL Editor에서 `supabase/schema.sql`을 한 번 실행합니다.
2. `.env.example`을 `.env`로 복사하고 Project URL과 anon(publishable) key를 넣습니다. service_role key는 넣지 마세요.
3. `npm install` 다음 `npm run dev`

## 배포

- 웹: `npm run build` 결과물인 `dist` 폴더를 Vercel이나 Netlify에 올립니다. 환경 변수 두 개를 거기에도 넣고, Supabase의 Authentication > URL Configuration에 사이트 주소를 등록하세요.
- 폰 앱: `capacitor.config.ts`의 `appId`를 바꾸고 `npx cap add ios`(또는 `android`)를 한 번 실행한 뒤 `npm run ios`(또는 `npm run android`)
- Claude 아티팩트: `npm run build:claude` 결과물은 `dist-claude/index.html`

## 구조

- `src/backend/` 저장소. `supabase.tsx`와 `claude.tsx`가 같은 인터페이스(`types.ts`의 `Backend`)를 구현하고, 빌드할 때 하나만 들어갑니다.
- `src/useStore.ts` 데이터 구독과 정리
- `src/lib/stats.ts` 기간별 합계와 평균
- `src/components/` 화면

## PDF

설정의 'PDF로 내보내기'에서 만듭니다. `src/lib/letter.ts`가 Letter 용지에 배치하고, 미리보기와 `src/lib/pdf.ts`가 같은 배치를 그립니다. 글꼴은 `public/fonts`의 Pretendard(OFL 라이선스)입니다.

## 폰에 설치하기

배포한 사이트를 안드로이드 크롬으로 열고 설정에서 '앱으로 설치'를 누릅니다. 아이폰은 Safari의 공유 메뉴에서 '홈 화면에 추가'를 누릅니다.

## 지문, 얼굴 인식

설정에서 켜면 PIN 대신 쓸 수 있고, 기기마다 따로 켭니다. 웹사이트는 https 주소(또는 localhost)에서, 폰 앱은 시스템 지문 창으로 동작합니다. iOS 앱은 `ios/App/App/Info.plist`에 `NSFaceIDUsageDescription`(예: 기도 노트를 열 때 사용합니다)을 넣어야 합니다. Claude 아티팩트 안에서는 쓸 수 없습니다.

## PIN

처음 PIN은 0000이고 설정에서 바꿉니다. PIN은 옆 사람이 화면을 못 보게 하는 잠금이고, 데이터 자체는 계정 로그인과 RLS가 지킵니다. PIN을 잊으면 Supabase의 `settings` 테이블에서 본인 행 중 `id = 'pin'`을 지우세요. 다시 0000이 됩니다.
