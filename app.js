/**
 * 안티그래비티 스터디존 - 스터디카페 좌석 예약 시스템 Core Logic
 * 
 * - 6개 지점 데이터 관리 (강남, 신림, 서울대입구, 안암, 신촌, 보문역)
 * - Local Storage 기반 상태 유지
 * - 실시간 카운트다운 타이머
 * - 시간 연장, 중도 퇴실, 자리 이동 기능 구현
 * - 백그라운드 실시간 자리 예약 변동 시뮬레이션
 */

// --- 1. 초기 지점 데이터 설정 ---
const INITIAL_BRANCHES = [
  {
    id: "gangnam",
    name: "강남점",
    desc: "IT 직장인 및 취준생 중심, 대규모 오픈 스페이스형 지점",
    tags: ["초고속 기가 와이파이", "Focus 1인석", "오픈 카페존"],
    rows: 5,
    cols: 8,
    walkways: { cols: [3, 6] }, // 1-indexed
    seatTypes: {
      focus: [1, 2, 3, 4, 9, 10, 11, 12],
      laptop: [5, 6, 7, 8, 13, 14, 15, 16],
      room: [29, 30] // Room 1, Room 2
    }
  },
  {
    id: "sillim",
    name: "신림점",
    desc: "고시생 및 장기 이용자 중심, 독서실형 집중 구역 특화 지점",
    tags: ["독서실형 개인실", "백색 소음기", "24시 연중무휴"],
    rows: 4,
    cols: 8,
    walkways: { cols: [4] },
    seatTypes: {
      focus: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
      laptop: [21, 22, 23, 24],
      room: [27, 28]
    }
  },
  {
    id: "snu",
    name: "서울대입구점",
    desc: "대학생 중심, 노트북 전용 존 및 대형 스터디룸 특화 지점",
    tags: ["노트북 전용석", "대형 스터디룸", "무료 프린트존"],
    rows: 5,
    cols: 7,
    walkways: { rows: [3] },
    seatTypes: {
      focus: [1, 2, 3, 4, 5, 6, 7],
      laptop: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
      room: [26, 27, 28]
    }
  },
  {
    id: "anam",
    name: "안암점",
    desc: "대학생 중심, 개방형 라운지 및 아늑한 커뮤널석 위주 지점",
    tags: ["개방형 라운지", "커뮤널 라운딩석", "무료 프리미엄 티"],
    rows: 5,
    cols: 6,
    walkways: { cols: [3] },
    seatTypes: {
      focus: [1, 2, 3, 4, 7, 8, 9, 10],
      laptop: [13, 14, 15, 16, 19, 20],
      room: [23, 24]
    }
  },
  {
    id: "sinchon",
    name: "신촌점",
    desc: "대학생 및 연합 동아리 중심, 다인 스터디룸 및 협업 특화 지점",
    tags: ["대형 협업 스터디룸", "사물함 대여", "집중 케어존"],
    rows: 6,
    cols: 7,
    walkways: { cols: [4] },
    seatTypes: {
      focus: [1, 2, 3, 4, 7, 8, 9, 10, 13, 14, 15, 16],
      laptop: [19, 20, 21, 22, 25, 26, 27, 28],
      room: [31, 32, 33, 34]
    }
  },
  {
    id: "bomun",
    name: "보문역점",
    desc: "주거지 인근 밀접형, 조용하고 아늑한 식물 카페 컨셉 지점",
    tags: ["플랜테리어 테라스", "유기농 허브티", "친환경 원목 인테리어"],
    rows: 4,
    cols: 6,
    walkways: { rows: [2] },
    seatTypes: {
      focus: [1, 2, 3, 4, 5, 6],
      laptop: [13, 14, 15, 16, 17, 18],
      room: [11, 12]
    }
  }
];

// 요금제 기본값 설정 (2h, 4h, 6h, 12h 단위)
const PRICE_SCHEME = {
  open: { 2: 2000, 4: 4000, 6: 5500, 12: 10000 },
  focus: { 2: 2500, 4: 5000, 6: 6500, 12: 12000 },
  laptop: { 2: 2000, 4: 4000, 6: 5500, 12: 10000 },
  room: { 2: 8000, 4: 15000, 6: 22000, 12: 40000 }
};

// --- 2. 상태 변수 정의 ---
let branches = [];
let activeReservation = null; // { branchId, seatId, seatNumber, seatType, userName, userPhone, startTime, expireTime, price, totalDuration }
let selectedSeat = null; // { branchId, seatId }
let currentBranchId = null;
let seatChangeMode = false; // 자리 이동 모드 플래그
let selectedDuration = 4; // 기본 선택 시간: 4시간

// DOM Elements
const secDashboard = document.getElementById("sec-dashboard");
const secSeatSelection = document.getElementById("sec-seat-selection");
const secActiveTicket = document.getElementById("sec-active-ticket");

const activeTicketQuickbar = document.getElementById("active-ticket-quickbar");
const quickbarBranchSeat = document.getElementById("quickbar-branch-seat");
const quickbarTimer = document.getElementById("quickbar-timer");
const btnQuickView = document.getElementById("btn-quick-view");
const headerTicketStatus = document.getElementById("header-ticket-status");
const headerTicketTime = document.getElementById("header-ticket-time");
const logoBtn = document.getElementById("logo-btn");

const branchListContainer = document.getElementById("branch-list-container");
const floorPlanGrid = document.getElementById("floor-plan-grid");
const btnBackToDashboard = document.getElementById("btn-back-to-dashboard");

// Detail panel
const selectedBranchName = document.getElementById("selected-branch-name");
const selectedBranchDesc = document.getElementById("selected-branch-desc");
const statSelectedSeat = document.getElementById("stat-selected-seat");
const statSeatType = document.getElementById("stat-seat-type");
const statOccupancyRate = document.getElementById("stat-occupancy-rate");
const bookingActionPanel = document.getElementById("booking-action-panel");
const btnOpenCheckout = document.getElementById("btn-open-checkout");

// Checkout Modal
const checkoutModal = document.getElementById("checkout-modal");
const btnCloseCheckout = document.getElementById("btn-close-checkout");
const inputUserName = document.getElementById("input-user-name");
const inputUserPhone = document.getElementById("input-user-phone");
const durationSelectorGrid = document.getElementById("duration-selector-grid");
const summarySeatInfo = document.getElementById("summary-seat-info");
const summaryBasePrice = document.getElementById("summary-base-price");
const summaryTotalPrice = document.getElementById("summary-total-price");
const cardHolderName = document.getElementById("card-holder-name");
const btnConfirmPayment = document.getElementById("btn-confirm-payment");

// Active Ticket Panel
const ticketBranchName = document.getElementById("ticket-branch-name");
const ticketSeatName = document.getElementById("ticket-seat-name");
const ticketTimeCountdown = document.getElementById("ticket-time-countdown");
const ticketProgressPercent = document.getElementById("ticket-progress-percent");
const ticketUserName = document.getElementById("ticket-user-name");
const ticketUserPhone = document.getElementById("ticket-user-phone");
const ticketStartTime = document.getElementById("ticket-start-time");
const ticketExpireTime = document.getElementById("ticket-expire-time");
const btnTicketMove = document.getElementById("btn-ticket-move");
const btnTicketExtend = document.getElementById("btn-ticket-extend");
const btnTicketCheckout = document.getElementById("btn-ticket-checkout");

const toastContainer = document.getElementById("toast-container");

// --- 3. 초기화 함수 ---
function init() {
  // Local Storage에서 브랜치 데이터 복원 또는 초기화
  const savedBranches = localStorage.getItem("study_cafe_branches");
  if (savedBranches) {
    branches = JSON.parse(savedBranches);
  } else {
    branches = generateInitialMockData();
    localStorage.setItem("study_cafe_branches", JSON.stringify(branches));
  }

  // Local Storage에서 활성 예약 내역 확인
  const savedRes = localStorage.getItem("study_cafe_reservation");
  if (savedRes) {
    activeReservation = JSON.parse(savedRes);
    // 만료 시간 체크
    if (Date.now() > activeReservation.expireTime) {
      showToast("이용 시간이 만료되어 자동 퇴실 처리되었습니다.", "warning");
      releaseSeat(activeReservation.branchId, activeReservation.seatId);
      activeReservation = null;
      localStorage.removeItem("study_cafe_reservation");
    }
  }

  // UI 갱신 및 라우팅 설정
  updateNavigationUI();
  renderBranches();
  
  if (activeReservation) {
    showSection("active-ticket");
    renderActiveTicket();
  } else {
    showSection("dashboard");
  }

  // 이벤트 바인딩
  bindEvents();

  // 주기적 백그라운드 태스크
  setInterval(tickTimer, 1000); // 1초마다 타이머 카운트다운
  setInterval(simulateOccupancy, 25000); // 25초마다 가상의 좌석 현황 변동 시뮬레이션
}

// --- 4. 가상 데이터 생성기 ---
function generateInitialMockData() {
  return INITIAL_BRANCHES.map(b => {
    const seats = [];
    let seatCounter = 1;
    
    for (let r = 1; r <= b.rows; r++) {
      for (let c = 1; c <= b.cols; c++) {
        // 통로 유무 판단
        const isWalkway = (b.walkways.cols && b.walkways.cols.includes(c)) || 
                           (b.walkways.rows && b.walkways.rows.includes(r));
        
        if (isWalkway) {
          seats.push({
            id: `walkway-${r}-${c}`,
            isWalkway: true
          });
        } else {
          const currentSeatNum = seatCounter++;
          // 타입 지정
          let type = "open";
          if (b.seatTypes.focus && b.seatTypes.focus.includes(currentSeatNum)) {
            type = "focus";
          } else if (b.seatTypes.laptop && b.seatTypes.laptop.includes(currentSeatNum)) {
            type = "laptop";
          } else if (b.seatTypes.room && b.seatTypes.room.includes(currentSeatNum)) {
            type = "room";
          }
          
          // 초기 상태 가상 셋팅 (사용중 확률 약 45%, 고장 점검 확률 약 3%)
          const rand = Math.random();
          let status = "available";
          if (rand < 0.45) {
            status = "occupied";
          } else if (rand < 0.48) {
            status = "maintenance";
          }
          
          seats.push({
            id: `seat-${b.id}-${currentSeatNum}`,
            number: currentSeatNum,
            type: type,
            status: status,
            isWalkway: false
          });
        }
      }
    }
    
    return {
      ...b,
      seats: seats
    };
  });
}

// --- 5. UI 섹션 조작 (SPA 라우터) ---
function showSection(sectionId) {
  document.querySelectorAll(".section").forEach(sec => sec.classList.remove("active"));
  
  if (sectionId === "dashboard") {
    secDashboard.classList.add("active");
    renderBranches();
  } else if (sectionId === "seat-selection") {
    secSeatSelection.classList.add("active");
    if (currentBranchId) renderSeatMap(currentBranchId);
  } else if (sectionId === "active-ticket") {
    secActiveTicket.classList.add("active");
    renderActiveTicket();
  }
  
  updateNavigationUI();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// 상단 헤더 및 대시보드 퀵바 노출 여부 관리
function updateNavigationUI() {
  if (activeReservation) {
    // 잔여 시간 계산
    const remainMs = activeReservation.expireTime - Date.now();
    if (remainMs > 0) {
      const timeStr = formatTime(remainMs);
      
      activeTicketQuickbar.classList.add("show");
      quickbarBranchSeat.textContent = `${getBranchName(activeReservation.branchId)} - ${getSeatNameText(activeReservation.seatType, activeReservation.seatNumber)}`;
      quickbarTimer.textContent = timeStr;
      
      headerTicketStatus.style.display = "flex";
      headerTicketTime.textContent = timeStr;
      return;
    }
  }
  
  activeTicketQuickbar.classList.remove("show");
  headerTicketStatus.style.display = "none";
}

// --- 6. 대시보드 렌더링 ---
function renderBranches() {
  branchListContainer.innerHTML = "";
  
  branches.forEach(b => {
    const totalSeats = b.seats.filter(s => !s.isWalkway).length;
    const occupiedSeats = b.seats.filter(s => !s.isWalkway && s.status === "occupied").length;
    const availableSeats = totalSeats - occupiedSeats - b.seats.filter(s => !s.isWalkway && s.status === "maintenance").length;
    const usagePercent = Math.round((occupiedSeats / totalSeats) * 100);
    
    const tagsHtml = b.tags.map(t => `<span class="feature-badge">${t}</span>`).join("");
    
    const card = document.createElement("div");
    card.className = "glass-panel branch-card";
    card.innerHTML = `
      <div class="branch-header">
        <div class="branch-name">${b.name}</div>
        <span class="branch-tag">총 ${totalSeats}석</span>
      </div>
      <div class="branch-occupancy">
        <div class="occupancy-info">
          <span>좌석 점유율</span>
          <span>${usagePercent}% (${occupiedSeats}/${totalSeats}석)</span>
        </div>
        <div class="progress-bar-bg">
          <div class="progress-bar-fill" style="width: ${usagePercent}%"></div>
        </div>
      </div>
      <div class="branch-features">
        ${tagsHtml}
      </div>
    `;
    
    card.addEventListener("click", () => {
      currentBranchId = b.id;
      showSection("seat-selection");
    });
    
    branchListContainer.appendChild(card);
  });
}

// --- 7. 좌석 배치도 렌더링 ---
function renderSeatMap(branchId) {
  const branch = branches.find(b => b.id === branchId);
  if (!branch) return;
  
  selectedBranchName.textContent = branch.name;
  selectedBranchDesc.textContent = branch.desc;
  
  // 통계 계산
  const realSeats = branch.seats.filter(s => !s.isWalkway);
  const total = realSeats.length;
  const occupied = realSeats.filter(s => s.status === "occupied").length;
  const maintenance = realSeats.filter(s => s.status === "maintenance").length;
  const available = total - occupied - maintenance;
  
  statOccupancyRate.textContent = `${Math.round((occupied / total) * 100)}% (${occupied}/${total}석)`;
  
  // 좌석 배치 그리드 크기 설정
  floorPlanGrid.style.gridTemplateColumns = `repeat(${branch.cols}, 1fr)`;
  floorPlanGrid.innerHTML = "";
  
  // 좌석 이동 모드인지 체크
  if (seatChangeMode) {
    selectedBranchName.textContent = `${branch.name} (좌석 이동 모드)`;
    selectedBranchDesc.textContent = "변경하실 빈 좌석을 선택한 후 이동 확정을 눌러주세요.";
  }
  
  branch.seats.forEach(s => {
    const block = document.createElement("div");
    
    if (s.isWalkway) {
      block.className = "floor-block-walkway";
    } else {
      block.className = `seat ${s.status}`;
      
      // 내 좌석 표시 (이용 중인 경우)
      if (activeReservation && activeReservation.branchId === branchId && activeReservation.seatId === s.id) {
        block.classList.add("occupied");
        block.style.border = "2px solid var(--primary)";
        block.innerHTML = `<div>${s.number}</div><span style="color: var(--primary)">MY</span>`;
      } else {
        const typeLabel = s.type === "room" ? "ROOM" : s.type.toUpperCase();
        block.innerHTML = `<div>${s.number}</div><span>${typeLabel}</span>`;
      }
      
      // 선택된 상태 복원
      if (selectedSeat && selectedSeat.branchId === branchId && selectedSeat.seatId === s.id) {
        block.classList.remove("available");
        block.classList.add("selected");
      }
      
      // 클릭 이벤트 리스너
      block.addEventListener("click", () => {
        if (s.status === "occupied") {
          if (activeReservation && activeReservation.branchId === branchId && activeReservation.seatId === s.id) {
            showToast("현재 본인이 이용하고 있는 좌석입니다.", "info");
          } else {
            showToast("이미 다른 이용자가 예약한 좌석입니다.", "warning");
          }
          return;
        }
        if (s.status === "maintenance") {
          showToast("현재 기기 점검 및 청소 중인 좌석입니다.", "warning");
          return;
        }
        
        // 이전 선택 해제
        const prevSelected = floorPlanGrid.querySelector(".seat.selected");
        if (prevSelected) {
          prevSelected.classList.remove("selected");
          // 원래 상태 클래스 다시 부여
          const prevSeatId = prevSelected.getAttribute("data-id");
          const prevSeatData = branch.seats.find(ps => ps.id === prevSeatId);
          if (prevSeatData) {
            prevSelected.classList.add(prevSeatData.status);
          }
        }
        
        if (selectedSeat && selectedSeat.seatId === s.id) {
          // 토글 해제
          selectedSeat = null;
          block.classList.remove("selected");
          block.classList.add("available");
          updateDetailPanel(null);
        } else {
          // 새로 선택
          selectedSeat = { branchId, seatId: s.id, number: s.number, type: s.type };
          block.classList.remove("available");
          block.classList.add("selected");
          updateDetailPanel(selectedSeat);
        }
      });
      
      block.setAttribute("data-id", s.id);
    }
    
    floorPlanGrid.appendChild(block);
  });
  
  // 우측 상세 정보 패널 업데이트
  updateDetailPanel(selectedSeat);
}

// 우측 상세 정보 사이드바 갱신
function updateDetailPanel(seat) {
  if (!seat) {
    statSelectedSeat.textContent = "없음";
    statSelectedSeat.style.color = "var(--text-muted)";
    statSeatType.textContent = "-";
    bookingActionPanel.style.display = "none";
  } else {
    statSelectedSeat.textContent = `${seat.number}번 좌석`;
    statSelectedSeat.style.color = "var(--status-selected)";
    
    let typeKorean = "일반 오픈형 좌석";
    if (seat.type === "focus") typeKorean = "몰입형 1인 전용석";
    if (seat.type === "laptop") typeKorean = "노트북 타이핑 가능석";
    if (seat.type === "room") typeKorean = "그룹 스터디룸 (시간당 과금)";
    statSeatType.textContent = typeKorean;
    
    // 버튼 텍스트 변경 (이동 모드 / 일반 예약 모드)
    const btnBookText = bookingActionPanel.querySelector(".btn-book-now");
    if (seatChangeMode) {
      btnBookText.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i> 선택한 자리로 이동 확정`;
    } else {
      btnBookText.innerHTML = `<i class="fa-solid fa-calendar-check"></i> 좌석 선택 완료`;
    }
    bookingActionPanel.style.display = "block";
  }
}

// --- 8. 결제 및 체크아웃 모달 관리 ---
function openCheckoutModal() {
  if (!selectedSeat) return;
  
  // 이용요금 선택 옵션 셋팅 (일반석 vs 스터디룸)
  const isRoom = selectedSeat.type === "room";
  durationSelectorGrid.innerHTML = "";
  
  const durations = [2, 4, 6, 12];
  durations.forEach(hours => {
    const price = PRICE_SCHEME[selectedSeat.type][hours];
    const option = document.createElement("div");
    option.className = `duration-option ${hours === selectedDuration ? 'active' : ''}`;
    option.innerHTML = `
      <div style="font-size: 1rem; font-weight: bold;">${hours}시간</div>
      <div class="duration-price">${price.toLocaleString()}원</div>
    `;
    
    option.addEventListener("click", () => {
      document.querySelectorAll(".duration-option").forEach(opt => opt.classList.remove("active"));
      option.classList.add("active");
      selectedDuration = hours;
      updateCheckoutPrice();
    });
    
    durationSelectorGrid.appendChild(option);
  });

  // 요금제 기본값 설정
  updateCheckoutPrice();

  // 기존 개인정보 입력 기록 로드
  const savedName = localStorage.getItem("guest_user_name") || "";
  const savedPhone = localStorage.getItem("guest_user_phone") || "";
  inputUserName.value = savedName;
  inputUserPhone.value = savedPhone;
  cardHolderName.textContent = savedName ? savedName.toUpperCase() : "GUEST";
  
  // 모달 켜기
  checkoutModal.classList.add("active");
}

function updateCheckoutPrice() {
  if (!selectedSeat) return;
  const branchName = getBranchName(selectedSeat.branchId);
  const seatName = getSeatNameText(selectedSeat.type, selectedSeat.number);
  const price = PRICE_SCHEME[selectedSeat.type][selectedDuration];
  
  summarySeatInfo.textContent = `${branchName} - ${seatName}`;
  summaryBasePrice.textContent = `${price.toLocaleString()} 원`;
  summaryTotalPrice.textContent = `${price.toLocaleString()} 원`;
}

function closeCheckoutModal() {
  checkoutModal.classList.remove("active");
}

// 결제 최종 완료 핸들러
function processPayment() {
  const name = inputUserName.value.trim();
  const phone = inputUserPhone.value.trim();
  
  if (!name) {
    showToast("성함을 입력해주세요.", "warning");
    inputUserName.focus();
    return;
  }
  if (!phone || phone.length < 10) {
    showToast("유효한 연락처를 입력해주세요.", "warning");
    inputUserPhone.focus();
    return;
  }
  
  // 로컬 정보 저장
  localStorage.setItem("guest_user_name", name);
  localStorage.setItem("guest_user_phone", phone);
  
  // 1인 1예약 제한 체크
  if (activeReservation) {
    showToast("이미 이용 중인 이용권이 있습니다. 퇴실 후 신규 예약이 가능합니다.", "warning");
    closeCheckoutModal();
    return;
  }
  
  const price = PRICE_SCHEME[selectedSeat.type][selectedDuration];
  const startTime = Date.now();
  const expireTime = startTime + (selectedDuration * 60 * 60 * 1000); // 밀리초 변환

  // 예약 객체 정의
  activeReservation = {
    branchId: selectedSeat.branchId,
    seatId: selectedSeat.seatId,
    seatNumber: selectedSeat.number,
    seatType: selectedSeat.type,
    userName: name,
    userPhone: phone,
    startTime: startTime,
    expireTime: expireTime,
    price: price,
    totalDuration: selectedDuration
  };

  // Local Storage 저장
  localStorage.setItem("study_cafe_reservation", JSON.stringify(activeReservation));

  // 해당 좌석 사용 중(occupied)으로 업데이트
  updateSeatStatus(selectedSeat.branchId, selectedSeat.seatId, "occupied");

  // 상태값 정리
  selectedSeat = null;
  closeCheckoutModal();
  
  showToast("예약 및 결제가 완료되었습니다. 이용이 시작됩니다!", "success");
  showSection("active-ticket");
}

// --- 9. 활성 티켓 정보 렌더링 ---
function renderActiveTicket() {
  if (!activeReservation) {
    showSection("dashboard");
    return;
  }
  
  ticketBranchName.textContent = getBranchName(activeReservation.branchId);
  ticketSeatName.textContent = getSeatNameText(activeReservation.seatType, activeReservation.seatNumber);
  
  ticketUserName.textContent = activeReservation.userName;
  ticketUserPhone.textContent = activeReservation.userPhone;
  
  const startD = new Date(activeReservation.startTime);
  const expireD = new Date(activeReservation.expireTime);
  
  ticketStartTime.textContent = formatClockTime(startD);
  ticketExpireTime.textContent = formatClockTime(expireD);
  
  tickTimer();
}

// 실시간 카운트다운 타이밍 업데이트
function tickTimer() {
  if (!activeReservation) return;
  
  const now = Date.now();
  const remainMs = activeReservation.expireTime - now;
  
  if (remainMs <= 0) {
    // 만료 처리
    showToast("이용권 시간이 만료되어 퇴실 처리되었습니다.", "warning");
    releaseSeat(activeReservation.branchId, activeReservation.seatId);
    activeReservation = null;
    localStorage.removeItem("study_cafe_reservation");
    
    // UI 전환
    updateNavigationUI();
    showSection("dashboard");
    return;
  }
  
  // 시간 가시화
  const timeStr = formatTime(remainMs);
  ticketTimeCountdown.textContent = timeStr;
  
  // 퍼센테이지 바 및 인디케이터
  const totalMs = activeReservation.expireTime - activeReservation.startTime;
  const percent = Math.max(0, Math.min(100, Math.round((remainMs / totalMs) * 100)));
  ticketProgressPercent.textContent = `${percent}% 남음`;
  
  // 원형 게이지 연계 (CSS 변수 활용 등 가능하나 텍스트 처리로 고급감 유지)
  const timerBox = document.querySelector(".timer-box");
  if (percent <= 10) {
    timerBox.style.borderColor = "var(--status-selected)"; // 10% 이하 시 분홍색 경고
  } else {
    timerBox.style.borderColor = "var(--primary)";
  }

  // 상단 바 시간 동기화
  updateNavigationUI();
}

// --- 10. 좌석 연장, 변경, 퇴실 기능 ---

// 중도 퇴실
function checkoutTicket() {
  if (!activeReservation) return;
  
  if (confirm("정말로 중도 퇴실하시겠습니까? 퇴실 시 즉시 자리가 반납되며 환불되지 않습니다.")) {
    releaseSeat(activeReservation.branchId, activeReservation.seatId);
    
    showToast("정상적으로 퇴실 및 좌석 반납이 완료되었습니다.", "info");
    activeReservation = null;
    localStorage.removeItem("study_cafe_reservation");
    
    showSection("dashboard");
  }
}

// 좌석 변경 (자리 이동) 시작
function startSeatChange() {
  if (!activeReservation) return;
  
  seatChangeMode = true;
  selectedSeat = null;
  currentBranchId = activeReservation.branchId; // 현재 이용 중인 동일 지점만 선택 허용
  showSection("seat-selection");
  showToast("이동을 원하시는 빈 자리를 선택하고 확정을 눌러주세요.", "info");
}

// 좌석 변경 확정 완료
function confirmSeatChange() {
  if (!selectedSeat || !activeReservation) return;
  
  const oldSeatId = activeReservation.seatId;
  const newSeatId = selectedSeat.seatId;
  const branchId = activeReservation.branchId;
  
  // 기존 좌석 비우기
  updateSeatStatus(branchId, oldSeatId, "available");
  // 새 좌석 점유하기
  updateSeatStatus(branchId, newSeatId, "occupied");
  
  // 예약 정보 갱신
  activeReservation.seatId = newSeatId;
  activeReservation.seatNumber = selectedSeat.number;
  activeReservation.seatType = selectedSeat.type;
  
  localStorage.setItem("study_cafe_reservation", JSON.stringify(activeReservation));
  
  // 상태 초기화
  seatChangeMode = false;
  selectedSeat = null;
  
  showToast(`${activeReservation.seatNumber}번 좌석으로 이동 완료되었습니다.`, "success");
  showSection("active-ticket");
}

// 이용 연장
function extendDuration() {
  if (!activeReservation) return;
  
  // 연장 시간 간편 2시간 추가로 제공 (혹은 추가 모달 확장 가능)
  // 여기서는 PRD 스펙의 심플하고 깔끔한 경험을 위해, 2시간 추가용 가상 결제 의사를 확인 후 바로 승인합니다.
  const extendHours = 2;
  const price = PRICE_SCHEME[activeReservation.seatType][extendHours];
  
  if (confirm(`${extendHours}시간을 추가로 연장하시겠습니까? (이용 요금: ${price.toLocaleString()}원)`)) {
    activeReservation.expireTime += (extendHours * 60 * 60 * 1000);
    activeReservation.price += price;
    activeReservation.totalDuration += extendHours;
    
    localStorage.setItem("study_cafe_reservation", JSON.stringify(activeReservation));
    showToast(`이용 시간이 ${extendHours}시간 연장되었습니다.`, "success");
    renderActiveTicket();
  }
}

// --- 11. 백그라운드 좌석 점유율 무작위 시뮬레이터 ---
function simulateOccupancy() {
  // 사용자가 자리 변경 모드 중이거나 예약 결제창을 켜놨을 때는 화면 방해 방지를 위해 레이아웃 변경만 적용하고 토스트는 안 띄움
  const randBranchIndex = Math.floor(Math.random() * branches.length);
  const branch = branches[randBranchIndex];
  
  const realSeats = branch.seats.filter(s => !s.isWalkway);
  const randSeatIndex = Math.floor(Math.random() * realSeats.length);
  const seat = realSeats[randSeatIndex];
  
  // 현재 사용자가 사용하고 있는 좌석이나 선택 중인 좌석은 건드리지 않음
  if (activeReservation && activeReservation.branchId === branch.id && activeReservation.seatId === seat.id) return;
  if (selectedSeat && selectedSeat.branchId === branch.id && selectedSeat.seatId === seat.id) return;
  
  // 상태 뒤집기 (available -> occupied, occupied -> available)
  if (seat.status === "available" && Math.random() < 0.6) {
    seat.status = "occupied";
  } else if (seat.status === "occupied" && Math.random() < 0.7) {
    seat.status = "available";
  }
  
  // 로컬 저장소 갱신
  localStorage.setItem("study_cafe_branches", JSON.stringify(branches));
  
  // 현재 보고 있는 화면이 영향받는 지점이면 즉시 재렌더링
  if (secDashboard.classList.contains("active")) {
    renderBranches();
  } else if (secSeatSelection.classList.contains("active") && currentBranchId === branch.id) {
    renderSeatMap(branch.id);
  }
}

// --- 12. 헬퍼 유틸리티 함수들 ---

function getBranchName(branchId) {
  const b = branches.find(item => item.id === branchId);
  return b ? b.name : branchId;
}

function getSeatNameText(type, number) {
  let typeLabel = "오픈석";
  if (type === "focus") typeLabel = "몰입석";
  if (type === "laptop") typeLabel = "노트북석";
  if (type === "room") return `스터디룸 R${number - 28 || number}`; // 방 번호 표시
  return `${number}번 ${typeLabel}`;
}

// 지정 좌석 상태 업데이트 유틸
function updateSeatStatus(branchId, seatId, newStatus) {
  const branch = branches.find(b => b.id === branchId);
  if (branch) {
    const seat = branch.seats.find(s => s.id === seatId);
    if (seat) {
      seat.status = newStatus;
      localStorage.setItem("study_cafe_branches", JSON.stringify(branches));
    }
  }
}

// 좌석 강제 반납 유틸
function releaseSeat(branchId, seatId) {
  updateSeatStatus(branchId, seatId, "available");
}

// 밀리초 -> HH:MM:SS 포맷팅
function formatTime(ms) {
  const totalSecs = Math.floor(ms / 1000);
  const hours = Math.floor(totalSecs / 3600);
  const minutes = Math.floor((totalSecs % 3600) / 60);
  const seconds = totalSecs % 60;
  
  const pad = (num) => String(num).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

// 시각 표시 유틸
function formatClockTime(date) {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

// Toast Alert 구현
function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  
  let icon = '<i class="fa-solid fa-circle-info" style="color: var(--secondary);"></i>';
  if (type === "success") icon = '<i class="fa-solid fa-circle-check" style="color: var(--status-available);"></i>';
  if (type === "warning") icon = '<i class="fa-solid fa-triangle-exclamation" style="color: var(--status-occupied);"></i>';
  
  toast.innerHTML = `
    ${icon}
    <div style="font-size: 0.9rem; font-weight: 500;">${message}</div>
  `;
  
  toastContainer.appendChild(toast);
  
  // 3초 후 삭제
  setTimeout(() => {
    toast.classList.add("hide");
    toast.addEventListener("animationend", () => {
      toast.remove();
    });
  }, 3000);
}

// --- 13. 이벤트 설정 ---
function bindEvents() {
  // 로고 클릭 시 홈(대시보드)으로
  logoBtn.addEventListener("click", () => {
    // 만약 자리 변경 모드 상태였다면 해제
    if (seatChangeMode) {
      seatChangeMode = false;
      selectedSeat = null;
      showToast("자리 이동이 취소되었습니다.", "info");
    }
    showSection("dashboard");
  });
  
  // 지점 상세에서 목록으로 가기
  btnBackToDashboard.addEventListener("click", () => {
    if (seatChangeMode) {
      seatChangeMode = false;
      selectedSeat = null;
      showToast("자리 이동이 취소되었습니다.", "info");
      showSection("active-ticket");
    } else {
      showSection("dashboard");
    }
  });

  // 예약하기 모달 열기 버튼
  btnOpenCheckout.addEventListener("click", () => {
    if (seatChangeMode) {
      // 자리 이동 확정 모드일 때
      confirmSeatChange();
    } else {
      // 일반 예약일 때
      openCheckoutModal();
    }
  });

  // 결제창 모달 닫기
  btnCloseCheckout.addEventListener("click", closeCheckoutModal);
  
  // 외부 클릭 시 모달 닫기
  window.addEventListener("click", (e) => {
    if (e.target === checkoutModal) {
      closeCheckoutModal();
    }
  });

  // 성함 입력에 따른 결제 카드 서명 업데이트
  inputUserName.addEventListener("input", (e) => {
    const text = e.target.value.trim();
    cardHolderName.textContent = text ? text.toUpperCase() : "GUEST";
  });

  // 전화번호 입력 자동 하이픈 (-) 포맷팅
  inputUserPhone.addEventListener("input", (e) => {
    let val = e.target.value.replace(/[^0-9]/g, "");
    if (val.length > 3 && val.length <= 7) {
      val = val.substring(0, 3) + "-" + val.substring(3);
    } else if (val.length > 7) {
      val = val.substring(0, 3) + "-" + val.substring(3, 7) + "-" + val.substring(7, 11);
    }
    e.target.value = val;
  });

  // 결제 및 최종 예약 제출
  btnConfirmPayment.addEventListener("click", processPayment);

  // 티켓 퀵 뷰 / 헤더 티켓 클릭 시
  btnQuickView.addEventListener("click", () => showSection("active-ticket"));
  headerTicketStatus.addEventListener("click", () => showSection("active-ticket"));

  // 티켓 내부 액션 핸들러들
  btnTicketCheckout.addEventListener("click", checkoutTicket);
  btnTicketMove.addEventListener("click", startSeatChange);
  btnTicketExtend.addEventListener("click", extendDuration);
}

// 브라우저 로딩 완료 후 엔트리 포인트 실행
window.addEventListener("DOMContentLoaded", init);
