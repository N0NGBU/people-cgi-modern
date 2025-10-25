# 🚀 PeoPle 현대판 배포 가이드

## Vercel 무료 배포 (추천)

### 1단계: GitHub에 코드 업로드
1. GitHub에서 새 리포지토리 생성
2. 로컬에서 다음 명령어 실행:
```bash
cd people-modern
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/yourusername/people-modern.git
git push -u origin main
```

### 2단계: Vercel 배포
1. [Vercel](https://vercel.com) 접속
2. GitHub 계정으로 로그인
3. "New Project" 클릭
4. GitHub 리포지토리 선택
5. 환경 변수 설정:
   - `JWT_SECRET`: 임의의 긴 문자열 (예: `your-super-secret-jwt-key-here`)
6. "Deploy" 클릭

### 3단계: 친구들과 공유
배포 완료 후 받은 URL을 친구들에게 공유하세요!

## 다른 호스팅 옵션

### Railway (무료 티어)
1. [Railway](https://railway.app) 접속
2. GitHub 리포지토리 연결
3. 환경 변수 설정: `JWT_SECRET`
4. 자동 배포

### Render (무료 티어)
1. [Render](https://render.com) 접속
2. "New Web Service" 선택
3. GitHub 리포지토리 연결
4. 환경 변수 설정: `JWT_SECRET`
5. 배포

## 로컬 테스트

```bash
# 의존성 설치
npm install

# 개발 서버 실행
npm run dev

# 브라우저에서 http://localhost:3000 접속
```

## 환경 변수

### 필수 환경 변수
- `JWT_SECRET`: JWT 토큰 암호화 키 (배포 시 반드시 설정)

### 선택적 환경 변수
- `PORT`: 서버 포트 (기본값: 3000)

## 문제 해결

### 자주 발생하는 문제

**Q: Vercel 배포 실패**
A: `JWT_SECRET` 환경 변수가 설정되었는지 확인하세요.

**Q: 로그인 안됨**
A: 데이터베이스가 초기화되었는지 확인하세요. 첫 번째 요청 시 자동으로 초기화됩니다.

**Q: 친구들이 접속 안됨**
A: URL이 올바른지 확인하고, HTTPS를 사용하는지 확인하세요.

## 성능 최적화

### 친구들과 사용하기에 최적화된 설정
- SQLite 데이터베이스 (파일 기반)
- JWT 토큰 인증 (세션 불필요)
- 정적 파일 캐싱
- API 응답 최적화

## 보안 고려사항

- 비밀번호는 bcrypt로 해시화
- JWT 토큰으로 인증
- SQL 인젝션 방지
- CORS 설정

## 모니터링

### Vercel 대시보드에서 확인 가능
- 트래픽 사용량
- 응답 시간
- 에러 로그
- 배포 상태

## 확장 가능성

친구들이 많아지면:
- PostgreSQL로 업그레이드
- Redis 캐싱 추가
- CDN 사용
- 로드 밸런싱

## 즐거운 게임 되세요! 🎮
