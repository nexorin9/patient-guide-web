/**
 * 数据验证工具
 */

/**
 * 验证患者ID格式（必须是数字）
 */
export function validatePatientId(id: string): boolean {
  if (!id || typeof id !== 'string') {
    return false;
  }
  // 患者ID必须是数字字符串
  return /^\d+$/.test(id);
}

/**
 * 验证科室名称
 */
export function validateDept(dept: string): boolean {
  if (!dept || typeof dept !== 'string') {
    return false;
  }
  // 科室名称不能为空，且长度合理
  return dept.length > 0 && dept.length <= 50;
}

/**
 * 验证时间格式 (HH:MM)
 */
export function validateTimeFormat(time: string): boolean {
  if (!time || typeof time !== 'string') {
    return false;
  }
  return /^\d{2}:\d{2}$/.test(time);
}

/**
 * 验证日期格式 (YYYY-MM-DD)
 */
export function validateDateFormat(date: string): boolean {
  if (!date || typeof date !== 'string') {
    return false;
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(date);
}

/**
 * 转义HTML特殊字符，防止XSS
 */
export function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#x27;',
    '/': '&#x2F;'
  };
  return text.replace(/[&<>"'/]/g, (char) => map[char] || char);
}