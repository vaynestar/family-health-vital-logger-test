/**
 * Blood Pressure Categories based on standard clinical guidelines (mmHg):
 * - Normal (正常): Systolic < 120 AND Diastolic < 80
 * - Elevated (偏高 / 正常高值): Systolic 120-129 AND Diastolic < 80
 * - Stage 1 High (1级高血压): Systolic 130-139 OR Diastolic 80-89
 * - Low (偏低): Systolic < 90 OR Diastolic < 60, unless the other number is high
 * - Stage 2 High (2级高血压): Systolic >= 140 OR Diastolic >= 90
 */

export function getBPCategory(systolic, diastolic) {
  const sys = Number(systolic);
  const dia = Number(diastolic);

  if (!sys || !dia) {
    return {
      label: '未测定',
      level: 'unknown',
      plain: '还没量',
      tone: 'bg-line text-ink',
      advice: '请输入有效的收缩压和舒张压数值。'
    };
  }

  if (sys >= 140 || dia >= 90) {
    return {
      label: '2级高血压 (严重)',
      level: 'high2',
      plain: '很高',
      tone: 'bg-high text-white',
      advice: '血压较高，请保持情绪平稳，必要时咨询医师或按医嘱服药。'
    };
  }

  if ((sys >= 130 && sys <= 139) || (dia >= 80 && dia <= 89)) {
    return {
      label: '1级高血压 (偏高)',
      level: 'high1',
      plain: '偏高',
      tone: 'bg-warn text-ink',
      advice: '血压略偏高，建议少盐低脂饮食，注意休息。'
    };
  }

  if (sys < 90 || dia < 60) {
    return {
      label: '血压偏低',
      level: 'low',
      plain: '偏低',
      tone: 'bg-low text-white',
      advice: '血压偏低。先坐一会儿，再量一次。起身要慢。如果头晕、没力气，请告诉家人或问医生。'
    };
  }

  if (sys >= 120 && sys <= 129 && dia < 80) {
    return {
      label: '正常高值',
      level: 'elevated',
      plain: '稍高',
      tone: 'bg-mild text-ink',
      advice: '血压在正常高值范围，请继续保持良好作息。'
    };
  }

  return {
    label: '血压正常',
    level: 'normal',
    plain: '正常',
    tone: 'bg-good text-white',
    advice: '指标非常理想，请继续保持健康的生活方式！'
  };
}
