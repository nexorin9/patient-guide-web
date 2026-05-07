/**
 * 等候时间倒计时组件
 * 实时显示患者还需等待的时间，每秒刷新，倒计时归零时自动刷新数据
 */

export interface CountdownWidgetOptions {
  containerId: string;
  timeId: string;
  onZero?: () => void;
  onTick?: (remainingSeconds: number) => void;
}

export class CountdownWidget {
  private containerEl: HTMLElement | null = null;
  private timeEl: HTMLElement | null = null;
  private intervalId: number | null = null;
  private remainingSeconds: number = 0;
  private onZeroCallback?: () => void;
  private onTickCallback?: (remainingSeconds: number) => void;

  constructor(options: CountdownWidgetOptions) {
    this.containerEl = document.getElementById(options.containerId);
    this.timeEl = document.getElementById(options.timeId);
    this.onZeroCallback = options.onZero;
    this.onTickCallback = options.onTick;
  }

  /**
   * 启动倒计时
   * @param minutes 等待分钟数
   */
  start(minutes: number): void {
    this.stop();

    if (!this.containerEl || !this.timeEl) {
      return;
    }

    if (minutes <= 0) {
      this.containerEl.classList.add('hidden');
      return;
    }

    this.containerEl.classList.remove('hidden');
    this.remainingSeconds = minutes * 60;
    this.updateDisplay();
    this.tick();
  }

  /**
   * 停止倒计时
   */
  stop(): void {
    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  /**
   * 获取剩余秒数
   */
  getRemainingSeconds(): number {
    return this.remainingSeconds;
  }

  /**
   * 是否正在运行
   */
  isRunning(): boolean {
    return this.intervalId !== null;
  }

  /**
   * 隐藏组件
   */
  hide(): void {
    this.stop();
    this.containerEl?.classList.add('hidden');
  }

  /**
   * 显示组件
   */
  show(): void {
    this.containerEl?.classList.remove('hidden');
  }

  /**
   * 私有方法：每秒触发一次
   */
  private tick(): void {
    this.intervalId = window.setInterval(() => {
      this.remainingSeconds--;

      if (this.onTickCallback) {
        this.onTickCallback(this.remainingSeconds);
      }

      this.updateDisplay();

      if (this.remainingSeconds <= 0) {
        this.stop();
        if (this.onZeroCallback) {
          this.onZeroCallback();
        }
      }
    }, 1000);
  }

  /**
   * 更新显示
   */
  private updateDisplay(): void {
    if (!this.timeEl) return;

    const totalSeconds = Math.max(0, this.remainingSeconds);
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;

    // 显示 MM:SS 格式
    this.timeEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
}

/**
 * 创建默认的倒计时实例（用于单例模式）
 */
let defaultCountdownInstance: CountdownWidget | null = null;

export function getDefaultCountdown(options: CountdownWidgetOptions): CountdownWidget {
  if (!defaultCountdownInstance) {
    defaultCountdownInstance = new CountdownWidget(options);
  }
  return defaultCountdownInstance;
}