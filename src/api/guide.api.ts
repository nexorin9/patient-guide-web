/**
 * 路径指引 API 路由
 */

import { Router, Request, Response } from 'express';
import { GuidePathEngine } from '../engine/guide-path.engine';
import { HisAdapter } from '../adapters/his.adapter';
import { validatePatientId, validateDept } from '../utils/validator';

const router = Router();

// 延迟初始化，允许测试时注入 mock 实例
let _guidePathEngine: GuidePathEngine | null = null;
let _hisAdapter: HisAdapter | null = null;

export function setGuidePathEngine(engine: GuidePathEngine): void {
  _guidePathEngine = engine;
}

export function setHisAdapter(adapter: HisAdapter): void {
  _hisAdapter = adapter;
}

function getGuidePathEngine(): GuidePathEngine {
  if (!_guidePathEngine) {
    _guidePathEngine = new GuidePathEngine();
  }
  return _guidePathEngine;
}

function getHisAdapter(): HisAdapter {
  if (!_hisAdapter) {
    _hisAdapter = new HisAdapter();
  }
  return _hisAdapter;
}

// GET /api/guide/:patientId - 获取患者就诊指引
router.get('/guide/:patientId', async (req: Request, res: Response) => {
  try {
    const { patientId } = req.params;

    // 验证 patientId 格式
    if (!validatePatientId(patientId)) {
      return res.status(400).json({
        success: false,
        error: '无效的患者ID格式',
        message: '患者ID必须是数字'
      });
    }

    // 获取患者指引
    const guide = await getGuidePathEngine().generatePath(patientId);

    return res.json({
      success: true,
      data: guide
    });
  } catch (error: any) {
    if (error.message?.includes('Patient not found')) {
      return res.status(404).json({
        success: false,
        error: '患者不存在',
        message: `未找到患者ID: ${req.params.patientId}`
      });
    }

    console.error('Error getting patient guide:', error);
    return res.status(500).json({
      success: false,
      error: '服务器错误',
      message: '获取指引时发生错误'
    });
  }
});

// GET /api/queue/:dept - 获取科室排队状态
router.get('/queue/:dept', async (req: Request, res: Response) => {
  try {
    const { dept } = req.params;

    // 验证科室参数
    if (!validateDept(dept)) {
      return res.status(400).json({
        success: false,
        error: '无效的科室名称',
        message: '科室名称格式不正确'
      });
    }

    await getHisAdapter().connect();
    const queueStatus = await getHisAdapter().getQueueStatus(dept);

    return res.json({
      success: true,
      data: queueStatus
    });
  } catch (error: any) {
    console.error('Error getting queue status:', error);
    return res.status(500).json({
      success: false,
      error: '服务器错误',
      message: '获取排队状态时发生错误'
    });
  }
});

// GET /api/patient/:patientId - 获取患者信息
router.get('/patient/:patientId', async (req: Request, res: Response) => {
  try {
    const { patientId } = req.params;

    // 验证 patientId 格式
    if (!validatePatientId(patientId)) {
      return res.status(400).json({
        success: false,
        error: '无效的患者ID格式',
        message: '患者ID必须是数字'
      });
    }

    await getHisAdapter().connect();
    const patient = await getHisAdapter().getPatient(patientId);

    if (!patient) {
      return res.status(404).json({
        success: false,
        error: '患者不存在',
        message: `未找到患者ID: ${patientId}`
      });
    }

    return res.json({
      success: true,
      data: patient
    });
  } catch (error: any) {
    console.error('Error getting patient info:', error);
    return res.status(500).json({
      success: false,
      error: '服务器错误',
      message: '获取患者信息时发生错误'
    });
  }
});

// GET /api/patients - 获取所有患者列表
router.get('/patients', async (req: Request, res: Response) => {
  try {
    await getHisAdapter().connect();
    const patients = await getHisAdapter().getAllPatients();

    return res.json({
      success: true,
      data: patients
    });
  } catch (error: any) {
    console.error('Error getting patients list:', error);
    return res.status(500).json({
      success: false,
      error: '服务器错误',
      message: '获取患者列表时发生错误'
    });
  }
});

// GET /api/depts - 获取所有科室列表
router.get('/depts', async (req: Request, res: Response) => {
  try {
    await getHisAdapter().connect();
    const depts = await getHisAdapter().getAllDepts();

    return res.json({
      success: true,
      data: depts
    });
  } catch (error: any) {
    console.error('Error getting departments list:', error);
    return res.status(500).json({
      success: false,
      error: '服务器错误',
      message: '获取科室列表时发生错误'
    });
  }
});

export default router;