import { useEffect, useRef, useState } from 'react'

const BUSINESS_TIME = 60

const foods = [
  { emoji: '🌶️', name: '떡볶이', cookingTime: 1, price: 4000 },
  { emoji: '🍙', name: '김밥', cookingTime: 1, price: 3500 },
  { emoji: '🍢', name: '어묵', cookingTime: 1, price: 1500 },
  { emoji: '🍤', name: '튀김', cookingTime: 1, price: 3000 },
]

type Food = (typeof foods)[number]
type OrderItem = {
  food: Food
  quantity: number
}
type PreparedFoods = Record<Food['name'], number>
type DayNumber = 1 | 2 | 3 | 4 | 5
type DaySetting = {
  day: DayNumber
  targetSales: number
  customerWaitingTime: number
  maxOrderCount: number
  maxMenuTypes: number
  mixedOrderChance: number
  threeMenuChance: number
}

const daySettings: DaySetting[] = [
  { day: 1, targetSales: 20000, customerWaitingTime: 15, maxOrderCount: 2, maxMenuTypes: 2, mixedOrderChance: 0.25, threeMenuChance: 0 },
  { day: 2, targetSales: 30000, customerWaitingTime: 14, maxOrderCount: 3, maxMenuTypes: 2, mixedOrderChance: 0.5, threeMenuChance: 0 },
  { day: 3, targetSales: 40000, customerWaitingTime: 12, maxOrderCount: 3, maxMenuTypes: 2, mixedOrderChance: 0.75, threeMenuChance: 0 },
  { day: 4, targetSales: 50000, customerWaitingTime: 10, maxOrderCount: 4, maxMenuTypes: 3, mixedOrderChance: 0.8, threeMenuChance: 0.35 },
  { day: 5, targetSales: 65000, customerWaitingTime: 9, maxOrderCount: 4, maxMenuTypes: 3, mixedOrderChance: 0.95, threeMenuChance: 0.55 },
]

function createEmptyPreparedFoods(): PreparedFoods {
  return {
    떡볶이: 0,
    김밥: 0,
    어묵: 0,
    튀김: 0,
  }
}

const customers = [
  { emoji: '👧🏻', label: '어린이 손님' },
  { emoji: '👦🏻', label: '어린이 손님' },
  { emoji: '👩🏻', label: '여성 손님' },
  { emoji: '👨🏻', label: '남성 손님' },
  { emoji: '👵🏻', label: '할머니 손님' },
  { emoji: '👴🏻', label: '할아버지 손님' },
]

function getRandomOrder(setting: DaySetting): OrderItem[] {
  const shuffledFoods = [...foods].sort(() => Math.random() - 0.5)
  const isMixedOrder = Math.random() < setting.mixedOrderChance
  const menuTypeCount = !isMixedOrder
    ? 1
    : setting.maxMenuTypes === 3 && Math.random() < setting.threeMenuChance
      ? 3
      : 2

  if (menuTypeCount === 1) {
    const maxQuantity = Math.min(2, setting.maxOrderCount)
    return [{
      food: shuffledFoods[0] ?? foods[0],
      quantity: Math.floor(Math.random() * maxQuantity) + 1,
    }]
  }

  let remainingCount = setting.maxOrderCount - menuTypeCount

  return shuffledFoods.slice(0, menuTypeCount).map((food) => {
    const addOne = remainingCount > 0 && Math.random() < 0.5
    if (addOne) remainingCount -= 1

    return { food, quantity: addOne ? 2 : 1 }
  })
}

function getComboBonusPercent(combo: number) {
  if (combo >= 8) return 30
  if (combo >= 5) return 20
  if (combo >= 3) return 10
  return 0
}

function addComboBonus(salePrice: number, bonusPercent: number) {
  const priceWithBonus = salePrice * (1 + bonusPercent / 100)
  return Math.round(priceWithBonus / 10) * 10
}

function getRandomCustomer(previousEmoji?: string) {
  const availableCustomers = previousEmoji
    ? customers.filter((customer) => customer.emoji !== previousEmoji)
    : customers
  const randomIndex = Math.floor(Math.random() * availableCustomers.length)
  return availableCustomers[randomIndex] ?? customers[0]
}

function App() {
  const [currentDay, setCurrentDay] = useState<DayNumber>(1)
  const currentDaySetting = daySettings[currentDay - 1] ?? daySettings[0]
  const [order, setOrder] = useState(() => getRandomOrder(daySettings[0]))
  const [customer, setCustomer] = useState(getRandomCustomer)
  const [money, setMoney] = useState(10000)
  const [cookingFood, setCookingFood] = useState<Food | null>(null)
  const [cookingProgress, setCookingProgress] = useState(0)
  const [preparedFoods, setPreparedFoods] = useState<PreparedFoods>(createEmptyPreparedFoods)
  const [isWaitingForCustomer, setIsWaitingForCustomer] = useState(false)
  const [feedbackMessage, setFeedbackMessage] = useState('')
  const [lastSalePrice, setLastSalePrice] = useState(0)
  const [customerTimeLeft, setCustomerTimeLeft] = useState(daySettings[0].customerWaitingTime)
  const [customerResult, setCustomerResult] = useState<'success' | 'failure' | 'timeout'>('success')
  const [businessTimeLeft, setBusinessTimeLeft] = useState(BUSINESS_TIME)
  const [isGameOver, setIsGameOver] = useState(false)
  const [totalSales, setTotalSales] = useState(0)
  const [successCount, setSuccessCount] = useState(0)
  const [failureCount, setFailureCount] = useState(0)
  const [combo, setCombo] = useState(0)
  const [bestCombo, setBestCombo] = useState(0)
  const [lastComboBonusPercent, setLastComboBonusPercent] = useState(0)
  const gameOverRef = useRef(false)
  const dayStartingMoneyRef = useRef(10000)

  gameOverRef.current = isGameOver

  const isCooking = cookingFood !== null && cookingProgress < 100
  const remainingTime = cookingFood
    ? Math.max(0, cookingFood.cookingTime * (1 - cookingProgress / 100))
    : 0
  const preparedItems = foods.filter((food) => preparedFoods[food.name] > 0)
  const hasPreparedFood = preparedItems.length > 0
  const hasReachedTarget = totalSales >= currentDaySetting.targetSales
  const isFinalSuccess = currentDay === 5 && hasReachedTarget

  useEffect(() => {
    if (!cookingFood || isGameOver) return

    const startedAt = Date.now()
    const duration = cookingFood.cookingTime * 1000

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt
      const nextProgress = Math.min(100, (elapsed / duration) * 100)

      setCookingProgress(nextProgress)

      if (nextProgress === 100) {
        window.clearInterval(timer)
        setPreparedFoods((currentFoods) => ({
          ...currentFoods,
          [cookingFood.name]: currentFoods[cookingFood.name] + 1,
        }))
        setCookingFood(null)
        setCookingProgress(0)
      }
    }, 50)

    return () => window.clearInterval(timer)
  }, [cookingFood, isGameOver])

  useEffect(() => {
    if (!isWaitingForCustomer || isGameOver) return

    const timer = window.setTimeout(() => {
      if (gameOverRef.current) return

      setOrder(getRandomOrder(currentDaySetting))
      setCustomer((currentCustomer) => getRandomCustomer(currentCustomer.emoji))
      setFeedbackMessage('')
      setIsWaitingForCustomer(false)
    }, 1300)

    return () => window.clearTimeout(timer)
  }, [isWaitingForCustomer, isGameOver, currentDay])

  useEffect(() => {
    if (isWaitingForCustomer || isGameOver) return

    const startedAt = Date.now()
    const waitingTime = currentDaySetting.customerWaitingTime * 1000

    setCustomerTimeLeft(currentDaySetting.customerWaitingTime)

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt
      const nextTimeLeft = Math.max(0, (waitingTime - elapsed) / 1000)

      setCustomerTimeLeft(nextTimeLeft)

      if (nextTimeLeft === 0) {
        window.clearInterval(timer)
        if (gameOverRef.current) return

        setCustomerResult('timeout')
        setFeedbackMessage('손님이 화가 나서 떠났어요!')
        setLastSalePrice(0)
        setLastComboBonusPercent(0)
        setFailureCount((currentCount) => currentCount + 1)
        setCombo(0)
        setCookingFood(null)
        setCookingProgress(0)
        setPreparedFoods(createEmptyPreparedFoods())
        setIsWaitingForCustomer(true)
      }
    }, 100)

    return () => window.clearInterval(timer)
  }, [isWaitingForCustomer, isGameOver, currentDay])

  useEffect(() => {
    if (isGameOver) return

    const startedAt = Date.now()
    const duration = BUSINESS_TIME * 1000

    setBusinessTimeLeft(BUSINESS_TIME)

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt
      const nextTimeLeft = Math.max(0, (duration - elapsed) / 1000)

      setBusinessTimeLeft(nextTimeLeft)

      if (nextTimeLeft === 0) {
        window.clearInterval(timer)
        gameOverRef.current = true
        setIsGameOver(true)
      }
    }, 100)

    return () => window.clearInterval(timer)
  }, [isGameOver])

  function startCooking(food: Food) {
    if (cookingFood || isWaitingForCustomer || isGameOver) return

    setFeedbackMessage('')
    setCookingProgress(0)
    setCookingFood(food)
  }

  function serveOrder() {
    if (!hasPreparedFood || isCooking || isWaitingForCustomer || isGameOver) return

    const isCorrectOrder = foods.every((food) => {
      const orderedQuantity = order.find((item) => item.food.name === food.name)?.quantity ?? 0
      return preparedFoods[food.name] === orderedQuantity
    })

    if (isCorrectOrder) {
      const baseSalePrice = order.reduce(
        (total, item) => total + item.food.price * item.quantity,
        0,
      )
      const nextCombo = combo + 1
      const bonusPercent = getComboBonusPercent(nextCombo)
      const finalSalePrice = addComboBonus(baseSalePrice, bonusPercent)

      setMoney((currentMoney) => currentMoney + finalSalePrice)
      setTotalSales((currentSales) => currentSales + finalSalePrice)
      setSuccessCount((currentCount) => currentCount + 1)
      setCombo(nextCombo)
      setBestCombo((currentBest) => Math.max(currentBest, nextCombo))
      setLastSalePrice(finalSalePrice)
      setLastComboBonusPercent(bonusPercent)
      setCustomerResult('success')
      setFeedbackMessage('판매 성공!')
    } else {
      setFailureCount((currentCount) => currentCount + 1)
      setCombo(0)
      setLastSalePrice(0)
      setLastComboBonusPercent(0)
      setCustomerResult('failure')
      setFeedbackMessage('주문과 준비한 음식이 달라 판매에 실패했어요!')
    }

    setIsWaitingForCustomer(true)
    setCookingFood(null)
    setCookingProgress(0)
    setPreparedFoods(createEmptyPreparedFoods())
  }

  function resetSelection() {
    if (isWaitingForCustomer || isGameOver) return

    setCookingFood(null)
    setCookingProgress(0)
    setPreparedFoods(createEmptyPreparedFoods())
    setFeedbackMessage('')
  }

  function startDay(day: DayNumber, startingMoney: number) {
    const setting = daySettings[day - 1] ?? daySettings[0]

    gameOverRef.current = false
    dayStartingMoneyRef.current = startingMoney
    setCurrentDay(day)
    setOrder(getRandomOrder(setting))
    setCustomer((currentCustomer) => getRandomCustomer(currentCustomer.emoji))
    setMoney(startingMoney)
    setCookingFood(null)
    setCookingProgress(0)
    setPreparedFoods(createEmptyPreparedFoods())
    setIsWaitingForCustomer(false)
    setFeedbackMessage('')
    setLastSalePrice(0)
    setLastComboBonusPercent(0)
    setCustomerTimeLeft(setting.customerWaitingTime)
    setCustomerResult('success')
    setBusinessTimeLeft(BUSINESS_TIME)
    setTotalSales(0)
    setSuccessCount(0)
    setFailureCount(0)
    setCombo(0)
    setBestCombo(0)
    setIsGameOver(false)
  }

  function handleResultAction() {
    if (isFinalSuccess) {
      startDay(1, 10000)
      return
    }

    if (hasReachedTarget && currentDay < 5) {
      startDay((currentDay + 1) as DayNumber, money)
      return
    }

    startDay(currentDay, dayStartingMoneyRef.current)
  }

  if (isGameOver) {
    return (
      <main className="game-shell">
        <section className={`game-result ${isFinalSuccess ? 'is-final-success' : ''}`} aria-labelledby="result-title">
          <span className="result-emoji" aria-hidden="true">
            {isFinalSuccess ? '🏆' : hasReachedTarget ? '🎉' : '😢'}
          </span>
          <p className="result-subtitle">Day {currentDay} · 오늘도 수고했어요!</p>
          <h1 id="result-title">{isFinalSuccess ? '최종 성공' : '영업 종료'}</h1>

          <div className="result-highlight">
            <span>{isFinalSuccess ? '모든 목표를 달성했어요!' : hasReachedTarget ? '🎉 목표 달성!' : '😢 목표 매출을 달성하지 못했어요.'}</span>
            <strong>
              {isFinalSuccess
                ? '우리동네 인기 분식집이 되었습니다!'
                : `${totalSales.toLocaleString('ko-KR')}원`}
            </strong>
          </div>

          <dl className="result-stats">
            <div>
              <dt>현재 Day</dt>
              <dd>Day {currentDay}</dd>
            </div>
            <div>
              <dt>목표 매출</dt>
              <dd>{currentDaySetting.targetSales.toLocaleString('ko-KR')}원</dd>
            </div>
            <div>
              <dt>실제 매출</dt>
              <dd>{totalSales.toLocaleString('ko-KR')}원</dd>
            </div>
            <div>
              <dt>성공 주문 수</dt>
              <dd>{successCount}건</dd>
            </div>
            <div>
              <dt>실패 주문 수</dt>
              <dd>{failureCount}건</dd>
            </div>
            <div>
              <dt>최고 콤보</dt>
              <dd>{bestCombo} COMBO</dd>
            </div>
          </dl>

          <button className="restart-button" type="button" onClick={handleResultAction}>
            {isFinalSuccess
              ? 'Day 1부터 다시 시작 🔄'
              : hasReachedTarget
                ? '다음 Day 영업하기 🔥'
                : '다시 도전하기 💪'}
          </button>
        </section>
      </main>
    )
  }

  return (
    <main className="game-shell">
      <section className="shop" aria-label="우리동네 분식집 게임 화면">
        <header className="shop-header">
          <div className="signboard">
            <span className="signboard-decoration" aria-hidden="true">🍥</span>
            <div>
              <p className="shop-subtitle">정겨운 골목 맛집</p>
              <h1>우리동네 분식집</h1>
            </div>
            <span className="signboard-decoration" aria-hidden="true">🍥</span>
          </div>

          <div className="status-bar">
            <div className="status-card day-card">
              <span className="status-icon" aria-hidden="true">📅</span>
              <div>
                <span className="status-label">현재 Day</span>
                <strong>Day {currentDay}</strong>
              </div>
            </div>
            <div className="status-card goal-card">
              <span className="status-icon" aria-hidden="true">🎯</span>
              <div>
                <span className="status-label">목표 매출</span>
                <strong>{currentDaySetting.targetSales.toLocaleString('ko-KR')}원</strong>
              </div>
            </div>
            <div className="status-card money-card">
              <span className="status-icon" aria-hidden="true">💰</span>
              <div>
                <span className="status-label">오늘 매출</span>
                <strong>{totalSales.toLocaleString('ko-KR')}원</strong>
              </div>
            </div>
            <div className={`status-card time-card ${businessTimeLeft <= 10 ? 'is-urgent' : ''}`}>
              <span className="status-icon" aria-hidden="true">⏰</span>
              <div>
                <span className="status-label">남은 영업시간</span>
                <strong>{Math.ceil(businessTimeLeft)}초</strong>
              </div>
            </div>
          </div>

          {combo >= 2 && (
            <div
              className={`combo-display ${combo >= 5 ? 'is-high-combo' : ''}`}
              key={combo}
              role="status"
              aria-live="polite"
            >
              🔥 {combo} COMBO!
            </div>
          )}
        </header>

        <section className="customer-area" aria-label="손님과 주문">
          <div className="awning" aria-hidden="true">
            <span /><span /><span /><span /><span /><span /><span />
          </div>
          {isWaitingForCustomer ? (
            <div className={`sale-success ${customerResult !== 'success' ? 'is-timeout' : ''}`} role="status">
              <span className="sale-success-emoji" aria-hidden="true">
                {customerResult === 'success' ? '🎉' : customerResult === 'timeout' ? '😠' : '🙅'}
              </span>
              <strong>{feedbackMessage}</strong>
              <span className="sale-amount">
                {customerResult === 'success'
                  ? `+${lastSalePrice.toLocaleString('ko-KR')}원`
                  : '판매금액 0원'}
              </span>
              {customerResult === 'success' && lastComboBonusPercent > 0 && (
                <span className="combo-bonus-message">
                  +{lastComboBonusPercent}% COMBO BONUS!
                </span>
              )}
              <p>새로운 손님이 오고 있어요...</p>
            </div>
          ) : (
            <div className="customer-scene customer-arrival">
              <div className="customer">
                <span className="customer-emoji" role="img" aria-label={customer.label}>{customer.emoji}</span>
                <span className="customer-label">손님</span>
              </div>

              <div
                className="order-bubble"
                aria-label={`손님의 주문: ${order
                  .map((item) => `${item.food.name} ${item.quantity}개`)
                  .join(', ')}`}
              >
                <span className="order-label">주문</span>
                <div className="order-list">
                  {order.map((item) => (
                    <p key={item.food.name}>
                      <span className="ordered-food-emoji" aria-hidden="true">{item.food.emoji}</span>
                      <strong>{item.food.name}</strong> {item.quantity}개
                    </p>
                  ))}
                </div>
                <span className="order-note">맛있게 부탁해요 ♪</span>
                <div className={`patience ${customerTimeLeft <= 3 ? 'is-urgent' : ''}`}>
                  <div className="patience-heading">
                    <span>손님 기다림</span>
                    <strong>{Math.ceil(customerTimeLeft)}초</strong>
                  </div>
                  <div
                    className="patience-track"
                    role="progressbar"
                    aria-label="손님 기다림 시간"
                    aria-valuemin={0}
                    aria-valuemax={currentDaySetting.customerWaitingTime}
                    aria-valuenow={Math.ceil(customerTimeLeft)}
                  >
                    <span
                      className="patience-fill"
                      style={{ width: `${(customerTimeLeft / currentDaySetting.customerWaitingTime) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
          <div className="counter" aria-hidden="true">
            <span>어서오세요!</span>
          </div>
        </section>

        <section className="menu-area" aria-labelledby="menu-title">
          <div className="menu-heading">
            <span aria-hidden="true">🥢</span>
            <h2 id="menu-title">음식을 골라주세요</h2>
            <span aria-hidden="true">🥢</span>
          </div>

          {feedbackMessage && !isWaitingForCustomer && (
            <div className="feedback-message" role="alert">
              🙅 {feedbackMessage}
            </div>
          )}

          <div className={`cooking-station ${hasPreparedFood ? 'is-complete' : ''}`} aria-live="polite">
            <div className="prepared-foods">
              <span className="prepared-label">현재 준비한 음식</span>
              {hasPreparedFood ? (
                <strong>
                  {preparedItems
                    .map((food) => `${food.name} ×${preparedFoods[food.name]}`)
                    .join(' / ')}
                </strong>
              ) : (
                <span className="prepared-empty">아직 준비한 음식이 없어요.</span>
              )}
            </div>

            {cookingFood && (
              <div className="active-cooking">
                <div className="cooking-status">
                  <span className="cooking-food-emoji" aria-hidden="true">{cookingFood.emoji}</span>
                  <div>
                    <strong>{cookingFood.name}</strong>
                    <span>조리 중 · {remainingTime.toFixed(1)}초 남음</span>
                  </div>
                  <span className="progress-number">{Math.round(cookingProgress)}%</span>
                </div>
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-label={`${cookingFood.name} 조리 진행률`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(cookingProgress)}
                >
                  <span className="progress-fill" style={{ width: `${cookingProgress}%` }} />
                </div>
              </div>
            )}

            <div className="station-actions">
              <button
                className="reset-button"
                type="button"
                onClick={resetSelection}
                disabled={!hasPreparedFood && !isCooking}
              >
                선택 초기화 ↺
              </button>
              <button
                className="serve-button"
                type="button"
                onClick={serveOrder}
                disabled={!hasPreparedFood || isCooking}
              >
                서빙하기 🙌
              </button>
            </div>
          </div>

          <div className="food-buttons">
            {foods.map((food) => (
              <button
                className="food-button"
                type="button"
                key={food.name}
                onClick={() => startCooking(food)}
                disabled={isCooking || isWaitingForCustomer}
              >
                <span className="food-emoji" aria-hidden="true">{food.emoji}</span>
                <span className="food-info">
                  <span className="food-name">{food.name}</span>
                  <span className="menu-price">{food.price.toLocaleString('ko-KR')}원</span>
                </span>
                <span className="cooking-time">{food.cookingTime}초</span>
              </button>
            ))}
          </div>
        </section>
      </section>
    </main>
  )
}

export default App
