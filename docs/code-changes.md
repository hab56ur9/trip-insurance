# 코드 변경 설명서: 오라클 승인, NFT당 1건, 서명 검증 강화

기말 평가 기준으로 발표자료와 코드를 AI로 검토한 결과에서 나온 개선 제안 중, 변경 범위가 작은 3가지를 코드에 반영했다. 이 문서는 무엇을 왜 바꿨는지, 어떻게 확인하는지를 팀원이 이해하도록 정리한 것이다.

> **주의**: 작성 환경에서 `forge test`를 실행하지 못했다. 코드를 읽고 작성했으므로 병합 전에 아래 "확인 방법"을 꼭 실행한다.

## 1. 한눈에 보기

| # | 문제 | 변경 | 효과 |
|---|---|---|---|
| 1 | 보험 요청자가 판정 오라클 주소를 마음대로 지정할 수 있었다. 자기 지갑을 오라클로 정해 스스로 "조건 충족"을 서명할 수 있었다. | 배포자만 `setOracle`로 오라클을 등록한다. 등록되지 않은 오라클로 `requestPolicy`를 하면 `OracleNotApproved`로 거절한다. | 판정 권한이 승인된 오라클로 제한된다. |
| 2 | 같은 예약 NFT로 보험을 여러 번 들 수 있었다. 하나의 예약에 대해 보장금을 중복으로 받을 수 있었다. | `insuredToken`으로 NFT당 한 건만 허용한다(`AlreadyInsured`). 입찰이 없어 유찰되면 해제해서 다시 가입할 수 있다. | 한 예약에 보험 한 건. |
| 3 | 서명 검증이 `ecrecover`를 직접 쓰면서 v, s 값 범위를 검사하지 않았다. | v가 27/28인지, s가 곡선 위수의 절반 이하인지 검사한다. | 같은 서명을 변형한 서명(malleability)을 거절한다. |

## 2. 코드 변경 상세

### 2.1 `src/TripInsurance.sol`

**오라클 승인 (변경 1)**
```solidity
address public immutable owner;                      // 배포자
mapping(address => bool) public approvedOracle;      // 승인된 오라클

function setOracle(address oracle_, bool approved) external {
    if (msg.sender != owner) revert NotOwner();
    approvedOracle[oracle_] = approved;
    emit OracleSet(oracle_, approved);
}

// requestPolicy 안
if (!approvedOracle[condition.oracle]) revert OracleNotApproved();
```
- `owner`는 컨트랙트를 배포한 주소(생성자의 `msg.sender`)다. 생성자 시그니처는 그대로라서 배포 방법이 크게 바뀌지 않는다.

**NFT당 1건 (변경 2)**
```solidity
mapping(uint256 => bool) public insuredToken;

// requestPolicy 안
if (insuredToken[tokenId]) revert AlreadyInsured();
...
insuredToken[tokenId] = true;

// bind 안, 입찰이 없어 유찰될 때
insuredToken[policy.tokenId] = false;
```

**서명 검사 (변경 3)** (`recover` 함수 안)
```solidity
if (v != 27 && v != 28) return address(0);
if (uint256(s) > 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0) return address(0);
```
- `address(0)`을 돌려주면 `settle`에서 조건에 적힌 오라클과 달라 `WrongOracle`로 거절된다.

### 2.2 배포 흐름

오라클 승인이 생겼으므로 배포 때 시연용 오라클 주소를 등록해야 한다. 등록하지 않으면 모든 가입이 `OracleNotApproved`로 거절된다.

| 파일 | 변경 |
|---|---|
| `script/Deploy.s.sol` | 환경변수 `ORACLE`이 있으면 `setOracle(ORACLE, true)` 호출, 배포 JSON에 `oracle` 기록 |
| `script/local-up.sh` | 로컬 anvil의 오라클 계정 주소(`ORACLE`)를 배포에 전달 |
| `script/deploy-remote.sh` | `ORACLE`(없으면 `ORACLE_KEY`에서 계산)를 배포에 전달 |
| `e2e/harness.js` | `ORACLE: addressOf("oracle")`를 배포 환경변수에 추가 |

### 2.3 `docs/tech.html`
- 한계 표의 "중복 가입"과 "오라클 신뢰" 설명을 새 동작에 맞게 고쳤다. (`tech.pdf`는 재생성이 필요하다.)

## 3. 테스트

기존 `setUp`에 오라클 등록 1줄(`insurance.setOracle(oracle, true)`)을 추가하고, 새 테스트 5개를 넣었다.

| 테스트 | 확인하는 것 |
|---|---|
| `test_O1_RejectsUnapprovedOracle` | 미승인 오라클로 가입하면 `OracleNotApproved` |
| `test_O2_OnlyOwnerSetsOracle` | 배포자만 오라클을 등록/해제, 그 외는 `NotOwner` |
| `test_G3_RejectsSecondPolicyForSameBooking` | 같은 NFT로 두 번째 가입은 `AlreadyInsured` |
| `test_G3_AllowsAgainAfterNoBidCancel` | 유찰 후에는 같은 NFT로 다시 가입 가능 |
| `test_J5_RejectsHighSSignature` | s 값을 뒤집은 서명은 `WrongOracle` |

## 4. 확인 방법 (병합 전 필수)

```bash
forge test                  # 기존 + 새 테스트 모두 통과하는지
./script/local-up.sh        # 로컬 시연: 구매자 가입 → 투자자 입찰 → 오라클 판정이 정상인지
```
e2e 스크립트가 있으면 함께 실행한다.

## 5. 동작 변화 요약 (시연에 미치는 영향)

- 시연 흐름은 같다. 시연용 오라클은 배포 때 자동으로 등록된다.
- 새로 거절되는 경우: 미승인 오라클로 가입, 같은 예약으로 두 번째 가입.
- 같은 예약 NFT로 다시 가입하는 시연은 유찰된 경우에만 가능하다.

## 6. 반영하지 않은 제안 (논의 필요)

- 입찰 200개 슬롯 점유 방지: 동일 금액 입찰의 선착순 규칙과 충돌해 설계 결정이 필요하다.
- 보장 상한(`minCoverage <= booking.amount`): 시연 카탈로그 금액과 맞는지 확인이 필요하다.
- `BookingNFT`의 ERC-721 완전 호환

## 7. 발표 연결

"구현의 한계와 개선 방향"(구현 결과 리뷰)에서 "요청자가 오라클을 지정할 수 있던 문제를 배포자 승인 방식으로 개선했다"고 말할 수 있다.
