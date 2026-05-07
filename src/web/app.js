/**
 * 步骤导航状态管理器
 */
class StepNavigationState {
  constructor() {
    this.steps = [];
    this.currentIndex = 0;
  }

  init(steps) {
    this.steps = steps;
    const currentStepIndex = steps.findIndex(s => s.status === 'current');
    this.currentIndex = currentStepIndex >= 0 ? currentStepIndex : 0;
  }

  getCurrentStep() {
    return this.steps[this.currentIndex] || null;
  }

  getAllSteps() {
    return this.steps;
  }

  goPrev() {
    if (this.currentIndex > 0) {
      this.currentIndex--;
      return this.getCurrentStep();
    }
    return null;
  }

  goNext() {
    const nextIndex = this.steps.findIndex(
      (s, i) => i > this.currentIndex && s.status === 'pending'
    );

    if (nextIndex >= 0) {
      this.currentIndex = nextIndex;
      return this.getCurrentStep();
    }
    return null;
  }

  canGoPrev() {
    return this.currentIndex > 0;
  }

  canGoNext() {
    return this.steps.some(
      (s, i) => i > this.currentIndex && s.status === 'pending'
    );
  }

  getCurrentIndex() {
    return this.currentIndex;
  }
}

/**
 * 步骤导航器组件
 */
class StepNavigator {
  constructor(steps, currentStep) {
    this.allSteps = steps;
    this.currentStepId = currentStep.step_id;
    this.init(steps, currentStep);
  }

  init(steps, currentStep) {
    this.allSteps = steps;
    this.currentStepId = currentStep.step_id;
    this.render();
    this.updateNavButtons();
  }

  render() {
    const listEl = document.getElementById('allStepsList');
    if (!listEl) return;

    listEl.innerHTML = '';

    const statusText = {
      'pending': '待做',
      'current': '进行中',
      'done': '已完成',
      'skipped': '已跳过'
    };

    this.allSteps.forEach((step) => {
      const item = document.createElement('div');
      item.className = `step-item ${step.status}`;
      item.dataset.stepId = String(step.step_id);

      item.innerHTML = `
        <div class="step-number">${step.step_id}</div>
        <div class="step-item-info">
          <div class="step-item-title">${step.destination}</div>
          <div class="step-item-status">${statusText[step.status] || step.status} · ${step.floor}</div>
        </div>
      `;

      const isClickable = step.status === 'done' || step.status === 'skipped';
      if (isClickable) {
        item.style.cursor = 'pointer';
        item.addEventListener('click', () => this.reviewStep(step));
      }

      listEl.appendChild(item);
    });
  }

  reviewStep(step) {
    alert(`步骤 ${step.step_id}：${step.destination}\n状态：已完成\n时间：${step.completed_time || '未知'}`);
  }

  prev() {
    const currentIndex = this.findStepIndex(this.currentStepId);
    if (currentIndex <= 0) return null;

    const prevStep = this.allSteps[currentIndex - 1];
    this.navigateTo(prevStep, 'prev');
    return prevStep;
  }

  next() {
    const currentIndex = this.findStepIndex(this.currentStepId);
    if (currentIndex >= this.allSteps.length - 1) return null;

    const nextPending = this.allSteps.find(s => s.status === 'pending');
    if (!nextPending) return null;

    this.navigateTo(nextPending, 'next');
    return nextPending;
  }

  navigateTo(step, direction) {
    this.currentStepId = step.step_id;
    this.updateNavButtons();
  }

  updateNavButtons() {
    const prevBtn = document.getElementById('prevStepBtn');
    const nextBtn = document.getElementById('nextStepBtn');

    const currentIndex = this.findStepIndex(this.currentStepId);
    const canPrev = currentIndex > 0;
    const canNext = this.allSteps.some(s => s.status === 'pending');

    if (prevBtn) prevBtn.disabled = !canPrev;
    if (nextBtn) nextBtn.disabled = !canNext;
  }

  findStepIndex(stepId) {
    return this.allSteps.findIndex(s => s.step_id === stepId);
  }
}

/**
 * 门诊患者就诊指引 - Web 前端主逻辑
 * Task 11: 实现等候时间倒计时显示 - MM:SS 格式每秒刷新，归零自动刷新
 */

class PatientGuideApp {
  constructor() {
    this.currentPatientId = null;
    this.currentGuide = null;
    this.countdownInterval = null;
    this.refreshInterval = null;
    this.remainingSeconds = 0;
    this.stepNavigator = null;
    this.stepNavState = new StepNavigationState();

    this.initEventListeners();
    this.checkUrlParams();
    this.startRefreshInterval();
  }

  /**
   * 初始化事件监听
   */
  initEventListeners() {
    // 搜索按钮
    const searchBtn = document.getElementById('searchBtn');
    if (searchBtn) {
      searchBtn.addEventListener('click', () => this.searchPatient());
    }

    // 输入框回车
    const input = document.getElementById('patientIdInput');
    if (input) {
      input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          this.searchPatient();
        }
      });
    }

    // 刷新按钮
    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => this.refreshData());
    }

    // 上一步按钮
    const prevBtn = document.getElementById('prevStepBtn');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => this.navigateStep('prev'));
    }

    // 下一步按钮
    const nextBtn = document.getElementById('nextStepBtn');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => this.navigateStep('next'));
    }
  }

  /**
   * 检查 URL 参数
   */
  checkUrlParams() {
    const urlParams = new URLSearchParams(window.location.search);
    const patientId = urlParams.get('patient_id');

    if (patientId) {
      const input = document.getElementById('patientIdInput');
      if (input) {
        input.value = patientId;
      }
      this.loadPatientGuide(patientId);
    }
  }

  /**
   * 启动自动刷新（每30秒）
   */
  startRefreshInterval() {
    this.refreshInterval = window.setInterval(() => {
      if (this.currentPatientId) {
        this.refreshData();
      }
    }, 30000);
  }

  /**
   * 搜索患者
   */
  searchPatient() {
    const input = document.getElementById('patientIdInput');
    const patientId = input?.value.trim();

    if (!patientId) {
      this.showError('请输入挂号ID');
      return;
    }

    this.loadPatientGuide(patientId);
  }

  /**
   * 加载患者指引
   */
  async loadPatientGuide(patientId) {
    this.showLoading();
    this.hideError();

    try {
      const response = await fetch(`/api/guide/${patientId}`);

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('未找到该患者信息，请确认挂号ID是否正确');
        } else if (response.status === 400) {
          throw new Error('无效的患者ID格式');
        } else {
          throw new Error('服务器错误，请稍后重试');
        }
      }

      const result = await response.json();

      if (result.success && result.data) {
        this.currentPatientId = patientId;
        this.currentGuide = result.data;
        this.renderGuideCard(result.data);
        this.hideLoading();
      } else {
        throw new Error(result.error || '获取指引失败');
      }
    } catch (error) {
      this.hideLoading();
      this.showError(error instanceof Error ? error.message : '网络错误，请稍后重试');
    }
  }

  /**
   * 刷新数据
   */
  async refreshData() {
    if (!this.currentPatientId) return;

    try {
      const response = await fetch(`/api/guide/${this.currentPatientId}`);
      if (response.ok) {
        const result = await response.json();
        if (result.success && result.data) {
          this.currentGuide = result.data;
          this.renderGuideCard(result.data);
        }
      }
    } catch (error) {
      console.error('Refresh failed:', error);
    }
  }

  /**
   * 渲染指引卡片
   */
  renderGuideCard(guide) {
    const guideCard = document.getElementById('guideCard');
    if (!guideCard) return;

    guideCard.classList.remove('hidden');

    // 患者信息
    const patientName = document.getElementById('patientName');
    const patientDept = document.getElementById('patientDept');
    const totalWait = document.getElementById('totalWait');

    if (patientName) patientName.textContent = guide.patient_name;
    if (patientDept) patientDept.textContent = guide.current_step?.destination?.replace('门诊', '') || '';
    if (totalWait) totalWait.innerHTML = `总预计等候：<strong>${guide.total_wait_time}</strong> 分钟`;

    // 当前步骤
    this.renderCurrentStep(guide.current_step);

    // 下一步
    this.renderNextStep(guide.next_step);

    // 启动倒计时
    this.startCountdown(guide.current_step?.estimated_wait || 0);

    // 初始化步骤导航器
    this.initStepNavigator(guide.all_steps, guide.current_step);
  }

  /**
   * 初始化步骤导航器
   */
  initStepNavigator(steps, currentStep) {
    // 创建步骤导航器
    this.stepNavigator = new StepNavigator(steps, currentStep);
    // 初始化导航状态
    this.stepNavState.init(steps);
  }

  /**
   * 渲染当前步骤
   */
  renderCurrentStep(step) {
    const destination = document.getElementById('currentDestination');
    const floor = document.getElementById('currentFloor');
    const instruction = document.getElementById('currentInstruction');
    const wait = document.getElementById('currentWait');

    if (destination) destination.textContent = step?.destination || '--';
    if (floor) floor.textContent = step?.floor ? `${step.floor}` : '--';
    if (instruction) instruction.textContent = step?.instruction || '--';
    if (wait) wait.innerHTML = `预计等待 <strong>${step?.estimated_wait || '--'}</strong> 分钟`;
  }

  /**
   * 渲染下一步
   */
  renderNextStep(nextStep) {
    const nextStepCard = document.getElementById('nextStep');

    if (!nextStep) {
      nextStepCard?.classList.add('hidden');
      return;
    }

    nextStepCard?.classList.remove('hidden');

    const destination = document.getElementById('nextDestination');
    const floor = document.getElementById('nextFloor');
    const instruction = document.getElementById('nextInstruction');
    const wait = document.getElementById('nextWait');

    if (destination) destination.textContent = nextStep.destination || '--';
    if (floor) floor.textContent = nextStep.floor || '--';
    if (instruction) instruction.textContent = nextStep.instruction || '--';
    if (wait) wait.textContent = nextStep.estimated_wait ? `预计等待 ${nextStep.estimated_wait} 分钟` : '--';
  }

  /**
   * 渲染所有步骤列表
   */
  renderAllSteps(steps) {
    const listEl = document.getElementById('allStepsList');
    if (!listEl) return;

    listEl.innerHTML = '';

    const statusText = {
      'pending': '待做',
      'current': '进行中',
      'done': '已完成',
      'skipped': '已跳过'
    };

    steps.forEach((step) => {
      const item = document.createElement('div');
      item.className = `step-item ${step.status}`;
      item.dataset.stepId = String(step.step_id);

      item.innerHTML = `
        <div class="step-number">${step.step_id}</div>
        <div class="step-item-info">
          <div class="step-item-title">${step.destination}</div>
          <div class="step-item-status">${statusText[step.status] || step.status} · ${step.floor}</div>
        </div>
      `;

      item.addEventListener('click', () => this.showStepDetail(step));
      listEl.appendChild(item);
    });
  }

  /**
   * 显示步骤详情
   */
  showStepDetail(step) {
    if (step.status === 'done') {
      // 已完成的步骤可以回看
      alert(`步骤 ${step.step_id}：${step.destination}\n状态：已完成\n时间：${step.completed_time || '未知'}`);
    }
  }

  /**
   * 启动倒计时
   */
  startCountdown(minutes) {
    const countdownWidget = document.getElementById('countdownWidget');
    const countdownTime = document.getElementById('countdownTime');

    if (minutes <= 0 || !countdownWidget || !countdownTime) {
      countdownWidget?.classList.add('hidden');
      return;
    }

    // 销毁旧的倒计时实例
    if (this.countdownWidget) {
      this.countdownWidget.stop();
      this.countdownWidget = null;
    }

    // 检查是否有模块化的 CountdownWidget
    if (CountdownWidget) {
      this.countdownWidget = new CountdownWidget({
        containerId: 'countdownWidget',
        timeId: 'countdownTime',
        onZero: () => this.refreshData(),
        onTick: (remainingSeconds) => {
          this.remainingSeconds = remainingSeconds;
        }
      });
      this.countdownWidget.start(minutes);
    } else {
      // 降级：使用内联实现（每秒更新一次，MM:SS 格式）
      countdownWidget.classList.remove('hidden');
      this.remainingSeconds = minutes * 60;

      // 清除旧的 interval
      if (this.countdownInterval !== null) {
        window.clearInterval(this.countdownInterval);
      }

      const updateCountdown = () => {
        const totalSeconds = Math.max(0, this.remainingSeconds);
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        countdownTime.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

        if (this.remainingSeconds <= 0) {
          window.clearInterval(this.countdownInterval);
          this.countdownInterval = null;
          this.refreshData();
        }

        this.remainingSeconds--;
      };

      updateCountdown();
      this.countdownInterval = window.setInterval(updateCountdown, 1000);
    }
  }

  /**
   * 更新导航按钮状态
   */
  updateNavButtons(allSteps, currentStep) {
    const prevBtn = document.getElementById('prevStepBtn');
    const nextBtn = document.getElementById('nextStepBtn');

    if (!prevBtn || !nextBtn || !currentStep) return;

    const currentIndex = allSteps.findIndex(s => s.step_id === currentStep.step_id);

    // 上一步按钮：当前步骤不是第一个时启用
    prevBtn.disabled = currentIndex <= 0;

    // 下一步按钮：当前步骤不是最后一个时启用
    const hasNext = allSteps.some(s => s.status === 'pending');
    nextBtn.disabled = !hasNext;
  }

  /**
   * 导航步骤
   */
  navigateStep(direction) {
    if (!this.currentGuide || !this.stepNavigator) return;

    const allSteps = this.currentGuide.all_steps;

    if (direction === 'prev') {
      const prevStep = this.stepNavigator.prev();
      if (prevStep) {
        // 更新导航状态
        this.stepNavState.goPrev();
        // 更新显示
        this.stepNavigator.updateNavButtons();
      }
    } else if (direction === 'next') {
      const nextStep = this.stepNavigator.next();
      if (nextStep) {
        // 更新导航状态
        this.stepNavState.goNext();
        // 更新显示
        this.stepNavigator.updateNavButtons();
      }
    }
  }

  /**
   * 显示加载状态
   */
  showLoading() {
    const spinner = document.getElementById('loadingSpinner');
    const guideCard = document.getElementById('guideCard');
    if (spinner) spinner.classList.remove('hidden');
    if (guideCard) guideCard.classList.add('hidden');
  }

  /**
   * 隐藏加载状态
   */
  hideLoading() {
    const spinner = document.getElementById('loadingSpinner');
    if (spinner) spinner.classList.add('hidden');
  }

  /**
   * 显示错误信息
   */
  showError(message) {
    const errorEl = document.getElementById('errorMsg');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.remove('hidden');
    }
  }

  /**
   * 隐藏错误信息
   */
  hideError() {
    const errorEl = document.getElementById('errorMsg');
    if (errorEl) {
      errorEl.classList.add('hidden');
    }
  }
}

// 页面加载完成后初始化应用
document.addEventListener('DOMContentLoaded', () => {
  new PatientGuideApp();
});