/**
 * 多步骤指引导航组件
 * 管理就诊指引的步骤切换，支持上一步/下一步导航，点击已完成步骤可回看
 */

import { GuideStep, GuideStepStatus } from '../adapters/types';

export interface StepNavigatorOptions {
  containerId: string;
  onStepChange?: (step: GuideStep, direction: 'prev' | 'next') => void;
  onStepReview?: (step: GuideStep) => void;
}

export class StepNavigator {
  private containerEl: HTMLElement | null = null;
  private onStepChangeCallback?: (step: GuideStep, direction: 'prev' | 'next') => void;
  private onStepReviewCallback?: (step: GuideStep) => void;

  private allSteps: GuideStep[] = [];
  private currentStepId: number = 0;

  constructor(options: StepNavigatorOptions) {
    this.containerEl = document.getElementById(options.containerId);
    this.onStepChangeCallback = options.onStepChange;
    this.onStepReviewCallback = options.onStepReview;
  }

  /**
   * 初始化导航器
   * @param steps 所有步骤列表
   * @param currentStep 当前步骤
   */
  init(steps: GuideStep[], currentStep: GuideStep): void {
    this.allSteps = steps;
    this.currentStepId = currentStep.step_id;
    this.render();
  }

  /**
   * 渲染步骤列表
   */
  private render(): void {
    if (!this.containerEl) return;

    const statusLabels: Record<string, string> = {
      'pending': '待做',
      'current': '进行中',
      'done': '已完成',
      'skipped': '已跳过'
    };

    this.containerEl.innerHTML = '';

    this.allSteps.forEach((step) => {
      const item = document.createElement('div');
      item.className = `step-item ${step.status}`;
      item.dataset.stepId = String(step.step_id);

      const isClickable = step.status === GuideStepStatus.DONE || step.status === GuideStepStatus.SKIPPED;

      item.innerHTML = `
        <div class="step-number">${step.step_id}</div>
        <div class="step-item-info">
          <div class="step-item-title">${step.destination}</div>
          <div class="step-item-status">${statusLabels[step.status] || step.status} · ${step.floor}</div>
        </div>
      `;

      if (isClickable) {
        item.style.cursor = 'pointer';
        item.addEventListener('click', () => this.reviewStep(step));
      }

      this.containerEl!.appendChild(item);
    });
  }

  /**
   * 上一步导航
   */
  prev(): GuideStep | null {
    const currentIndex = this.findStepIndex(this.currentStepId);
    if (currentIndex <= 0) return null;

    const prevStep = this.allSteps[currentIndex - 1];
    this.navigateTo(prevStep, 'prev');
    return prevStep;
  }

  /**
   * 下一步导航
   */
  next(): GuideStep | null {
    const currentIndex = this.findStepIndex(this.currentStepId);
    if (currentIndex >= this.allSteps.length - 1) return null;

    // 找到下一个 pending 状态的步骤
    const nextPending = this.allSteps.find(s => s.status === GuideStepStatus.PENDING);
    if (!nextPending) return null;

    this.navigateTo(nextPending, 'next');
    return nextPending;
  }

  /**
   * 导航到指定步骤
   */
  private navigateTo(step: GuideStep, direction: 'prev' | 'next'): void {
    // 更新当前步骤ID
    this.currentStepId = step.step_id;

    // 触发回调
    if (this.onStepChangeCallback) {
      this.onStepChangeCallback(step, direction);
    }

    // 更新导航按钮状态
    this.updateNavButtons();
  }

  /**
   * 回看已完成的步骤
   */
  private reviewStep(step: GuideStep): void {
    if (this.onStepReviewCallback) {
      this.onStepReviewCallback(step);
    }
  }

  /**
   * 获取当前步骤
   */
  getCurrentStep(): GuideStep | null {
    return this.findStepById(this.currentStepId);
  }

  /**
   * 获取所有步骤
   */
  getAllSteps(): GuideStep[] {
    return this.allSteps;
  }

  /**
   * 检查是否可以上一步
   */
  canGoPrev(): boolean {
    const currentIndex = this.findStepIndex(this.currentStepId);
    return currentIndex > 0;
  }

  /**
   * 检查是否可以下一步
   */
  canGoNext(): boolean {
    return this.allSteps.some(s => s.status === GuideStepStatus.PENDING);
  }

  /**
   * 更新导航按钮状态
   */
  updateNavButtons(): void {
    const prevBtn = document.getElementById('prevStepBtn') as HTMLButtonElement | null;
    const nextBtn = document.getElementById('nextStepBtn') as HTMLButtonElement | null;

    if (prevBtn) {
      prevBtn.disabled = !this.canGoPrev();
    }

    if (nextBtn) {
      nextBtn.disabled = !this.canGoNext();
    }
  }

  /**
   * 更新步骤列表显示（不重新渲染整个列表）
   */
  updateStepDisplay(): void {
    this.render();
    this.updateNavButtons();
  }

  /**
   * 查找步骤在数组中的索引
   */
  private findStepIndex(stepId: number): number {
    return this.allSteps.findIndex(s => s.step_id === stepId);
  }

  /**
   * 根据ID查找步骤
   */
  private findStepById(stepId: number): GuideStep | null {
    return this.allSteps.find(s => s.step_id === stepId) || null;
  }
}

/**
 * 步骤导航状态管理器
 * 与 PatientGuideApp 配合使用，管理全局步骤状态
 */
export class StepNavigationState {
  private static instance: StepNavigationState | null = null;

  private steps: GuideStep[] = [];
  private currentIndex: number = 0;

  private constructor() {}

  static getInstance(): StepNavigationState {
    if (!StepNavigationState.instance) {
      StepNavigationState.instance = new StepNavigationState();
    }
    return StepNavigationState.instance;
  }

  /**
   * 初始化状态
   */
  init(steps: GuideStep[]): void {
    this.steps = steps;
    const currentStepIndex = steps.findIndex(s => s.status === GuideStepStatus.CURRENT);
    this.currentIndex = currentStepIndex >= 0 ? currentStepIndex : 0;
  }

  /**
   * 获取当前步骤
   */
  getCurrentStep(): GuideStep | null {
    return this.steps[this.currentIndex] || null;
  }

  /**
   * 获取所有步骤
   */
  getAllSteps(): GuideStep[] {
    return this.steps;
  }

  /**
   * 上一步
   */
  goPrev(): GuideStep | null {
    if (this.currentIndex > 0) {
      this.currentIndex--;
      return this.getCurrentStep();
    }
    return null;
  }

  /**
   * 下一步
   */
  goNext(): GuideStep | null {
    // 找到下一个 pending 步骤
    const nextIndex = this.steps.findIndex(
      (s, i) => i > this.currentIndex && s.status === GuideStepStatus.PENDING
    );

    if (nextIndex >= 0) {
      this.currentIndex = nextIndex;
      return this.getCurrentStep();
    }
    return null;
  }

  /**
   * 是否可以上一步
   */
  canGoPrev(): boolean {
    return this.currentIndex > 0;
  }

  /**
   * 是否可以下一步
   */
  canGoNext(): boolean {
    return this.steps.some(
      (s, i) => i > this.currentIndex && s.status === GuideStepStatus.PENDING
    );
  }

  /**
   * 获取当前索引
   */
  getCurrentIndex(): number {
    return this.currentIndex;
  }
}
