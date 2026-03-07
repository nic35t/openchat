# 한가자! — 개발 가이드 (CLAUDE.md)

## 프로젝트 구조

```
hangaja/
├── apps/api/          # NestJS Backend (TypeScript strict)
│   ├── src/
│   │   ├── auth/      # FN-001 (로그인/회원가입)
│   │   ├── users/     # FN-002 (온보딩), FN-401 (아이 프로필)
│   │   ├── places/    # FN-101~104
│   │   ├── alerts/    # FN-201~204
│   │   ├── recommend/ # FN-301~302
│   │   ├── polling/   # 혼잡도 수집
│   │   ├── prisma/    # PrismaService
│   │   └── common/    # 공통 데코레이터/필터
│   └── prisma/
│       ├── schema.prisma
│       └── seed.ts
├── docker-compose.yml
└── .env.example
```

## 개발 환경 실행

```bash
# 1. 의존성 설치
cd apps/api && npm install

# 2. 인프라 실행
docker-compose up -d postgres redis

# 3. DB 마이그레이션
cd apps/api && npx prisma migrate dev

# 4. 시드 데이터
cd apps/api && npm run prisma:seed

# 5. 개발 서버 실행
cd apps/api && npm run start:dev
```

## API 응답 형식

```typescript
// 성공
{ success: true, data: T }

// 실패
{ success: false, error: { code: string, message: string } }
```

## 코딩 규칙

- TypeScript strict mode 필수
- 커밋: `feat(module): 설명` / `fix(module): 설명`
- 기능 ID (FN-xxx) 커밋에 명시
- Prisma 엔티티 직접 반환 금지 (refreshToken 등 민감 필드 주의)

## Sprint 현황

- [x] Sprint 1: FN-001 (인증), FN-002 (온보딩), FN-401 (아이 프로필)
- [ ] Sprint 2: FN-101 (지도 혼잡도), FN-102 (검색)
- [ ] Sprint 2~3: FN-103 (장소 상세)
- [ ] Sprint 3: FN-104 (카테고리), FN-201 (알림 등록)
- [ ] Sprint 4: FN-202~204 (알림 엔진/발송/관리)
- [ ] Sprint 5~6: FN-301, FN-302, FN-402
- [ ] Sprint 7~8: FN-403
