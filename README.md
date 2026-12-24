# 사교원 통합사이트 (sakyowon.co.kr 뿌리)

`main` 에 합쳐지면 서버가 3분 안에 받아 `https://sakyowon.co.kr/` 에 그대로 올린다(빌드 없음).

| 경로 | 내용 |
|---|---|
| `index.html` | 통합사이트 SPA — 첫 화면·둘러보기·회원가입·문의·AX컨설팅·양성과정·내 페이지(해시 주소 `#/…`) |
| `axc/` `axcamp/` `map/` `ask/` `join/` | 속 화면의 **정적 소개 쪽**(검색용 제 주소). `tools/prerender.js` 가 만든다 — 손으로 고치지 않는다 |
| `hatsoja/` | 햇소자 |
| `simin/` `bids/` `cre/` `staff/` … | 딸린 화면들 |
| `ai-dock.js` `scroll-fx.js` `pwa-install.js` | 여러 사이트가 함께 쓰는 공용 스크립트 |
| `sitemap.xml` `robots.txt` `llms.txt` | 검색·AI 안내 |

공용 디자인 토큰 `sk-tokens.css`(변수 `--sk-…`)는 이 저장소에 없고 서버가 모든 쪽에 실어 준다.
그래서 색·글씨 변수는 `var(--sk-이름, 기존값)` 꼴로 써서, 토큰이 없는 곳(로컬)에서도 같은 값으로 보이게 한다.

## 속 화면 정적 소개 쪽 다시 만들기

통합사이트의 속 화면은 `#/axc` 같은 해시 주소라 검색에 걸리지 않는다. 그래서 각 화면을 실제로 그려
그 글만 뽑은 쪽을 `/axc/` 같은 제 주소에 둔다. 쪽마다 「이 화면 열기」 단추가 `/#/axc` 로 보낸다(자동 넘김 없음).

**`index.html` 에서 이 화면들의 문구·값을 고쳤으면 반드시 다시 만들어 함께 커밋한다.**

```bash
npm i -g playwright && npx playwright install chromium   # 처음 한 번
NODE_PATH=$(npm root -g) node tools/prerender.js           # 쪽을 다시 만들고 sitemap.xml 날짜를 맞춘다
NODE_PATH=$(npm root -g) node tools/prerender.js --check   # 고치지 않고, 지금 파일이 화면과 다르면 종료 코드 1
```

- 스크립트가 저장소 뿌리를 임시 포트로 띄워 화면을 그린다. 바깥으로는 아무 요청도 보내지 않는다.
- 글·값은 SPA 가 그린 그대로 옮긴다. 입력 칸·단추·그림은 뺀다.
- 로컬에는 `/api` 가 없으므로 서버가 채우는 칸(이용료 등)은 빠진다. 「불러오지 못했습니다」 같은 글이
  뽑힌 쪽에 남으면 스크립트가 멈춘다 — 그때는 `tools/prerender.js` 의 `PAGES[].drop` 에 그 칸을 더한다.
- 쪽을 더하려면 `PAGES` 에 한 줄(`dir` 폴더 이름 · `hash` 화면 주소 · `root` 본문 상자)을 넣는다.
  폴더 이름은 서버가 쓰는 경로(`api` `dav` `dl` `bjj` `mangnam-*` `academy-site` `teamlearning-site` `sakyowon-wiki*`)와 겹치면 안 된다.
